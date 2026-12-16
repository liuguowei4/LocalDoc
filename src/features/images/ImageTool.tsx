import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, Download, FileArchive, Image as ImageIcon, LoaderCircle, Plus,
  ShieldCheck, Trash2, TriangleAlert, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SizeTarget } from '@/components/SizeTarget'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { useI18n } from '@/lib/i18n'
import { targetBytes, type SizeInput } from '@/lib/sizeTarget'
import { cn } from '@/lib/utils'
import { archiveImages } from './archive'
import { buildJobs, ImageBatch, type ImageJob, type ImageState } from './batch'
import Comparison, { Thumbnail } from './Comparison'
import type { Format } from './encode'
import { ImageError, imageErrorMessage } from './errors'
import './images.css'

type Props = { files: File[]; onAdd: () => void; onReset: () => void }

const formats = { webp: 'WebP', jpeg: 'JPG', png: 'PNG' }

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
  const { t } = useI18n()
  const result = state?.status === 'ready' ? state.result : undefined
  const error = state?.status === 'failed' ? imageErrorMessage(state.reason) : undefined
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
        aria-pressed={active} aria-label={t('预览 ', 'Preview ') + job.file.name}>
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-card text-muted-foreground">
          {result ? <Thumbnail blob={result.thumbnail} />
            : state?.status === 'failed' ? <TriangleAlert className="size-4 text-amber-500" />
            : state ? <LoaderCircle className="size-4 animate-spin text-primary" />
            : <ImageIcon className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span title={job.file.name} className="mb-1 block truncate text-sm font-medium">{job.file.name}</span>
          {error
            ? <span className="block truncate text-xs text-destructive" title={error}>{error}</span>
            : <SizeChange input={job.file.size} output={result?.blob.size} />}
        </span>
      </button>
      <Button variant="ghost" size="icon-sm" disabled={!result || locked} className="shrink-0 text-muted-foreground"
        onClick={download} aria-label={t('下载 ', 'Download ') + job.outputName} title={t('下载图片', 'Download image')}>
        <Download />
      </Button>
      <Button variant="ghost" size="icon-sm" disabled={locked} className="shrink-0 text-muted-foreground hover:text-destructive"
        onClick={onRemove} aria-label={t('移除 ', 'Remove ') + job.file.name} title={t('移除图片', 'Remove image')}>
        <X />
      </Button>
    </li>
  )
}

