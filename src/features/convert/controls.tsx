import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LoaderCircle, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask, type Tool } from '@/lib/history'
import { t } from '@/lib/i18n'

export function useBlobUrl(blob?: Blob) {
  const [value, setValue] = useState<{ source: Blob; url: string }>()
  useEffect(() => {
    if (!blob) return setValue(undefined)
    const url = URL.createObjectURL(blob)
    setValue({ source: blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return value?.source === blob ? value?.url : undefined
}

export const inputClass = 'mt-2 h-10 w-full min-w-0 rounded-lg border bg-background px-3 text-sm'
export const panelClass = 'min-w-0 space-y-5 rounded-2xl border bg-card p-4 shadow-xs sm:p-5'
export const barClass = 'flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs'

export function Quality({ value, change }: { value: number; change: (value: number) => void }) {
  const label = t('JPG 画质', 'JPG quality')
  return <label className="block text-sm font-medium">
    <span className="flex justify-between">{label}<span className="text-primary tabular-nums">{value}%</span></span>
    <input type="range" min="30" max="100" value={value} aria-label={label}
      className="mt-2 block w-full accent-primary" onChange={e => change(Number(e.target.value))}/>
  </label>
}

type WriteResult = { blob: Blob; filename: string }
type Write = (signal: AbortSignal, progress: (count: number) => void) => Promise<WriteResult>

export function useExport(tool: Tool) {
  const [progress, update] = useState<{ done: number; total: number }>()
  const controller = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => controller.current?.abort(), [])

  async function run(files: File[], total: number, write: Write) {
    if (controller.current) return
    const job = new AbortController()
    controller.current = job
    const tick = (done: number) => { if (!job.signal.aborted) update({ done, total }) }
    tick(0)
    try {
      const { blob, filename } = await write(job.signal, tick)
      job.signal.throwIfAborted()
      downloadBlob(blob, filename)
      toast.success(t('已导出', 'Exported') + ' · ' + formatBytes(blob.size))
      void recordTask({
        tool, names: files.map(file => file.name), outputBytes: blob.size,
        inputBytes: files.reduce((sum, file) => sum + file.size, 0),
      })
    } catch {
      if (!job.signal.aborted) toast.error(t(
        '导出失败，请检查源文件或分批处理。', 'Could not export. Check the source files or try a smaller batch.',
      ))
    } finally {
      if (controller.current === job) {
        controller.current = undefined
        update(undefined)
      }
    }
  }
  const cancel = () => {
    controller.current?.abort()
    controller.current = undefined
    update(undefined)
  }
  const actions = (children: ReactNode) => !progress ? children : (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm" role="status">
        <LoaderCircle className="size-4 animate-spin text-primary"/>
        {progress.done < progress.total
          ? t(`转换中 ${progress.done} / ${progress.total}`, `Converting ${progress.done} / ${progress.total}`)
          : t('正在生成文件…', 'Preparing download…')}
      </div>
      <Button variant="outline" className="w-full" onClick={cancel}><X/>{t('取消导出', 'Cancel export')}</Button>
    </div>
  )
  return { run, actions, busy: !!progress }
}
