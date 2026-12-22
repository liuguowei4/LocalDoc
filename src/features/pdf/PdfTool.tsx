import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { AlertCircle, Download, Files, LoaderCircle, Plus, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SizeTarget } from '@/components/SizeTarget'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t as translate, useI18n } from '@/lib/i18n'
import { targetBytes, type SizeInput } from '@/lib/sizeTarget'
import { cn } from '@/lib/utils'
import { PageCard, PdfPreview } from './PageCard'
import { PdfClient } from './client'
import { editPages, newPages, planExport, type ExportMode, type PageRef } from './pages'

interface PdfToolProps {
  initialTarget?: boolean
  files: File[]
  onAdd: () => void
  onReset: () => void
}

function isProtected(error: unknown) {
  return error instanceof Error && /passwor|encrypt/i.test(error.message)
}

function explainError(protectedFile: boolean, action: 'inspect' | 'export') {
  if (protectedFile) {
    return translate('文件受密码保护，请先解锁再导入', 'Unlock this password-protected PDF before adding it.')
  }
  return action === 'inspect'
    ? translate('无法读取，请检查文件是否为有效的 PDF', 'Could not read this file. Check that it is a valid PDF.')
    : translate('导出失败，请检查文件是否损坏，或尝试分批导出', 'Export failed. Check for damaged files or try smaller batches.')
}

function totalSize(files: File[]) {
  return files.reduce((sum, file) => sum + file.size, 0)
}

