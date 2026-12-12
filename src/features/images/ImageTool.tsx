import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, Download, FileArchive, Image as ImageIcon, LoaderCircle, Plus,
  ShieldCheck, Trash2, TriangleAlert, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { cn } from '@/lib/utils'
import { archiveImages } from './archive'
import { buildJobs, ImageBatch, type ImageJob, type ImageState } from './batch'
import Comparison, { Thumbnail } from './Comparison'
import type { Format } from './encode'
import './images.css'

type Props = { files: File[]; onAdd: () => void; onReset: () => void }

const formats = { webp: 'WebP', jpeg: 'JPG', png: 'PNG' }
const descriptions = {
  webp: '支持透明背景，动图转换为首帧。',
  jpeg: '透明区域填充白色，动图转换为首帧。',
  png: 'PNG 原图无损优化，其他格式转换为静态 PNG。',
}

function SizeChange({ input, output }: { input: number; output?: number }) {
  const delta = output == null || input === 0 ? 0 : (output - input) * 100 / input
  const percent = Math.max(-99.9, delta < -99 || Math.abs(delta) < 1 ? Number(delta.toFixed(1)) : Math.round(delta))
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground tabular-nums">
      <span>{formatBytes(input)}</span>
      {output != null && (
        <>
          <ArrowRight className="size-3 shrink-0" />
          <span className="font-medium text-foreground">{formatBytes(output)}</span>
          <span className={cn('rounded px-1.5 py-0.5 font-semibold',
            percent < 0 && 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
            percent === 0 && 'bg-muted',
            percent > 0 && 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
          )}>
            {percent > 0 ? '+' : ''}{percent}%
          </span>
        </>
      )}
    </span>
  )
}

type FileRowProps = {
  job: ImageJob
  state?: ImageState
  active: boolean
  locked: boolean
  onSelect: () => void
  onRemove: () => void
}

