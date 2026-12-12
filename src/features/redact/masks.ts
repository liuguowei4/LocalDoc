import { t } from '@/lib/i18n'
import type { Mask } from './detection'
import { makeCanvas, type Page, type Source } from './source'

export type Style = 'black' | 'mosaic' | 'blur'
export type Output = 'pdf' | 'png'

// Both textures are independent of the original pixels. Blurring or pixelating
// the actual data would leak information about the characters underneath.
const tiles = new Map<Style, HTMLCanvasElement>()
function texture(style: Style) {
  const tile = tiles.get(style)
  if (tile) return tile
  const side = 96
  const bitmap = makeCanvas(side, side)
  const context = bitmap.getContext('2d')!
  const data = context.createImageData(side, side)
  const noise = Array.from({length: 64}, (_, i) => {
    const value = Math.sin(i * 92.17) * 43758.5453
    return Math.floor((value - Math.floor(value)) * 165) + 15
  })
  // Gaussian convolution over a periodic, synthetic grayscale mosaic.
  const kernel = style === 'blur' ? 13 : 0
  const weights = Array.from({length: kernel + 1}, (_, i) => Math.exp(-i * i / 105))
  const total = (2 * weights.reduce((a, b) => a + b) - 1) ** 2
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      let sum = 0
      for (let j = -kernel; j <= kernel; j++) {
        const row = Math.floor((y + j + side) % side / 12) * 8
        for (let i = -kernel; i <= kernel; i++) {
          const col = Math.floor((x + i + side) % side / 12)
          sum += noise[row + col] * weights[Math.abs(i)] * weights[Math.abs(j)]
        }
      }
      const v = sum / total
      data.data.set([v, v + 3, v + 9, 255], (y * side + x) * 4)
    }
  }
  context.putImageData(data, 0, 0)
  tiles.set(style, bitmap)
  return bitmap
}

export function paint(ctx: CanvasRenderingContext2D, masks: Mask[], style: Style) {
  ctx.save()
  ctx.fillStyle = '#000'
  for (const mask of masks) {
    const x = Math.floor(mask.x), y = Math.floor(mask.y)
    const w = Math.ceil(mask.x + mask.w) - x, h = Math.ceil(mask.y + mask.h) - y
    ctx.fillRect(x, y, w, h)
    if (style === 'black') continue
    const tile = texture(style)
    const size = Math.min(184, Math.max(28, Math.min(w, h) * 2))
    ctx.save()
    ctx.imageSmoothingEnabled = style === 'blur'
    ctx.translate(x, y)
    ctx.scale(size / tile.width, size / tile.height)
    ctx.fillStyle = ctx.createPattern(tile, 'repeat') ?? '#000'
    ctx.fillRect(0, 0, w / size * tile.width, h / size * tile.height)
    ctx.restore()
  }
  ctx.restore()
}

async function flatten(page: Page, masks: Mask[], style: Style, mime: string) {
  const { canvas } = page
  const result = makeCanvas(canvas.width, canvas.height)
  const ctx = result.getContext('2d')!
  ctx.drawImage(canvas, 0, 0)
  paint(ctx, masks, style)
  try {
    return await new Promise<Blob>((resolve, reject) => {
      result.toBlob((blob) => blob ? resolve(blob) : reject(new Error(t('图片编码失败', 'Could not encode the image.'))), mime, 0.96)
    })
  } finally {
    result.width = result.height = 1
  }
}

export async function exportRedacted(
  source: Source, pageIndex: number, masks: Mask[][], style: Style, format: Output,
  progress: (completed: number) => void, signal: AbortSignal,
): Promise<Blob> {
  if (format === 'png') {
    const page = await source.render(pageIndex)
    return flatten(page, masks[pageIndex] ?? [], style, 'image/png')
  }
  // Build a completely new PDF, never copying input pages, text, annotations or metadata.
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setCreator('LocalDoc')
  pdf.setProducer('LocalDoc')
  for (let i = 0; i < source.count; i++) {
    signal.throwIfAborted()
    const page = await source.render(i)
    const jpg = await flatten(page, masks[i] ?? [], style, 'image/jpeg')
    const raster = await pdf.embedJpg(await jpg.arrayBuffer())
    const { widthPt: width, heightPt: height } = page
    pdf.addPage([width, height]).drawImage(raster, { width, height })
    progress(i + 1)
  }
  const bytes = await pdf.save()
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}