export default function PdfTool({ files, onAdd, onReset, initialTarget = false }: PdfToolProps) {
  const { t, locale } = useI18n()
  const [client, setClient] = useState<PdfClient>()
  const appended = useRef(0)
  const [failed, setFailed] = useState<{ source: number; protectedFile: boolean }[]>([])
  const [processed, setProcessed] = useState(0)
  const [{ pages, undo }, edit] = useReducer(editPages, { pages: [], undo: [] })
  const [preview, setPreview] = useState<PageRef>()
  const [choice, setChoice] = useState<ExportMode>(initialTarget ? 'bySource' : 'merge')
  const [range, setRange] = useState('')
  const [compress, setCompress] = useState(initialTarget)
  const [targeted, setTargeted] = useState(initialTarget)
  const [limit, setLimit] = useState<SizeInput>({ amount: '1', unit: 'MB' })
  const cap = compress && targeted ? targetBytes(limit) : undefined
  const controller = useRef<AbortController | null>(null)
  const [missed, setMissed] = useState<{ group: number; bytes: number; name?: string }>()
  const [result, setResult] = useState<{ input: number; output: number; count: number }>()
  const [progress, setProgress] = useState<{ completed: number; total: number }>()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    const instance = new PdfClient()
    setClient(instance)
    return () => {
      instance.dispose()
      controller.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!client || client.closed) return
    // Jobs run in order. Appending new PDFs never re-reads or resets existing pages.
    while (appended.current < files.length) {
      const source = appended.current++
      client.inspect(files[source], source).then((count) => {
        if (!client.closed) edit({ type: 'append', pages: newPages(source, count) })
      }).catch((error) => {
        if (!client.closed) {
          setFailed((items) => [...items, { source, protectedFile: isProtected(error) }])
        }
      }).finally(() => {
        if (!client.closed) setProcessed((count) => count + 1)
      })
    }
  }, [files, client])

  const pending = processed < files.length
  const exporting = progress !== undefined
  const loaded = files.slice(0, processed).filter((_, i) => !failed.some((f) => f.source === i))
  const sourceCount = useMemo(() => new Set(pages.map(page => page.source)).size, [pages])
  const batch = initialTarget && sourceCount > 1
  const mode = initialTarget && !batch && choice === 'merge' ? 'bySource' : choice
  const modes: [ExportMode, string][] = []
  if (initialTarget) modes.push(['bySource', batch ? t('分别压缩', 'Separate PDFs') : t('整份压缩', 'All pages')])
  if (!initialTarget || batch) modes.push(['merge', batch ? t('合并压缩', 'Merge PDFs') : t('合并导出', 'Merge')])
  modes.push(['ranges', t('按范围拆分', 'Split by range')], ['single', t('逐页拆分', 'Split by page')])
  const { groups, error } = useMemo(() => planExport(pages, mode, range), [pages, mode, range, locale])
  useEffect(() => {
    setMissed(undefined)
    setResult(undefined)
  }, [pages, mode, range, cap])
  const ready = !!client && !error && !pending && !exporting && cap !== 0
  const exportLabel = mode === 'bySource' && groups.length === 1 ? t('导出压缩 PDF', 'Export compressed PDF')
    : mode === 'merge' ? t('导出合并 PDF', 'Export merged PDF')
    : groups.length > 1 ? t(`导出 ZIP (${groups.length})`, `Export ZIP (${groups.length})`)
    : t('导出拆分 PDF', 'Export split PDF')
  const progressLabel = !progress?.total ? t('正在导出…', 'Exporting…')
    : progress.completed < progress.total ? t(`处理中 ${progress.completed} / ${progress.total}`, `Processing ${progress.completed} / ${progress.total}`)
    : t('正在生成文件…', 'Preparing download…')

  async function handleExport() {
    if (!ready || !client) return
    const active = new AbortController()
    controller.current = active
    setMissed(undefined)
    setResult(undefined)
    setProgress({ completed: 0, total: 0 })
    try {
      const used = new Set(groups.flatMap((group) => group.map((page) => page.source)))
      const originals = files.filter((_, i) => used.has(i))
      const inputBytes = totalSize(originals)
      const blob = await client.export({ groups, mode, compress, targetBytes: cap }, (completed, total) => {
        setProgress({ completed, total })
      }, active.signal)
      if (client.closed || active.signal.aborted) return
      const base = originals.length === 1 ? originals[0].name.replace(/\.pdf$/i, '') : 'LocalDoc'
      const suffix = groups.length > 1 ? 'zip' : 'pdf'
      const outputTitle = mode === 'bySource' ? ''
        : mode === 'merge' ? translate('-合并', '-merged')
        : translate('-拆分', '-split')
      downloadBlob(blob, `${base}${outputTitle}${compress ? translate('-压缩', '-compressed') : ''}.${suffix}`)
      if (cap) setResult({ input: inputBytes, output: blob.size, count: groups.length })
      const size = compress ? `${formatBytes(inputBytes)} → ${formatBytes(blob.size)}` : formatBytes(blob.size)
      toast.success(translate(`已导出 ${groups.length} 个 PDF · ${size}`, `Exported ${groups.length} ${groups.length === 1 ? 'PDF' : 'PDFs'} · ${size}`))
      await recordTask({ tool: initialTarget ? 'compress' : 'pdf', names: originals.map((file) => file.name), inputBytes, outputBytes: blob.size })
    } catch (error) {
      if (client.closed || active.signal.aborted) return
      const miss = error instanceof Error && /^PDF_TARGET_EXCEEDED:(\d+):(\d+)$/.exec(error.message)
      if (miss) {
        const group = Number(miss[1])
        const name = mode === 'bySource' ? files[groups[group - 1][0].source].name : undefined
        setMissed({ group, bytes: Number(miss[2]), name })
      }
      else toast.error(explainError(isProtected(error), 'export'))
    } finally {
      controller.current = null
      if (!client.closed) setProgress(undefined)
    }
  }

  const pageNumber = (id: string | number) => pages.findIndex((page) => page.id === id) + 1
  return (
    <section aria-label={t('PDF 页面整理', 'PDF organizer')} className="relative space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2 text-sm">
          {pending ? <LoaderCircle className="size-4 animate-spin text-primary" /> : <Files className="size-4 text-primary" />}
          <span aria-live="polite" className="font-medium tabular-nums">
            {pending
              ? t(`正在读取 ${processed + 1} / ${files.length}`, `Reading file ${processed + 1} of ${files.length}`)
              : t(`${loaded.length} 个文件 · ${pages.length} 页`, `${loaded.length} ${loaded.length === 1 ? 'file' : 'files'} · ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`)}
          </span>
          {!!loaded.length && <span className="text-xs text-muted-foreground">{formatBytes(totalSize(loaded))}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => edit({ type: 'undo' })} disabled={!undo.length || exporting}>
            <Undo2 />{t('撤销', 'Undo')}
          </Button>
          <Button size="sm" variant="ghost" className="mr-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-500" onClick={onReset} disabled={exporting}>
            <Trash2 />{t('清空', 'Clear')}
          </Button>
          <Button size="sm" variant="outline" onClick={onAdd} disabled={exporting}>
            <Plus />{t('添加 PDF', 'Add PDF')}
          </Button>
        </div>
      </div>

      {!!failed.length && (
        <div role="alert" className="space-y-1 rounded-lg bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          {failed.map(({ source, protectedFile }) => (
            <div className="flex items-start gap-2 [overflow-wrap:anywhere]" key={source}>
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{files[source].name} · {explainError(protectedFile, 'inspect')}</span>
            </div>
          ))}
        </div>
      )}
      {client && pages.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (over && active.id !== over.id) edit({ type: 'move', from: String(active.id), to: String(over.id) })
          }}
          accessibility={{
            screenReaderInstructions: {
              draggable: t(
                '按空格键选中页面，用方向键移动，再按空格键放下。按 Escape 取消。',
                'Press Space to pick up a page, move it with the arrow keys, then press Space to drop it. Press Escape to cancel.',
              ),
            },
            announcements: {
              onDragStart: ({ active }) => t(`已选中第 ${pageNumber(active.id)} 页`, `Picked up page ${pageNumber(active.id)}.`),
              onDragOver: ({ over }) => over ? t(`移至第 ${pageNumber(over.id)} 页`, `Moving to position ${pageNumber(over.id)}.`) : undefined,
              onDragEnd: ({ over }) => over
                ? t(`已放到第 ${pageNumber(over.id)} 页`, `Dropped at position ${pageNumber(over.id)}.`)
                : t('已取消移动', 'Move canceled.'),
              onDragCancel: () => t('已取消移动', 'Move canceled.'),
            },
          }}
        >
          <SortableContext items={pages} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(135px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] sm:gap-4">
              {pages.map((page, i) => (
                <PageCard
                  key={page.id}
                  page={page}
                  position={i + 1}
                  filename={files[page.source].name}
                  client={client}
                  disabled={exporting}
                  onPreview={() => setPreview(page)}
                  onRotate={() => edit({ type: 'rotate', id: page.id })}
                  onDelete={() => edit({ type: 'delete', id: page.id })}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
      {!pending && pages.length === 0 && loaded.length > 0 && (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">
          {t('已移除所有页面，可撤销删除或添加其他 PDF。', 'All pages removed. Undo the last deletion or add another PDF.')}
        </div>
      )}
      {!!pages.length && (
        <div className={cn('bottom-3 z-20 space-y-3 rounded-2xl border bg-card p-4 shadow-[0_6px_28px_-8px_#1a315530]',
          compress && targeted ? 'md:sticky' : 'sticky')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={t('导出方式', 'Export mode')} className={cn(
              'rounded-lg bg-muted p-1', batch ? 'grid w-full grid-cols-2 sm:inline-flex sm:w-auto' : 'inline-flex max-w-full flex-wrap',
            )}>
              {modes.map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant="ghost"
                  aria-pressed={value === mode}
                  disabled={exporting}
                  className={cn('rounded-md px-2 text-muted-foreground sm:px-3', batch && 'max-sm:text-xs max-sm:px-1', value === mode && 'bg-card text-primary shadow-sm hover:bg-card')}
                  onClick={() => setChoice(value)}
                >{label}</Button>
              ))}
            </div>
            <div className="flex flex-auto flex-wrap items-center justify-between gap-3 sm:justify-end sm:gap-5">
              {!initialTarget && <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs sm:text-sm">
                <Switch aria-label={t('压缩 PDF', 'Compress PDF')} checked={compress} disabled={exporting} onCheckedChange={setCompress} />
                {t('压缩 PDF', 'Compress PDF')}
              </label>}
              {exporting && <Button variant="outline" size="sm" onClick={() => controller.current?.abort()}>
                {t('取消导出', 'Cancel export')}
              </Button>}
              <Button onClick={handleExport} disabled={!ready} aria-live="polite" className="min-w-36 flex-auto px-3 text-xs sm:flex-none sm:px-4 sm:text-sm">
                {exporting ? <><LoaderCircle className="animate-spin" />{progressLabel}</> : <><Download />{exportLabel}</>}
              </Button>
            </div>
          </div>
          {batch && (mode === 'bySource' || mode === 'merge') && (
            <p className="text-xs leading-5 text-muted-foreground">
              {mode === 'bySource'
                ? t(`将按原文件分别导出 ${sourceCount} 份 PDF，打包为 ZIP。同名文件自动编号。`,
                    `Download ${sourceCount} separate PDFs in one ZIP. Duplicate file names are numbered.`)
                : t(`将按当前页序把 ${sourceCount} 份文件合成一份 PDF。`,
                    `Combine ${sourceCount} files into one PDF in the current page order.`)}
            </p>
          )}
          {mode === 'ranges' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <input
                aria-label={t('页码范围', 'Page ranges')}
                aria-invalid={!!range && !!error}
                aria-describedby={initialTarget ? 'compress-range-help' : 'pdf-range-help'}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/40 sm:max-w-60"
                placeholder={t('例如 1-3, 4-6', 'e.g. 1-3, 4-6')}
                disabled={exporting}
                onChange={(event) => setRange(event.target.value)}
                value={range}
              />
              <span id={initialTarget ? 'compress-range-help' : 'pdf-range-help'} className={cn('text-xs text-muted-foreground', range && error && 'text-destructive')}>
                {range && error ? error : t(
                  '按当前页序填写，用逗号分隔文件，用 + 合并不连续页。',
                  'Use the current page order. Separate files with commas and join pages with +.',
                )}
              </span>
            </div>
          )}
          {compress && <>
            <div className="border-t pt-3">
              <SizeTarget enabled={targeted} onToggle={setTargeted} disabled={exporting}
                value={limit} onChange={setLimit} label={t('每份 PDF 上限', 'Per PDF')} />
            </div>
            <p className="text-xs leading-5 text-amber-800 dark:text-amber-300">
              {targeted ? t(
                '按每份 PDF 限制大小，不计 ZIP 外壳。优先保留原页面，超限时转为图片，文字将无法复制，链接会失效。请保留原件并检查清晰度。',
                'The limit applies to each PDF, excluding ZIP overhead. Pages are preserved when possible. Larger files may become images and lose selectable text and links. Keep the original and check readability.',
              ) : t(
                '适合扫描件。压缩会将页面转为图片，文字将无法复制，链接会失效，部分文件可能变大。',
                'Best for scans. Compression converts pages to images, so you lose selectable text and links. Some files may get larger.',
              )}
            </p>
            {missed && <p role="alert" className="text-sm font-medium text-destructive [overflow-wrap:anywhere]">
              {missed.name && <><bdi>{missed.name}</bdi> · </>}
              {t(
                `第 ${missed.group} 份 PDF 压缩后为 ${formatBytes(missed.bytes, 2)}，仍超出上限，未导出。请提高上限或拆分为更多文件。`,
                `PDF ${missed.group} is still over the limit at ${formatBytes(missed.bytes, 2)}. Nothing was exported. Raise the limit or split the document into smaller files.`,
              )}
            </p>}
            {result && <p role="status" className="text-sm font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
              {result.count === 1
                ? t('符合上限', 'Within limit')
                : t(`${result.count} 份 PDF 均符合上限 · ZIP`, `All ${result.count} PDFs fit · ZIP`)}
              {' · '}{formatBytes(result.input)} → {formatBytes(result.output)}
            </p>}
          </>}
        </div>
      )}
      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(undefined) }}>
        {preview && client && (
          <DialogContent className="w-[min(92vw,920px)]">
            <DialogTitle className="pr-8 text-base font-semibold">
              {t(`第 ${pageNumber(preview.id)} 页`, `Page ${pageNumber(preview.id)}`)}
            </DialogTitle>
            <DialogDescription className="truncate text-muted-foreground">
              {files[preview.source].name} · {t(`原第 ${preview.index + 1} 页`, `Original page ${preview.index + 1}`)}
            </DialogDescription>
            <PdfPreview large page={preview} client={client} />
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}
