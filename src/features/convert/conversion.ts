import type { PageRef } from '../pdf/pages'
import { makeCanvas, type Source } from '../redact/source'

export type ConvertProps = { files: File[]; onAdd: () => void; onReset: () => void }
export type Layout = {
  paper: 'image' | 'A4' | 'Letter'
  orientation: 'auto' | 'portrait' | 'landscape'
  margin: number
}
export type Raster = { format: 'png' | 'jpeg'; dpi: number; quality: number }

export function outputStem(name: string) {
  const base = name.normalize('NFC').replace(/\.[^.]*$/, '')
    .replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]/gu, '_').replace(/^[. ]+|[. ]+$/g, '') || 'LocalDoc'
  // Leave room for a page number and extension even with multi-byte filenames.
  const short = Array.from(base).slice(0, 56).join('').replace(/[. ]+$/g, '')
  return /^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(short) ? '_' + short : short
}

// Ranges denote a selection of source pages. Emit each page once, in document order.
export function selectPages(count: number, input: string) {
  if (!input.trim()) return Array.from({ length: count }, (_, i) => i)
  const selected = new Set<number>()
  for (const part of input.normalize('NFKC').split(/[,、+;]/u)) {
    const match = /^\s*(\d+)\s*(?:[-–—~至]\s*(\d+))?\s*$/u.exec(part)
    if (!match) return []
    const first = Number(match[1])
    const last = Number(match[2] ?? first)
    if (first < 1 || last < first || last > count) return []
    for (let page = first; page <= last; page++) selected.add(page - 1)
  }
  return [...selected].sort((a, b) => a - b)
}

// Both the thumbnail and the PDF use the same geometry, measured in PDF points.
export function placeImage(w: number, h: number, { paper, orientation, margin }: Layout) {
  const inset = margin * 72 / 25.4
  const landscape = orientation === 'auto' ? w > h : orientation === 'landscape'
  const nativeScale = Math.min(72 / 96, (14_400 - 2 * inset) / Math.max(w, h))
  const [short, long] = paper === 'A4' ? [595.28, 841.89] : [612, 792]
  const width = paper === 'image' ? w * nativeScale + 2 * inset : landscape ? long : short
  const height = paper === 'image' ? h * nativeScale + 2 * inset : landscape ? short : long
  const scale = Math.min((width - 2 * inset) / w, (height - 2 * inset) / h)
  return {
    width, height,
    image: { x: (width - w * scale) / 2, y: (height - h * scale) / 2, width: w * scale, height: h * scale },
  }
}

function encode(canvas: HTMLCanvasElement, format: Raster['format'], quality: number) {
  const type = 'image/' + format
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob?.type === type ? resolve(blob) : reject(new Error('ENCODE_FAILED')), type, quality / 100)
  })
}

// Decode one image at a time. Keep only a small thumbnail between edits.
export async function readPicture(file: File, turn: number, quality: number, preview = false) {
  const magic = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))
  if (!magic.startsWith('\xff\xd8\xff') && !magic.startsWith('\x89PNG\r\n\x1a\n') &&
      !(magic.startsWith('RIFF') && magic.endsWith('WEBP'))) throw new Error('UNSUPPORTED_IMAGE')
  const bitmap = await createImageBitmap(file)
  let canvas: HTMLCanvasElement | undefined
  try {
    const width = turn % 180 ? bitmap.height : bitmap.width
    const height = turn % 180 ? bitmap.width : bitmap.height
    if (!width || !height || width * height > 40_000_000 || Math.max(width, height) > 16_384) {
      throw new Error('IMAGE_SIZE')
    }
    const scale = preview ? Math.min(1, 440 / Math.max(width, height)) : 1
    canvas = makeCanvas(width * scale, height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(turn * Math.PI / 180)
    const [w, h] = turn % 180 ? [canvas.height, canvas.width] : [canvas.width, canvas.height]
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, -w / 2, -h / 2, w, h)
    return { blob: await encode(canvas, 'jpeg', quality), width, height }
  } finally {
    bitmap.close()
    if (canvas) canvas.width = canvas.height = 0
  }
}

export async function imagesToPdf(files: File[], pages: PageRef[], layout: Layout, quality: number,
  signal: AbortSignal, progress: (completed: number) => void) {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  for (const [index, page] of pages.entries()) {
    signal.throwIfAborted()
    const picture = await readPicture(files[page.source], page.turn, quality)
    signal.throwIfAborted()
    const { width, height, image } = placeImage(picture.width, picture.height, layout)
    const embedded = await pdf.embedJpg(await picture.blob.arrayBuffer())
    pdf.addPage([width, height]).drawImage(embedded, image)
    progress(index + 1)
  }
  signal.throwIfAborted()
  return new Blob([await pdf.save() as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}

// openSource renders at up to 144 dpi with an independent pixel budget.
// Never upscale over that budget when a page is exceptionally large.
export async function renderPage(source: Source, index: number, raster: Raster, signal: AbortSignal) {
  const { canvas, widthPt, heightPt } = await source.render(index)
  let target = canvas
  try {
    signal.throwIfAborted()
    const width = Math.min(canvas.width, Math.ceil(widthPt * raster.dpi / 72))
    const height = Math.min(canvas.height, Math.ceil(heightPt * raster.dpi / 72))
    if (canvas.width !== width || canvas.height !== height) {
      target = makeCanvas(width, height)
      const ctx = target.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(canvas, 0, 0, width, height)
    }
    const blob = await encode(target, raster.format, raster.quality)
    signal.throwIfAborted()
    return { blob, width, height }
  } finally {
    canvas.width = canvas.height = 0
    if (target !== canvas) target.width = target.height = 0
  }
}
