import type { Run } from '@/features/redact/detection'
import type { Source, TextRun } from '@/features/redact/source'

// All offsets are UTF-16 positions in the entire document. Page ranges exclude
// the newline between pages, and an empty page has equal start and end offsets.
export type LocatedRun = { start: number; end: number; run: Run }
export type PageText = {
  start: number
  end: number
  runs: LocatedRun[]
  method: 'text' | 'ocr'
  mixed: boolean
}
export type DocumentText = { text: string; pages: PageText[] }

type RawPage = Pick<PageText, 'method' | 'mixed'> & { runs: TextRun[] }
type Item = { run: TextRun; index: number }
const center = ({ run }: Item) => run.y + run.h / 2
const byX = (a: Item, b: Item) => a.run.x - b.run.x

// Text may be painted by column or appended later (e.g. a completed field).
// OCR sparse blocks also aren't guaranteed to be in reading order. Work in
// each baseline's coordinate frame so rotated pages sort the same as originals.
function* lines(runs: TextRun[]) {
  const groups = new Map<number, Item[]>()
  runs.forEach((run, index) => {
    const angle = Math.round((run.angle ?? 0) * 1000)
    if (!groups.has(angle)) groups.set(angle, [])
    groups.get(angle)!.push({run, index})
  })
  for (const group of groups.values()) {
    let row: Item[] = []
    for (const item of group.sort((a,b) => center(a) - center(b))) {
      if (row.length && center(item) - center(row[0]) > Math.min(item.run.h, row[0].run.h) * 0.55) {
        yield row.sort(byX)
        row = []
      }
      row.push(item)
    }
    if (row.length) yield row.sort(byX)
  }
}

function separator(previous: Item, next: Item, newLine: boolean) {
  // Only trust PDF.js separators when the two runs are still adjacent.
  const explicit = previous.index + 1 === next.index && next.run.separatorBefore
  if (explicit && (!newLine || explicit.includes('\n'))) return explicit
  if (newLine) return '\n'
  const a = previous.run
  const b = next.run
  if (/\s$/.test(a.text) || /^\s/.test(b.text)) return ''
  const gap = b.x - (a.x + a.w)
  return gap > Math.min(a.h, b.h) * 0.15 ? ' ' : ''
}

function assemble(input: RawPage[]): DocumentText {
  const parts: string[] = []
  const pages: PageText[] = []
  let offset = 0
  function append(value: string) {
    parts.push(value)
    offset += value.length
  }
  for (const page of input) {
    if (pages.length) append('\n')
    const start = offset
    const runs: LocatedRun[] = []
    let previous: Item | undefined
    for (const row of lines(page.runs)) {
      for (const item of row) {
        if (previous) append(separator(previous, item, item === row[0]))
        const run = item.run
        runs.push({ start: offset, end: offset + run.text.length, run })
        append(run.text)
        previous = item
      }
    }
    pages.push({ start, end: offset, runs, method: page.method, mixed: page.mixed })
  }
  return { text: parts.join(''), pages }
}

export async function readDocument(
  source: Source, forceOcr: boolean, signal: AbortSignal,
  progress: (page: number, method: PageText['method'], percent: number) => void,
): Promise<DocumentText> {
  const pages: RawPage[] = []
  const queue: number[] = []
  signal.throwIfAborted()
  for (let i = 0; i < source.count; i++) {
    if (!forceOcr) {
      progress(i + 1, 'text', 20 * i / source.count)
      signal.throwIfAborted()
      // A damaged text layer need not prevent recognition of the rendered page.
      const layer = await source.inspect(i).catch(() => undefined)
      signal.throwIfAborted()
      if (layer?.runs.some(run => /[^\s\u0000-\u001f\ufffd]/.test(run.text))) {
        pages[i] = { method: 'text', mixed: layer.needsOcr, runs: layer.runs }
        continue
      }
    }
    queue.push(i)
  }
  if (queue.length) {
    const { runOcr } = await import('@/features/redact/ocr')
    signal.throwIfAborted()
    await runOcr(source, queue, signal, {
      kind: 'runs',
      report(index, runs) { pages[index] = { method: 'ocr', mixed: false, runs } },
    }, (stage, percent) => progress(stage.kind === 'ocr' ? stage.page : queue[0] + 1, 'ocr', percent))
  }
  signal.throwIfAborted()
  const result = assemble(pages)
  progress(queue.length ? queue[queue.length - 1] + 1 : source.count, queue.length ? 'ocr' : 'text', 100)
  return result
}

// Binary search keeps highlighting proportional to the selected spans, even
// for PDFs where the generator emits a separate run for every character.
export function boxesFor(page: PageText, start: number, end: number) {
  const boxes: { x: number; y: number; w: number; h: number; angle: number }[] = []
  if (end <= start || end <= page.start || start >= page.end) return boxes
  const runs = page.runs
  let lo = 0, hi = runs.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (runs[mid].end <= start) lo = mid + 1
    else hi = mid
  }
  for (let i = lo; i < runs.length && runs[i].start < end; i++) {
    const { run, start: origin } = runs[i]
    const from = Math.max(start - origin, 0)
    const to = Math.min(end - origin, run.text.length)
    const { x, y, w, h, angle = 0, advances } = run
    if (w <= 0 || h <= 0 || to <= from) continue
    let left = advances?.[from], right = advances?.[to]
    if (left === undefined || right === undefined || !(right > left)) {
      left = w * from / run.text.length
      right = w * to / run.text.length
    }
    boxes.push({ x: x + left, y, w: right - left, h, angle })
  }
  return boxes
}