function FileRow({ job, state, active, locked, onSelect, onRemove }: FileRowProps) {
  const result = state?.status === 'ready' ? state.result : undefined
  async function download() {
    if (!result) return
    downloadBlob(result.blob, job.outputName)
    await recordTask({
      tool: 'images', names: [job.file.name],
      inputBytes: job.file.size, outputBytes: result.blob.size,
    })
  }
  return (
    <li className={cn('flex items-center gap-1 rounded-xl border px-2 transition-colors',
      active ? 'border-primary/30 bg-primary/5' : 'border-transparent hover:bg-muted/60',
    )}>
      <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 py-3 text-left" onClick={onSelect}
        aria-pressed={active} aria-label={'预览 ' + job.file.name}>
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-card text-muted-foreground">
          {result ? <Thumbnail blob={result.thumbnail} />
            : state?.status === 'failed' ? <TriangleAlert className="size-4 text-amber-500" />
            : state ? <LoaderCircle className="size-4 animate-spin text-primary" />
            : <ImageIcon className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span title={job.file.name} className="mb-1 block truncate text-sm font-medium">{job.file.name}</span>
          {state?.status === 'failed'
            ? <span className="block truncate text-xs text-destructive" title={state.reason}>{state.reason}</span>
            : <SizeChange input={job.file.size} output={result?.blob.size} />}
        </span>
      </button>
      <Button variant="ghost" size="icon-sm" disabled={!result || locked} className="shrink-0 text-muted-foreground"
        onClick={download} aria-label={'下载 ' + job.outputName} title="下载图片">
        <Download />
      </Button>
      <Button variant="ghost" size="icon-sm" disabled={locked} className="shrink-0 text-muted-foreground hover:text-destructive"
        onClick={onRemove} aria-label={'移除 ' + job.file.name} title="移除图片">
        <X />
      </Button>
    </li>
  )
}

export default function ImageTool({ files, onAdd, onReset }: Props) {
  const [format, setFormat] = useState<Format>('webp')
  const [quality, setQuality] = useState(80)
  const [appliedQuality, setAppliedQuality] = useState(80)
  const [removed, setRemoved] = useState(() => new Set<number>())
  const [selected, setSelected] = useState(0)
  const [states, setStates] = useState(() => new Map<string, ImageState>())
  const [batch] = useState(() => new ImageBatch(setStates))
  const [zipping, setZipping] = useState(false)
  const zipController = useRef<AbortController | null>(null)
  const adjusting = format !== 'png' && appliedQuality !== quality

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedQuality(quality), 250)
    return () => window.clearTimeout(timer)
  }, [quality])
  const jobs = useMemo(() => buildJobs(files, removed, {
    format, quality: format === 'png' ? 100 : appliedQuality,
  }), [files, removed, format, appliedQuality])

  useEffect(() => {
    batch.sync(jobs)
  }, [batch, jobs])
  useEffect(() => () => {
    batch.dispose()
    zipController.current?.abort()
  }, [batch])

  const current = jobs.find(job => job.id === selected) ?? jobs[0]
  if (!current) return null

  const ready = jobs.flatMap(job => {
    const state = states.get(job.key)
    return state?.status === 'ready' ? [{ ...job, blob: state.result.blob }] : []
  })
  const failures = jobs.filter(job => states.get(job.key)?.status === 'failed').length
  const completed = ready.length + failures
  const inputBytes = ready.reduce((bytes, job) => bytes + job.file.size, 0)
  const outputBytes = ready.reduce((bytes, job) => bytes + job.blob.size, 0)

  function remove(index: number) {
    if (jobs.length === 1) return onReset()
    const id = jobs[index].id
    if (id === current.id) setSelected((jobs[index + 1] ?? jobs[index - 1]).id)
    setRemoved(previous => new Set(previous).add(id))
  }

  async function downloadZip() {
    const controller = new AbortController()
    zipController.current = controller
    setZipping(true)
    try {
      const archive = await archiveImages(ready, controller.signal)
      controller.signal.throwIfAborted()
      downloadBlob(archive, 'LocalDoc-' + formats[format] + '.zip')
      toast.success('已打包 ' + ready.length + ' 张图片')
      await recordTask({ tool: 'images', names: ready.map(job => job.file.name), inputBytes, outputBytes })
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error instanceof Error ? error.message : '打包失败，请重试')
    } finally {
      if (!controller.signal.aborted) setZipping(false)
      zipController.current = null
    }
  }

  return (
    <div className="image-tool space-y-4">
      <section aria-label="图片转换设置" className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium">输出格式</span>
            <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="输出格式">
              {(Object.keys(formats) as Format[]).map(value => (
                <button key={value} disabled={zipping} aria-pressed={format === value}
                  onClick={() => setFormat(value)}
                  className={cn('rounded-md px-3 py-1.5 text-xs font-semibold transition',
                    format === value ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}>{formats[value]}</button>
              ))}
            </div>
          </div>
          <div className="flex min-h-9 flex-[1_1_185px] items-center gap-3 text-sm">
            {format === 'png'
              ? <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"><ShieldCheck className="size-4" />无损压缩</span>
              : (
                <>
                  <label htmlFor="image-quality" className="font-medium">画质</label>
                  <input id="image-quality" type="range" value={quality} min={1} max={100} disabled={zipping}
                    onChange={event => setQuality(Number(event.currentTarget.value))}
                    className="h-2 min-w-0 max-w-64 flex-1 cursor-pointer accent-primary" />
                  <output htmlFor="image-quality" className="w-10 font-semibold text-primary tabular-nums">{quality}%</output>
                </>
              )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button disabled={zipping} variant="ghost" size="sm" onClick={onReset} className="text-muted-foreground"><Trash2 />清空</Button>
            <Button disabled={zipping} variant="outline" size="sm" onClick={onAdd}><Plus />添加图片</Button>
          </div>
        </div>
        <p className="mt-2.5 text-xs leading-5 text-muted-foreground">{descriptions[format]}同格式处理后若体积未减小，将保留原图。</p>
      </section>

      <div className="image-workspace">
        <Comparison job={current} state={states.get(current.key)} onRetry={() => batch.retry(current.key)} />
        <section aria-label="图片列表" className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
            <h2 className="text-sm font-semibold">图片列表 <span className="ml-1.5 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{jobs.length}</span></h2>
            <span role="status" className="text-xs text-muted-foreground tabular-nums">
              {adjusting ? '正在调整画质…' : '已处理 ' + completed + ' / ' + jobs.length}
              {failures > 0 && <span className="ml-2 text-amber-600 dark:text-amber-400">{failures} 张失败</span>}
            </span>
          </div>
          <ul className="max-h-[min(44vh,24rem)] flex-1 space-y-1 overflow-y-auto p-2">
            {jobs.map((job, index) => (
              <FileRow key={job.id} job={job} state={states.get(job.key)} active={current.id === job.id}
                locked={zipping || adjusting} onSelect={() => setSelected(job.id)} onRemove={() => remove(index)} />
            ))}
          </ul>
          <div className="mt-auto space-y-3 border-t p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">合计 {ready.length} 张</span>
              {ready.length > 0 && <SizeChange input={inputBytes} output={outputBytes} />}
            </div>
            <Button className="w-full" onClick={downloadZip} disabled={zipping || adjusting || !ready.length || completed !== jobs.length}>
              {zipping ? <><LoaderCircle className="animate-spin" />正在打包…</> : <><FileArchive />打包下载 ZIP</>}
            </Button>
            {failures > 0 && <p className="text-xs text-muted-foreground">仅打包成功的图片。选中失败项可重试。</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
