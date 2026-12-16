import { encodeImage, type Converted, type Settings } from './encode'
import ImageWorker from '../../workers/image.worker?worker'
import { ImageError, type ImageErrorCode } from './errors'

export type ImageJob = {
  id: number
  file: File
  outputName: string
  key: string
  settings: Settings
}
export type ImageState =
  | { status: 'busy' }
  | { status: 'failed'; reason: ImageErrorCode }
  | { status: 'ready'; result: Converted }

export function buildJobs(files: File[], removed: Set<number>, settings: Settings) {
  const used = new Set<string>()
  const extension = settings.format === 'jpeg' ? '.jpg' : '.' + settings.format
  const jobs: ImageJob[] = []
  files.forEach((file, id) => {
    if (removed.has(id)) return
    const base = file.name.normalize('NFC').replace(/\.[^.]*$/, '')
      .replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').replace(/^[. ]+|[. ]+$/g, '') || 'image'
    const safe = /^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(base) ? '_' + base : base
    const stem = Array.from(safe).slice(0, 60).join('')
    let outputName = stem + extension
    let count = 1
    while (used.has(outputName.toLowerCase())) outputName = stem + ' (' + (++count) + ')' + extension
    used.add(outputName.toLowerCase())
    const key = [id, settings.format, settings.quality, settings.targetBytes].join(':')
    jobs.push({ id, file, outputName, key, settings })
  })
  return jobs
}

async function processImage({ file, settings }: ImageJob, signal: AbortSignal): Promise<Converted> {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
      !OffscreenCanvas.prototype.convertToBlob || typeof createImageBitmap !== 'function') {
    return encodeImage(file, settings, signal)
  }

  const worker = new ImageWorker()
  return new Promise<Converted>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    worker.onmessage = ({ data }) => data.result ? resolve(data.result) : reject(new ImageError(data.error))
    worker.onerror = () => reject(new ImageError('worker'))
    worker.postMessage({ file, settings })
  }).finally(() => worker.terminate())
}

// Keys include encoding options. Appending files preserves completed results,
// while a settings change cancels obsolete work before starting the next batch.
export class ImageBatch {
  private jobs: ImageJob[] = []
  private paused = false
  private states = new Map<string, ImageState>()
  private running = new Map<string, AbortController>()
  private onChange: (states: Map<string, ImageState>) => void

  constructor(onChange: (states: Map<string, ImageState>) => void) {
    this.onChange = onChange
  }

  sync(jobs: ImageJob[], paused = false) {
    this.jobs = jobs
    this.paused = paused
    const keep = new Set(jobs.map(job => job.key))
    for (const key of this.states.keys()) {
      if (keep.has(key) && !(paused && this.running.has(key))) continue
      this.running.get(key)?.abort()
      this.running.delete(key)
      this.states.delete(key)
    }
    this.fill()
  }

  retry(key: string) {
    if (this.states.get(key)?.status === 'failed') this.states.delete(key)
    this.fill()
  }

  dispose() {
    for (const controller of this.running.values()) controller.abort()
    this.running.clear()
    this.states.clear()
    this.jobs = []
  }

  private fill() {
    const max = (navigator.hardwareConcurrency || 2) > 4 ? 2 : 1
    for (const job of this.jobs) {
      if (this.paused || this.running.size >= max) break
      if (this.states.has(job.key)) continue
      const controller = new AbortController()
      this.running.set(job.key, controller)
      this.states.set(job.key, { status: 'busy' })
      void this.run(job, controller.signal)
    }
    this.onChange(new Map(this.states))
  }

  private async run(job: ImageJob, signal: AbortSignal) {
    let state: ImageState
    try {
      state = { status: 'ready', result: await processImage(job, signal) }
    } catch (error) {
      state = { status: 'failed', reason: error instanceof ImageError ? error.code : 'processing' }
    }
    if (signal.aborted) return
    this.states.set(job.key, state)
    this.running.delete(job.key)
    this.fill()
  }
}
