import type { PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { t } from '@/lib/i18n'
import { scanRuns, type Run } from './detection'

export type Page = {
  canvas: HTMLCanvasElement
  widthPt: number
  heightPt: number
}

// PDF.js can put a word space or line break in a separate, empty text item.
export type TextRun = Run & { separatorBefore?: string }

export type Source = {
  count: number
  render: (index: number) => Promise<Page>
  inspect: (index: number) => Promise<{ runs: TextRun[]; needsOcr: boolean }>
  readText?: (index: number) => Promise<string>
}

declare global {
  interface Window { localDocAsset?: (path: string) => string }
}

export function localAsset(path: string) {
  if (import.meta.env.MODE === 'portable' && path === '/ocr/worker.min.js' && window.localDocAsset) {
    return window.localDocAsset(path)
  }
  return new URL(path, window.location.href).href
}

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  if (!canvas.getContext('2d')) throw new Error(t('浏览器无法创建画布，请减小页面尺寸后重试', 'The browser could not create a canvas. Try a smaller page.'))
  return canvas
}

// Limit the working set on phones. Use the same coordinates for extraction, preview and export.
function scaleFor(w: number, h: number, preferred: number) {
  return Math.min(preferred, 5000 / Math.max(w, h), Math.sqrt(14_000_000 / (w * h)))
}

function viewportFor(page: PDFPageProxy) {
  const { width, height } = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: scaleFor(width, height, 2) })
  return { viewport, widthPt: width, heightPt: height }
}

async function openPdf(file: File, signal: AbortSignal): Promise<Source> {
  const [pdfjs, data] = await Promise.all([import('pdfjs-dist'), file.arrayBuffer()])
  signal.throwIfAborted()
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const port = import.meta.env.MODE === 'portable' ? new Worker(workerUrl) : undefined
  const worker = port && pdfjs.PDFWorker.create({ port })
  const loader = pdfjs.getDocument({
    data,
    worker,
    cMapUrl: localAsset('/pdfjs/cmaps/'),
    cMapPacked: true,
    useWorkerFetch: true,
    useSystemFonts: import.meta.env.MODE !== 'portable',
    standardFontDataUrl: localAsset('/pdfjs/standard_fonts/'),
    wasmUrl: localAsset('/pdfjs/wasm/'),
  })
  signal.addEventListener('abort', () => {
    void loader.destroy().catch(() => {}).finally(() => {
      worker?.destroy()
      port?.terminate()
    })
  }, { once: true })
  const doc = await loader.promise
  const ruler = makeCanvas(1, 1).getContext('2d')!
  const pixelOps = new Set<number>([
    pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintImageXObjectRepeat,
    pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintInlineImageXObjectGroup,
    pdfjs.OPS.paintImageMaskXObject, pdfjs.OPS.paintImageMaskXObjectRepeat,
  ])
  return {
    count: doc.numPages,
    async readText(index) {
      const page = await doc.getPage(index + 1)
      try {
        // Unlike redaction we only need the original line breaks, including
        // those PDF.js puts on empty text items at the end of a line.
        const { items } = await page.getTextContent()
        return items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim()
      } finally {
        page.cleanup()
      }
    },
    async render(index) {
      const page = await doc.getPage(index + 1)
      const { viewport, widthPt, heightPt } = viewportFor(page)
      const canvas = makeCanvas(viewport.width, viewport.height)
      await page.render({ canvas, viewport, background: '#fff' }).promise
      page.cleanup()
      return { canvas, widthPt, heightPt }
    },
    async inspect(index) {
      const page = await doc.getPage(index + 1)
      const { viewport } = viewportFor(page)
      const [text, ops] = await Promise.all([page.getTextContent(), page.getOperatorList()])
      const runs: TextRun[] = []
      let separator = ''
      const scale = Math.hypot(viewport.transform[0], viewport.transform[1])
      for (const item of text.items) {
        if (!('str' in item)) continue
        if (!item.str.trim()) {
          separator += item.str + (item.hasEOL ? '\n' : '')
          continue
        }
        const style = text.styles[item.fontName]
        const [a, b, c, d, tx, ty] = pdfjs.Util.transform(viewport.transform, item.transform)
        const angle = Math.atan2(b, a) + (style.vertical ? Math.PI / 2 : 0)
        const sin = Math.sin(angle)
        const cos = Math.cos(angle)
        const size = Math.hypot(c, d)
        const w = (style.vertical ? item.height : item.width) * scale
        const ascent = style.ascent || 0.85
        const descent = Math.abs(style.descent || 0.22)
        ruler.font = '100px ' + style.fontFamily
        const advances = [0]
        let sum = 0
        for (const char of item.str) {
          const advance = ruler.measureText(char).width
          if (char.length === 2) advances.push(sum + advance / 2)
          advances.push(sum += advance)
        }
        runs.push({
          text: item.str,
          separatorBefore: separator || undefined,
          x: tx * cos + ty * sin,
          y: ty * cos - tx * sin - size * ascent,
          w,
          h: size * (ascent + descent),
          angle,
          advances: sum ? advances.map((v) => v / sum * w) : undefined,
        })
        separator = item.hasEOL ? '\n' : ''
      }
      const needsOcr = !runs.length || ops.fnArray.some((op: number) => pixelOps.has(op))
      page.cleanup()
      return { runs, needsOcr }
    },
  }
}

export function isPdf(file: File) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

export async function openSource(file: File, signal: AbortSignal): Promise<Source> {
  if (isPdf(file)) return openPdf(file, signal)
  const url = URL.createObjectURL(file)
  const image = new Image()
  try {
    image.src = url
    await image.decode()
    signal.throwIfAborted()
    const { naturalWidth: width, naturalHeight: height } = image
    const scale = scaleFor(width, height, 1)
    const canvas = makeCanvas(width * scale, height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return {
      count: 1,
      render: async () => ({ canvas, widthPt: width * 0.75, heightPt: height * 0.75 }),
      inspect: async () => ({ runs: [], needsOcr: true }),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export type ScanStage =
  | { kind: 'prepare' | 'load' }
  | { kind: 'text'; page: number; total: number }
  | { kind: 'ocr'; page: number }

export async function scanSource(
  source: Source,
  signal: AbortSignal,
  report: (page: number, masks: ReturnType<typeof scanRuns>) => void,
  progress: (stage: ScanStage, percent: number) => void,
  forceOcr: boolean,
) {
  const { count } = source
  const queue: number[] = []
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted()
    progress({ kind: 'text', page: i + 1, total: count }, 20 * i / count)
    const { runs, needsOcr } = await source.inspect(i)
    signal.throwIfAborted()
    report(i, scanRuns(runs))
    if (forceOcr || needsOcr) queue.push(i)
  }
  if (!queue.length) return
  const { recognizePages } = await import('./ocr')
  signal.throwIfAborted()
  await recognizePages(source, queue, signal, report, progress)
}
