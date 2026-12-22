import { getDocument, GlobalWorkerOptions, PDFWorker, type PDFDocumentProxy } from 'pdfjs-dist'
import { fitBitmap } from '@/lib/sizeTarget'
import type { Request } from './client'
import { exportDocuments, type ReportProgress } from './export'
import type { PageRef } from './pages'

const offThread = typeof document === 'undefined'

// PDF.js uses the owner document to load fonts and allocate temporary canvases.
// Use the browser's worker equivalents. Unsupported DOM-only filters retry on the UI thread.
const workerDocument = offThread ? {
  fonts: (globalThis as unknown as DedicatedWorkerGlobalScope).fonts,
  createElement: (tag: string) => {
    if (tag !== 'canvas') throw new TypeError('DOM rendering required')
    return new OffscreenCanvas(1, 1)
  },
} as unknown as HTMLDocument : undefined

function jpeg(canvas: OffscreenCanvas | HTMLCanvasElement, quality: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/jpeg', quality })
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PDF_PAGE_ENCODING_FAILED')), 'image/jpeg', quality)
  })
}

export class PdfRuntime {
  private documents = new Map<number, PDFDocumentProxy>()
  private decoder?: PDFWorker
  private port?: Worker

  private async load(request: Request, source: number) {
    const cached = this.documents.get(source)
    if (cached) {
      this.documents.delete(source)
      this.documents.set(source, cached)
      return cached
    }
    if (this.documents.size >= 4) {
      const [first, doc] = this.documents.entries().next().value!
      this.documents.delete(first)
      await doc.destroy()
    }
    const portable = import.meta.env.MODE === 'portable'
    if (!this.decoder && (offThread || portable)) {
      this.port = new Worker(request.workerUrl, { type: portable ? 'classic' : 'module' })
      this.decoder = PDFWorker.create({ port: this.port })
    } else if (!this.decoder) {
      // The main-thread PDF.js loader can also handle WebViews without nested workers.
      GlobalWorkerOptions.workerSrc = request.workerUrl
      this.decoder = new PDFWorker()
    }
    const { assets, files } = request
    const task = getDocument({
      data: await files[source].arrayBuffer(),
      worker: this.decoder,
      ownerDocument: workerDocument,
      useWorkerFetch: true,
      useSystemFonts: !portable,
      cMapUrl: assets + 'cmaps/',
      standardFontDataUrl: assets + 'standard_fonts/',
      wasmUrl: assets + 'wasm/',
      isImageDecoderSupported: false,
    })
    try {
      const pdf = await task.promise
      if (!pdf.numPages) throw new Error('PDF_NO_PAGES')
      this.documents.set(source, pdf)
      return pdf
    } catch (error) {
      await task.destroy().catch(() => {})
      throw error
    }
  }

  private async render(request: Request, ref: PageRef, purpose: 'thumb' | 'preview' | 'compress', budget?: number, signal?: AbortSignal) {
    const doc = await this.load(request, ref.source)
    const page = await doc.getPage(ref.index + 1)
    const rotation = (page.rotate + ref.turn) % 360
    const { width, height } = page.getViewport({ scale: 1, rotation })
    const edge = purpose === 'thumb' ? 420 : purpose === 'preview' ? 1600 : 2000
    const scale = Math.min(purpose === 'compress' ? 1.6 : 8, edge / Math.max(width, height))
    const viewport = page.getViewport({ scale, rotation })
    const canvas = offThread ? new OffscreenCanvas(1, 1) : document.createElement('canvas')
    canvas.width = Math.max(1, Math.ceil(viewport.width))
    canvas.height = Math.max(1, Math.ceil(viewport.height))
    try {
      await page.render({ canvas: canvas as HTMLCanvasElement, viewport, background: '#fff' }).promise
      const blob = budget === undefined
        ? await jpeg(canvas, purpose === 'compress' ? 0.76 : 0.9)
        : (await fitBitmap(canvas, canvas.width, canvas.height, 'image/jpeg', budget, 560, signal)).blob
      return { blob, width, height }
    } finally {
      page.cleanup()
      canvas.width = canvas.height = 0
    }
  }

  async run(request: Request, report: ReportProgress = () => {}, signal?: AbortSignal) {
    const { job, files } = request
    if (job.kind === 'inspect') return (await this.load(request, job.source)).numPages
    if (job.kind === 'thumbnail') return (await this.render(request, job.page, job.large ? 'preview' : 'thumb')).blob
    const rasterize = async (ref: PageRef, budget?: number) => {
      const { blob, width, height } = await this.render(request, ref, 'compress', budget, signal)
      return { bytes: await blob.arrayBuffer(), width, height }
    }
    return exportDocuments(job.groups, (i) => files[i], job.compress ? rasterize : undefined, report, {
      mode: job.mode, targetBytes: job.targetBytes, signal,
    })
  }

  async dispose() {
    await Promise.allSettled(Array.from(this.documents.values(), (doc) => doc.destroy()))
    this.documents.clear()
    this.decoder?.destroy()
    this.port?.terminate()
  }
}
