import { t } from '@/lib/i18n'
import { archiveImages } from '@/features/images/archive'
import { makeCanvas, type Page, type Source } from './source'

export const outputs = {
  pdf: { all: true, extension: 'pdf' },
  'pdf-current': { all: false, extension: 'pdf' },
  'png-all': { all: true, extension: 'zip' },
  png: { all: false, extension: 'png' },
} as const
export type Output = keyof typeof outputs
export type Overlay = (ctx: CanvasRenderingContext2D, index: number) => void

async function flatten(page: Page, index: number, overlay: Overlay, mime: string) {
  const { canvas } = page
  const result = makeCanvas(canvas.width, canvas.height)
  const ctx = result.getContext('2d')!
  try {
    ctx.drawImage(canvas, 0, 0)
    overlay(ctx, index)
    return await new Promise<Blob>((resolve, reject) => {
      result.toBlob((blob) => blob ? resolve(blob) : reject(new Error(t('图片编码失败', 'Could not encode the image.'))), mime, 0.96)
    })
  } finally {
    result.width = result.height = 1
  }
}

type ExportJob = {
  source: Source
  pageIndex: number
  format: Output
  stem: string
  overlay: Overlay
  progress: (completed: number) => void
  signal: AbortSignal
}

export async function exportRaster({ source, pageIndex, format, stem, overlay, progress, signal }: ExportJob) {
  const { all, extension } = outputs[format]
  const total = all ? source.count : 1
  const suffix = !all && source.count > 1 ? '-p' + (pageIndex + 1) : ''
  const filename = stem + suffix + '.' + extension
  // Always use the source index for the overlay, including one-page exports.
  async function render(index: number, mime: string) {
    signal.throwIfAborted()
    const page = await source.render(index)
    signal.throwIfAborted()
    const blob = await flatten(page, index, overlay, mime)
    signal.throwIfAborted()
    return { blob, width: page.widthPt, height: page.heightPt }
  }

  signal.throwIfAborted()
  if (format === 'png') {
    const { blob } = await render(pageIndex, 'image/png')
    return { filename, blob }
  }
  if (format === 'png-all') {
    const files = []
    const digits = Math.max(3, String(total).length)
    for (let i = 0; i < total; i++) {
      const { blob } = await render(i, 'image/png')
      files.push({ blob, outputName: stem + '-p' + String(i + 1).padStart(digits, '0') + '.png' })
      progress(i + 1)
    }
    return { filename, blob: await archiveImages(files, signal) }
  }
  // Build a completely new PDF, never copying input pages, text, annotations or metadata.
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setCreator('LocalDoc')
  pdf.setProducer('LocalDoc')
  for (let offset = 0; offset < total; offset++) {
    const { blob, width, height } = await render(all ? offset : pageIndex, 'image/jpeg')
    const raster = await pdf.embedJpg(await blob.arrayBuffer())
    signal.throwIfAborted()
    pdf.addPage([width, height]).drawImage(raster, { width, height })
    progress(offset + 1)
  }
  signal.throwIfAborted()
  const bytes = await pdf.save()
  return { filename, blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }) }
}
