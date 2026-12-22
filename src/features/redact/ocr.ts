import Tesseract, { type Block } from 'tesseract.js'
import { scanRuns, type Run, type Mask } from './detection'
import { localAsset, makeCanvas, type ScanStage, type Source } from './source'

function wordRuns(blocks: Block[], sx: number, sy: number) {
  const runs: Run[] = []
  for (const block of blocks) {
    for (const p of block.paragraphs ?? []) {
      for (const line of p.lines ?? []) {
        for (const word of line.words ?? []) {
          if (!word.text?.trim()) continue
          const { x0, x1 } = word.bbox
          const { y0, y1 } = line.bbox
          const advances = [0]
          for (const s of word.symbols ?? []) {
            for (let i = 0; i < s.text.length; i++) {
              advances.push((s.bbox.x1 - x0) / sx)
            }
          }
          runs.push({
            text: word.text, x: x0 / sx, y: y0 / sy,
            w: (x1 - x0) / sx, h: (y1 - y0) / sy,
            advances: advances.length === word.text.length + 1 ? advances : undefined,
          })
        }
      }
    }
  }
  return runs
}

function prepare(input: HTMLCanvasElement) {
  const { width, height } = input
  const scale = Math.min(2, 3000 / Math.max(width, height), Math.max(1, 1400 / width))
  if (scale === 1) return input
  const canvas = makeCanvas(width * scale, height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(input, 0, 0, canvas.width, canvas.height)
  return canvas
}

type Progress = (stage: ScanStage, percent: number) => void
type Output =
  | { kind: 'masks'; report: (page: number, masks: Mask[]) => void }
  | { kind: 'runs'; report: (page: number, runs: Run[]) => void }
  | { kind: 'text'; report: (page: number, text: string) => void }

export function recognizePages(
  source: Source, queue: number[], signal: AbortSignal,
  report: (page: number, masks: Mask[]) => void, progress: Progress,
) {
  return runOcr(source, queue, signal, { kind: 'masks', report }, progress)
}

export async function runOcr(
  source: Source, queue: number[], signal: AbortSignal,
  output: Output, progress: Progress,
) {
  signal.throwIfAborted()
  if (!queue.length) return
  let current = 0
  progress({ kind: 'load' }, 20)
  const update = (fraction: number) => progress(
    { kind: 'ocr', page: queue[current] + 1 },
    25 + 75 * (current + fraction) / queue.length,
  )
  // Tesseract can report language-loading errors only via errorHandler.
  let fail!: (reason: unknown) => void
  const failure = new Promise<never>((_, reject) => { fail = reject })
  const cancel = () => fail(signal.reason)
  signal.addEventListener('abort', cancel, { once: true })
  const loading = Tesseract.createWorker(['eng', 'chi_sim'], Tesseract.OEM.LSTM_ONLY, {
    langPath: localAsset('/ocr/lang'),
    workerPath: localAsset('/ocr/worker.min.js'),
    corePath: localAsset('/ocr/core'),
    workerBlobURL: false,
    cacheMethod: 'none',
    gzip: true,
    logger: ({ status, progress }) => {
      if (status === 'recognizing text' && !signal.aborted) update(progress)
    },
    errorHandler: fail,
  })
  try {
    const worker = await Promise.race([loading, failure])
    await Promise.race([worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT,
      user_defined_dpi: '200',
    }), failure])
    for (; current < queue.length; current++) {
      signal.throwIfAborted()
      update(0)
      const index = queue[current]
      const { canvas } = await source.render(index)
      signal.throwIfAborted()
      const input = prepare(canvas)
      const result = await Promise.race([
        worker.recognize(input, {}, output.kind === 'text' ? { text: true } : { blocks: true }),
        failure,
      ])
      signal.throwIfAborted()
      if (output.kind === 'text') {
        output.report(index, result.data.text.trim())
      } else {
        const runs = wordRuns(result.data.blocks ?? [], input.width / canvas.width, input.height / canvas.height)
        if (output.kind === 'runs') output.report(index, runs)
        else output.report(index, scanRuns(runs))
      }
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    void loading.then((worker) => worker.terminate()).catch(() => {})
  }
}