export default function ImageTool({ files, onAdd, onReset }: Props) {
  const { t } = useI18n()
  const descriptions = {
    webp: t('支持透明背景，动图转换为首帧。', 'WebP preserves transparency. Animated images use the first frame.'),
    jpeg: t('透明区域填充白色，动图转换为首帧。', 'JPG fills transparent areas with white. Animated images use the first frame.'),
    png: t('PNG 原图无损优化，其他格式转换为静态 PNG。', 'PNG files are compressed losslessly. Other formats become still PNG images.'),
  }
  const [format, setFormat] = useState<Format>('webp')
  const [quality, setQuality] = useState(80)
  const [appliedQuality, setAppliedQuality] = useState(80)
  const [targeted, setTargeted] = useState(false)
  const [limit, setLimit] = useState<SizeInput>({ amount: '200', unit: 'KB' })
  const bytes = targetBytes(limit)
  const [appliedBytes, setAppliedBytes] = useState(bytes)
  const [paused, setPaused] = useState(false)
  const [removed, setRemoved] = useState(() => new Set<number>())
  const [selected, setSelected] = useState(0)
  const [states, setStates] = useState(() => new Map<string, ImageState>())
  const [batch] = useState(() => new ImageBatch(setStates))
  const [zipping, setZipping] = useState(false)
  const zipController = useRef<AbortController | null>(null)
  const adjusting = targeted ? bytes !== appliedBytes : format !== 'png' && appliedQuality !== quality

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedQuality(quality)
      if (bytes) setAppliedBytes(bytes)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [quality, bytes])
  const jobs = useMemo(() => buildJobs(files, removed, {
    format, quality: format === 'png' || targeted ? 100 : appliedQuality,
    targetBytes: targeted ? appliedBytes : undefined,
  }), [files, removed, format, appliedQuality, targeted, appliedBytes])

  useEffect(() => {
    batch.sync(jobs, paused)
  }, [batch, jobs, paused])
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
  const readyCount = ready.length + (ready.length === 1 ? ' image' : ' images')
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
      toast.success(t('已打包 ' + ready.length + ' 张图片', 'Created a ZIP with ' + readyCount))
      await recordTask({ tool: 'images', names: ready.map(job => job.file.name), inputBytes, outputBytes })
    } catch (error) {
      if (!controller.signal.aborted) toast.error(imageErrorMessage(error instanceof ImageError ? error.code : 'archive'))
    } finally {
      if (!controller.signal.aborted) setZipping(false)
      if (zipController.current === controller) zipController.current = null
    }
  }

  return (
    <div className="image-tool space-y-4">
      <section aria-label={t('图片转换设置', 'Image conversion settings')} className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium">{t('输出格式', 'Output format')}</span>
            <div className="flex rounded-lg bg-muted p-1" role="group" aria-label={t('输出格式', 'Output format')}>
              {(Object.keys(formats) as Format[]).map(value => (
                <button key={value} disabled={zipping} aria-pressed={format === value}
                  onClick={() => setFormat(value)}
                  className={cn('rounded-md px-3 py-1.5 text-xs font-semibold transition',
                    format === value ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}>{formats[value]}</button>
              ))}
            </div>
          </div>
          {(!targeted || format === 'png') && <div className="flex min-h-9 flex-[1_1_185px] items-center gap-3 text-sm">
            {format === 'png'
              ? <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"><ShieldCheck className="size-4" />{t('无损压缩', 'Lossless compression')}</span>
              : (
                <>
                  <label htmlFor="image-quality" className="font-medium">{t('画质', 'Quality')}</label>
                  <input id="image-quality" type="range" value={quality} min={1} max={100} disabled={zipping}
                    onChange={event => setQuality(Number(event.currentTarget.value))}
                    className="h-2 min-w-0 max-w-64 flex-1 cursor-pointer accent-primary" />
                  <output htmlFor="image-quality" className="w-10 font-semibold text-primary tabular-nums">{quality}%</output>
                </>
              )}
          </div>}
          <div className="ml-auto flex items-center gap-2">
            <Button disabled={zipping} variant="ghost" size="sm" onClick={onReset} className="text-muted-foreground"><Trash2 />{t('清空', 'Clear')}</Button>
            <Button disabled={zipping} variant="outline" size="sm" onClick={onAdd}><Plus />{t('添加图片', 'Add images')}</Button>
          </div>
        </div>
        <div className="mt-3 border-t pt-3">
          <SizeTarget value={limit} onChange={setLimit} label={t('每张图片上限', 'Per image')}
            enabled={targeted} onToggle={setTargeted} disabled={zipping} />
        </div>
        <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
          {descriptions[format]}{' '}
          {targeted
            ? (format === 'png'
              ? t('不会缩小尺寸。超出上限的图片不参与下载。', 'Dimensions stay the same. Images over the limit are excluded.')
              : t('同格式达标时保留原图。其他图片自动调整画质，必要时缩小尺寸。上限不含 ZIP 外壳。',
                'Matching files under the limit stay unchanged. Others use adaptive quality and may be resized. ZIP overhead is excluded.'))
            : t('同格式处理后若体积未减小，将保留原图。', 'When the format stays the same, we keep the original if the result is no smaller.')}
        </p>
      </section>

      <div className="image-workspace">
        <Comparison job={current} state={states.get(current.key)} paused={paused}
          onRetry={() => { setPaused(false); batch.retry(current.key) }} />
        <section aria-label={t('图片列表', 'Image list')} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
            <h2 className="text-sm font-semibold">{t('图片列表', 'Image list')} <span className="ml-1.5 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{jobs.length}</span></h2>
            <span role="status" className="text-xs text-muted-foreground tabular-nums">
              {adjusting ? (targeted ? t('请确认目标大小', 'Check size limit') : t('正在调整画质…', 'Adjusting quality…'))
                : t('已处理 ', 'Processed ') + completed + ' / ' + jobs.length}
              {failures > 0 && <span className="ml-2 text-amber-600 dark:text-amber-400">{failures}{t(' 张失败', ' failed')}</span>}
              {(paused || completed !== jobs.length) && <Button variant="ghost" size="xs" className="ml-1 text-primary"
                onClick={() => setPaused(!paused)}>{paused ? t('继续', 'Resume') : t('暂停', 'Pause')}</Button>}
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
              <span className="text-xs text-muted-foreground">{t('合计 ' + ready.length + ' 张', readyCount + ' ready')}</span>
              {ready.length > 0 && <SizeChange input={inputBytes} output={outputBytes} />}
            </div>
            <Button className="w-full" onClick={downloadZip} disabled={zipping || adjusting || !ready.length || completed !== jobs.length}>
              {zipping ? <><LoaderCircle className="animate-spin" />{t('正在打包…', 'Creating ZIP…')}</> : <><FileArchive />{t('打包下载 ZIP', 'Download ZIP')}</>}
            </Button>
            {zipping && <Button className="w-full" variant="ghost" size="sm"
              onClick={() => { zipController.current?.abort(); setZipping(false) }}>{t('取消打包', 'Cancel ZIP')}</Button>}
            {failures > 0 && <p className="text-xs text-muted-foreground">{t('仅打包成功的图片。选中失败项可重试。', 'The ZIP includes only successful images. Select a failed image to retry.')}</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
