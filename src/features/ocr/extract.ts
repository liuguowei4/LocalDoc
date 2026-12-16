import type { Source, ScanStage } from '@/features/redact/source'

export type Method = 'text' | 'ocr'
export type PageResult = { method: Method; text: string; original: string }
export type Results = (PageResult | undefined)[]

export async function extractPages(
  source: Source, preferText: boolean, signal: AbortSignal,
  report: (index: number, result: PageResult) => void,
  progress: (stage: ScanStage, percent: number) => void,
) {
  const queue: number[] = []
  for (let index = 0; index < source.count; index++) {
    signal.throwIfAborted()
    if (preferText && source.readText) {
      progress({ kind: 'text', page: index + 1, total: source.count }, 20 * index / source.count)
      // A damaged or missing text layer need not prevent OCR of the visible page.
      const text = await source.readText(index).catch(() => '')
      signal.throwIfAborted()
      if (text.trim()) {
        report(index, { method: 'text', text, original: text })
        continue
      }
    }
    queue.push(index)
  }
  if (!queue.length) return
  const { runOcr } = await import('@/features/redact/ocr')
  await runOcr(source, queue, signal, {
    kind: 'text',
    report: (index, text) => report(index, { method: 'ocr', text, original: text }),
  }, progress)
}

// Pages with a text layer may finish before scans that precede them.
export function plainText(results: Results) {
  return results.map(page => page?.text ?? '').join('\n\n')
}
