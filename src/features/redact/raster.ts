import { t } from '@/lib/i18n'
import { makeCanvas, type Page, type Source } from './source'

export type Output = 'pdf' | 'png'
type Overlay = (ctx: CanvasRenderingContext2D, index: number) => void

async function flatten(page: Page, index: number, overlay: Overlay, mime: string) {
  const { canvas } = page
  const result = makeCanvas(canvas.width, canvas.height)
  const ctx = result.getContext('2d')!
  ctx.drawImage(canvas, 0, 0)
  overlay(ctx, index)
  try {
    return await new Promise<Blob>((resolve, reject) => {
      result.toBlob((blob) => blob ? resolve(blob) : reject(new Error(t('图片编码失败', 'Could not encode the image.'))), mime, 0.96)
    })
  } finally {
    result.width = result.height = 1
  }
}

export async function exportRaster(
  source: Source, pageIndex: number, format: Output, overlay: Overlay,
  progress: (completed: number) => void, signal: AbortSignal,
): Promise<Blob> {
  if (format === 'png') {
    const page = await source.render(pageIndex)
    signal.throwIfAborted()
    return flatten(page, pageIndex, overlay, 'image/png')
  }
  // Build a completely new PDF, never copying input pages, text, annotations or metadata.
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setCreator('LocalDoc')
  pdf.setProducer('LocalDoc')
  for (let i = 0; i < source.count; i++) {
    signal.throwIfAborted()
    const page = await source.render(i)
    signal.throwIfAborted()
    const jpg = await flatten(page, i, overlay, 'image/jpeg')
    const raster = await pdf.embedJpg(await jpg.arrayBuffer())
    const { widthPt: width, heightPt: height } = page
    pdf.addPage([width, height]).drawImage(raster, { width, height })
    progress(i + 1)
  }
  signal.throwIfAborted()
  const bytes = await pdf.save()
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}
