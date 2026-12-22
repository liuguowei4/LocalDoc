import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import RenderWorker from '../../workers/pdf.worker?worker'
import { t } from '@/lib/i18n'
import type { PdfRuntime } from './runtime'
import type { ReportProgress } from './export'
import type { ExportMode, PageRef } from './pages'

interface ExportJob {
  mode: ExportMode
  groups: PageRef[][]
  compress: boolean
  targetBytes?: number
}

export type Job =
  | { kind: 'inspect'; source: number }
  | { kind: 'thumbnail'; page: PageRef; large: boolean }
  | ({ kind: 'export' } & ExportJob)

export interface Request {
  job: Job
  files: File[]
  assets: string
  workerUrl: string
}

export type Reply =
  | { kind: 'result'; value: number | Blob }
  | { kind: 'progress'; completed: number; total: number }
  | { kind: 'error'; message: string }
  | { kind: 'fallback' }

interface Task {
  job: Job
  report?: ReportProgress
  signal?: AbortSignal
  resolve: (value: number | Blob) => void
  reject: (reason: unknown) => void
}

const canceled = () => new DOMException(t('已取消', 'Canceled'), 'AbortError')

function createWorker() {
  if (typeof OffscreenCanvas === 'undefined' || !OffscreenCanvas.prototype.convertToBlob) return
  try {
    return new RenderWorker()
  } catch {
    // WebViews without module worker support still have PDF.js's own decoder.
    return undefined
  }
}

/** One render at a time bounds bitmap memory. New files and exports bypass pending thumbnails. */
export class PdfClient {
  private files: File[] = []
  private worker = createWorker()
  private local?: Promise<PdfRuntime>
  private queue: Task[] = []
  private current?: Task
  private stopRequest?: () => void
  closed = false

  inspect(file: File, source: number) {
    this.files[source] = file
    return this.submit({ kind: 'inspect', source }) as Promise<number>
  }

  thumbnail(page: PageRef, signal: AbortSignal, large = false) {
    return this.submit({ kind: 'thumbnail', page, large }, signal) as Promise<Blob>
  }

  export(job: ExportJob, report: ReportProgress, signal?: AbortSignal) {
    return this.submit({ kind: 'export', ...job }, signal, report) as Promise<Blob>
  }

  dispose() {
    this.closed = true
    this.worker?.terminate()
    this.stopRequest?.()
    this.queue.splice(0).forEach((task) => task.reject(canceled()))
    void this.local?.then((engine) => engine.dispose()).catch(() => {})
  }

  private submit(job: Job, signal?: AbortSignal, report?: ReportProgress) {
    return new Promise<number | Blob>((resolve, reject) => {
      if (this.closed) return reject(canceled())
      this.queue.push({ job, report, signal, resolve, reject })
      void this.drain()
    })
  }

  private async drain() {
    if (this.current) return
    while (this.queue.length && !this.closed) {
      const priority = this.queue.findIndex(({ job }) => job.kind !== 'thumbnail' || job.large)
      const [task] = this.queue.splice(Math.max(0, priority), 1)
      this.current = task
      try {
        task.signal?.throwIfAborted()
        const request: Request = {
          job: task.job,
          files: this.files,
          assets: new URL(import.meta.env.BASE_URL + 'pdfjs/', document.baseURI).href,
          workerUrl: new URL(pdfWorkerUrl, document.baseURI).href,
        }
        if (this.worker) {
          // A canceled export must not retry on the main thread. Release its
          // renderer immediately and let pending previews use a fresh worker.
          const interrupt = () => {
            if (this.closed) return
            this.worker?.terminate()
            this.stopRequest?.()
            this.worker = createWorker()
          }
          const signal = task.job.kind === 'export' ? task.signal : undefined
          signal?.addEventListener('abort', interrupt, { once: true })
          const reply = await this.runWorker(this.worker, request, task.report)
            .finally(() => signal?.removeEventListener('abort', interrupt))
          signal?.throwIfAborted()
          if (reply.kind === 'error') throw new Error(reply.message)
          if (reply.kind === 'result') {
            task.resolve(reply.value)
            continue
          }
          this.worker.terminate()
          this.worker = undefined
        }
        if (this.closed) throw canceled()
        this.local ??= import('./runtime').then(({ PdfRuntime }) => new PdfRuntime())
        task.resolve(await (await this.local).run(request, task.report, task.signal))
      } catch (error) {
        task.reject(error)
      } finally {
        this.current = undefined
      }
    }
  }

  private runWorker(worker: Worker, request: Request, report?: ReportProgress) {
    return new Promise<Reply>((resolve) => {
      const finish = (reply: Reply) => {
        worker.onmessage = worker.onerror = worker.onmessageerror = null
        this.stopRequest = undefined
        resolve(reply)
      }
      this.stopRequest = () => finish({ kind: 'fallback' })
      worker.onerror = worker.onmessageerror = this.stopRequest
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.kind === 'progress') report?.(data.completed, data.total)
        else finish(data)
      }
      worker.postMessage(request)
    })
  }
}
