import { describe, expect, it, vi } from 'vitest'
import type { ScanStage, Source, TextRun } from '@/features/redact/source'
import { boxesFor, readDocument } from '@/features/compare/extract'

const run = (text: string, x = 0, y = 0, extra: Partial<TextRun> = {}): TextRun =>
  ({ text, x, y, h: 10, w: text.length * 10, ...extra })
const doc = (count: number, inspect: Source['inspect']): Source => ({ count, inspect, render: vi.fn() })

vi.mock('@/features/redact/ocr', () => ({
  runOcr: async (
    _source: Source, queue: number[], signal: AbortSignal,
    output: { kind: string; report: (page: number, runs: TextRun[]) => void },
    progress: (stage: ScanStage, percent: number) => void,
  ) => {
    expect(output.kind).toBe('runs')
    progress({ kind: 'load' }, 20)
    for (const i of queue) {
      signal.throwIfAborted()
      progress({ kind: 'ocr', page: i + 1 }, 25 + i)
      output.report(i, i === 1 ? [] : [run(String(i + 1), 60, 1), run('scan', 0, 0)])
    }
  },
}))

describe('contract extraction and page overlays', () => {
  it('recovers reading order, native separators and line breaks from fragmented text', async () => {
    const source = doc(1, async () => ({
      needsOcr: false,
      runs: [
        run('1日', 21, 40), run('到期', 0, 40),
        run('甲方'), run('B', 21, 0, { separatorBefore: '  ' }),
        run('C', 32, 0, { separatorBefore: '\n' }),
        run('Total ', 0, 20), run('42', 70, 21), run('元', 90, 21),
      ],
    }))
    const result = await readDocument(source, false, new AbortController().signal, vi.fn())
    expect(result.text).toBe('甲方  B\nC\nTotal 42元\n到期1日')
    expect(result.pages[0]).toMatchObject({ start: 0, end: result.text.length, method: 'text', mixed: false })
    for (const item of result.pages[0].runs) {
      expect(result.text.slice(item.start, item.end)).toBe(item.run.text)
    }
  })

  it('preserves blank pages, tries OCR on unreadable layers and identifies pages with images', async () => {
    const source = doc(4, async i => {
      if (i === 0) throw new Error('unreadable font')
      if (i === 1) return { runs: [], needsOcr: true }
      if (i === 2) return { runs: [run('总价💰')], needsOcr: true }
      return { runs: [run(' \ufffd')], needsOcr: false }
    })
    const progress = vi.fn()
    const { text, pages } = await readDocument(source, false, new AbortController().signal, progress)
    expect(text).toBe('scan 1\n\n总价💰\nscan 4')
    expect(pages.map(p => [p.method, p.mixed, p.start, p.end])).toEqual([
      ['ocr', false, 0, 6], ['ocr', false, 7, 7], ['text', true, 8, 12], ['ocr', false, 13, 19],
    ])
    expect(boxesFor(pages[3], 18, 19)).toEqual([{x: 60, y: 1, w: 10, h: 10, angle: 0}])
    expect(progress).toHaveBeenCalledWith(2, 'ocr', 26)
    expect(progress).toHaveBeenLastCalledWith(4, 'ocr', 100)
  })

  it('uses per-glyph advances, clips cross-page ranges and retains the rotation frame', async () => {
    const angle = Math.PI / 2
    const { pages } = await readDocument(doc(2, async () => ({
      needsOcr: false,
      runs: [
        run('fee', 20, -100, { angle, advances: [0, 6, 18, 30] }),
        run('25', 50, -100, { angle }),
      ],
    })), false, new AbortController().signal, vi.fn())
    expect(boxesFor(pages[0], 1, 2)).toEqual([{x: 26, y: -100, w: 12, h: 10, angle}])
    expect(boxesFor(pages[0], 2, 4)).toEqual([
      { x: 38, y: -100, w: 12, h: 10, angle }, { x: 50, y: -100, w: 10, h: 10, angle },
    ])
    expect(boxesFor(pages[0], 4, 7)).toEqual([{x: 60, y: -100, w: 10, h: 10, angle}])
    expect(boxesFor(pages[1], 4, 7)).toEqual([{x: 20, y: -100, w: 6, h: 10, angle}])
    expect(boxesFor(pages[0], 1, 1)).toEqual([])
    expect(boxesFor(pages[1], 0, 6)).toEqual([])
  })

  it('allows full-page OCR without extracting the hidden text layer', async () => {
    const inspect = vi.fn()
    const { text, pages } = await readDocument(doc(1, inspect), true, new AbortController().signal, vi.fn())
    expect(inspect).not.toHaveBeenCalled()
    expect(text).toBe('scan 1')
    expect(pages[0].method).toBe('ocr')
  })

  it('does not retry an aborted inspection with OCR', async () => {
    const controller = new AbortController()
    const inspect = vi.fn(async () => { controller.abort(); throw controller.signal.reason })
    const progress = vi.fn()
    await expect(readDocument(doc(2, inspect), false, controller.signal, progress))
      .rejects.toMatchObject({ name: 'AbortError' })
    expect(inspect).toHaveBeenCalledOnce()
    expect(progress).toHaveBeenCalledTimes(1)
  })
})
