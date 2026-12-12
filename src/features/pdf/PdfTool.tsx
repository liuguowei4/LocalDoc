import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { AlertCircle, Download, Files, LoaderCircle, Plus, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { cn } from '@/lib/utils'
import { PageCard, PdfPreview } from './PageCard'
import { PdfClient } from './client'
import { editPages, newPages, planExport, type ExportMode, type PageRef } from './pages'

interface PdfToolProps {
  files: File[]
  onAdd: () => void
  onReset: () => void
}

const modes = [
  ['merge', '合并导出'],
  ['ranges', '按范围拆分'],
  ['single', '逐页拆分'],
] as const

function explainError(error: unknown, action: 'inspect' | 'export') {
  if (error instanceof Error && /passwor|encrypt/i.test(error.message)) {
    return '文件受密码保护，请先解锁再导入'
  }
  return action === 'inspect'
    ? '无法读取，请检查文件是否为有效的 PDF'
    : '导出失败，请检查文件是否损坏，或尝试分批导出'
}

function totalSize(files: File[]) {
  return files.reduce((sum, file) => sum + file.size, 0)
}

export default function PdfTool({ files, onAdd, onReset }: PdfToolProps) {
  const [client, setClient] = useState<PdfClient>()
  const appended = useRef(0)
  const [failed, setFailed] = useState<{ source: number; reason: string }[]>([])
  const [processed, setProcessed] = useState(0)
  const [{ pages, undo }, edit] = useReducer(editPages, { pages: [], undo: [] })
  const [preview, setPreview] = useState<PageRef>()
  const [mode, setMode] = useState<ExportMode>('merge')
  const [range, setRange] = useState('')
  const [compress, setCompress] = useState(false)
  const [progress, setProgress] = useState<string>()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    const instance = new PdfClient()
    setClient(instance)
    return () => instance.dispose()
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
          setFailed((items) => [...items, { source, reason: explainError(error, 'inspect') }])
        }
      }).finally(() => {
        if (!client.closed) setProcessed((count) => count + 1)
      })
    }
  }, [files, client])

  const pending = processed < files.length
  const exporting = progress !== undefined
  const loaded = files.slice(0, processed).filter((_, i) => !failed.some((f) => f.source === i))
  const { groups, error } = useMemo(() => planExport(pages, mode, range), [pages, mode, range])
  const ready = !!client && !error && !pending && !exporting
  const outputTitle = mode === 'merge' ? '合并' : '拆分'

  async function handleExport() {
    if (!ready || !client) return
    setProgress('正在导出…')
    try {
      const used = new Set(groups.flatMap((group) => group.map((page) => page.source)))
      const originals = files.filter((_, i) => used.has(i))
      const inputBytes = totalSize(originals)
      const blob = await client.export(groups, compress, (completed, total) => {
        setProgress(completed < total ? `处理中 ${completed} / ${total}` : '正在生成文件…')
      })
      if (client.closed) return
      const base = originals.length === 1 ? originals[0].name.replace(/\.pdf$/i, '') : 'LocalDoc'
      const suffix = groups.length > 1 ? 'zip' : 'pdf'
      downloadBlob(blob, `${base}-${outputTitle}${compress ? '-压缩' : ''}.${suffix}`)
      const result = compress ? `${formatBytes(inputBytes)} → ${formatBytes(blob.size)}` : formatBytes(blob.size)
      toast.success(`已导出 ${groups.length} 个 PDF · ${result}`)
      await recordTask({ tool: 'pdf', names: originals.map((file) => file.name), inputBytes, outputBytes: blob.size })
    } catch (error) {
      if (!client.closed) toast.error(explainError(error, 'export'))
    } finally {
      if (!client.closed) setProgress(undefined)
    }
  }

  const pageNumber = (id: string | number) => pages.findIndex((page) => page.id === id) + 1
  return (
    <section aria-label="PDF 页面整理" className="relative space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2 text-sm">
          {pending ? <LoaderCircle className="size-4 animate-spin text-primary" /> : <Files className="size-4 text-primary" />}
          <span aria-live="polite" className="font-medium tabular-nums">
            {pending ? `正在读取 ${processed + 1} / ${files.length}` : `${loaded.length} 个文件 · ${pages.length} 页`}
          </span>
          {!!loaded.length && <span className="text-xs text-muted-foreground">{formatBytes(totalSize(loaded))}</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => edit({ type: 'undo' })} disabled={!undo.length || exporting}>
            <Undo2 />撤销
          </Button>
          <Button size="sm" variant="ghost" className="mr-1 text-muted-foreground hover:bg-red-500/10 hover:text-red-500" onClick={onReset} disabled={exporting}>
            <Trash2 />清空
          </Button>
          <Button size="sm" variant="outline" onClick={onAdd} disabled={exporting}>
            <Plus />添加 PDF
          </Button>
        </div>
      </div>

      {!!failed.length && (
        <div role="alert" className="space-y-1 rounded-lg bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          {failed.map(({ source, reason }) => (
            <div className="flex items-start gap-2 break-all" key={source}>
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{files[source].name} · {reason}</span>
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
            screenReaderInstructions: { draggable: '按空格键选中页面，用方向键移动，再按空格键放下。按 Escape 取消。' },
            announcements: {
              onDragStart: ({ active }) => `已选中第 ${pageNumber(active.id)} 页`,
              onDragOver: ({ over }) => over ? `移至第 ${pageNumber(over.id)} 页` : undefined,
              onDragEnd: ({ over }) => over ? `已放到第 ${pageNumber(over.id)} 页` : '已取消移动',
              onDragCancel: () => '已取消移动',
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
          已移除所有页面，可撤销删除或添加其他 PDF。
        </div>
      )}
      {!!pages.length && (
        <div className="sticky bottom-3 z-20 space-y-3 rounded-2xl border bg-card p-4 shadow-[0_6px_28px_-8px_#1a315530]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="导出方式" className="inline-flex rounded-lg bg-muted p-1">
              {modes.map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant="ghost"
                  aria-pressed={value === mode}
                  disabled={exporting}
                  className={cn('rounded-md px-2.5 text-muted-foreground sm:px-3', value === mode && 'bg-card text-primary shadow-sm hover:bg-card')}
                  onClick={() => setMode(value)}
                >{label}</Button>
              ))}
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-between gap-3 sm:justify-end sm:gap-5">
              <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm">
                <Switch aria-label="压缩 PDF" checked={compress} disabled={exporting} onCheckedChange={setCompress} />
                压缩 PDF
              </label>
              <Button onClick={handleExport} disabled={!ready} className="min-w-36 flex-1 sm:flex-none">
                {exporting ? <><LoaderCircle className="animate-spin" />{progress}</> : (
                  <><Download />{mode === 'merge' ? '导出合并 PDF' : groups.length > 1 ? `导出 ZIP (${groups.length})` : '导出拆分 PDF'}</>
                )}
              </Button>
            </div>
          </div>
          {mode === 'ranges' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <input
                aria-label="页码范围"
                aria-invalid={!!range && !!error}
                aria-describedby="pdf-range-help"
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/40 sm:max-w-60"
                placeholder="例如 1-3, 4-6"
                disabled={exporting}
                onChange={(event) => setRange(event.target.value)}
                value={range}
              />
              <span id="pdf-range-help" className={cn('text-xs text-muted-foreground', range && error && 'text-destructive')}>
                {range && error ? error : '按当前页序填写，用逗号分隔文件，用 + 合并不连续页。'}
              </span>
            </div>
          )}
          {compress && (
            <p className="text-xs leading-5 text-amber-800 dark:text-amber-300">
              适合扫描件。压缩会将页面转为图片，文字将无法复制，链接会失效，部分文件可能变大。
            </p>
          )}
        </div>
      )}
      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(undefined) }}>
        {preview && client && (
          <DialogContent className="w-[min(92vw,920px)]">
            <DialogTitle className="pr-8 text-base font-semibold">第 {pageNumber(preview.id)} 页</DialogTitle>
            <DialogDescription className="truncate text-muted-foreground">{files[preview.source].name} · 原第 {preview.index + 1} 页</DialogDescription>
            <PdfPreview large page={preview} client={client} />
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}
