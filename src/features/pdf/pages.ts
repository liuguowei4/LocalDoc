import { t } from '@/lib/i18n'

export interface PageRef {
  id: string
  /** Index in the incoming file list. */
  source: number
  /** Zero-based page index in the original PDF. */
  index: number
  /** Additional clockwise rotation, independent of the original PDF rotation. */
  turn: number
}

export type ExportMode = 'merge' | 'bySource' | 'ranges' | 'single'

export interface ExportPlan {
  groups: PageRef[][]
  error?: string
}

export function newPages(source: number, count: number): PageRef[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${source}:${index}`,
    source,
    index,
    turn: 0,
  }))
}

/** Commas separate output files. A plus combines multiple selections in one file. */
export function planExport(pages: PageRef[], mode: ExportMode, input: string): ExportPlan {
  if (!pages.length) return { groups: [], error: t('请至少保留一页', 'Keep at least one page.') }
  if (mode === 'merge') return { groups: [pages] }
  if (mode === 'bySource') {
    // Dragging a page across documents must never put it in another file.
    // Keep file order stable for duplicate names, and page order as edited.
    const sources = new Map<number, PageRef[]>()
    for (const page of pages) {
      const group = sources.get(page.source)
      if (group) group.push(page)
      else sources.set(page.source, [page])
    }
    return { groups: Array.from(sources.values()).sort((a, b) => a[0].source - b[0].source) }
  }
  if (mode === 'single') return { groups: pages.map((page) => [page]) }
  if (!input.trim()) return { groups: [], error: t('请填写要导出的页码范围', 'Enter the page ranges to export.') }
  const groups: PageRef[][] = []
  for (const field of input.normalize('NFKC').split(/[,、;\n]/)) {
    const selected: PageRef[] = []
    for (const part of field.split('+')) {
      const match = /^\s*(\d+)\s*(?:[-–—~至]\s*(\d+))?\s*$/u.exec(part)
      if (!match) return { groups: [], error: t('请用逗号分隔文件，例如 1-3, 4-6', 'Separate files with commas, e.g. 1-3, 4-6.') }
      const start = Number(match[1])
      const end = Number(match[2] ?? match[1])
      if (start < 1 || end > pages.length || start > end) {
        return {
          groups: [],
          error: t(
            `请按从小到大的顺序填写 1 至 ${pages.length} 以内的页码`,
            `Use pages 1 to ${pages.length}. Each range must be in ascending order.`,
          ),
        }
      }
      for (let i = start - 1; i < end; i++) selected.push(pages[i])
    }
    groups.push(selected)
  }
  return { groups }
}

interface EditState {
  pages: PageRef[]
  undo: PageRef[][]
}

type Edit =
  | { type: 'append'; pages: PageRef[] }
  | { type: 'undo' }
  | { type: 'rotate' | 'delete'; id: string }
  | { type: 'move'; from: string; to: string }

export function editPages(state: EditState, edit: Edit): EditState {
  const { pages, undo } = state
  if (edit.type === 'append') {
    // Adding a file must not cause Undo to silently discard that file.
    return { pages: pages.concat(edit.pages), undo: undo.map((step) => step.concat(edit.pages)) }
  }
  if (edit.type === 'undo') {
    return undo.length ? { pages: undo[undo.length - 1], undo: undo.slice(0, -1) } : state
  }
  const next = [...pages]
  if (edit.type === 'move') {
    const from = pages.findIndex((page) => page.id === edit.from)
    const to = pages.findIndex((page) => page.id === edit.to)
    if (from < 0 || to < 0 || from === to) return state
    next.splice(to, 0, ...next.splice(from, 1))
  } else {
    const index = pages.findIndex((page) => page.id === edit.id)
    if (index < 0) return state
    if (edit.type === 'delete') next.splice(index, 1)
    else next[index] = { ...next[index], turn: (next[index].turn + 90) % 360 }
  }
  return { pages: next, undo: [...undo.slice(-39), pages] }
}
