import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImageError } from '@/features/images/errors'
import { downloadBlob, formatBytes, outputStem } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t } from '@/lib/i18n'
import { exportRaster, outputs, type Output, type Overlay } from './raster'
import type { Source } from './source'

type Options = {
  tool: 'watermark' | 'redact'
  file: File
  source?: Source
  index: number
  overlay: Overlay
}

export function useRasterExport({ tool, file, source, index, overlay }: Options) {
  const [format, setFormat] = useState<Output>('pdf')
  const [progress, setProgress] = useState<number>()
  const job = useRef<AbortController | null>(null)
  const busy = progress !== undefined

  useEffect(() => () => { job.current?.abort() }, [])

  function cancel() {
    if (!job.current) return
    job.current.abort()
    job.current = null
    setProgress(undefined)
    toast.info(t('已取消导出，编辑内容已保留', 'Export cancelled. Your edits are still here.'))
  }

  async function save() {
    if (!source || job.current) return
    const controller = new AbortController()
    const { signal } = controller
    job.current = controller
    setProgress(0)
    try {
      const stem = outputStem(file.name) + (tool === 'watermark'
        ? t('-水印', '-watermarked') : t('-已脱敏', '-redacted'))
      const { blob, filename } = await exportRaster({
        source, pageIndex: index, format, stem, overlay, signal,
        progress: step => { if (!signal.aborted) setProgress(step) },
      })
      signal.throwIfAborted()
      downloadBlob(blob, filename)
      toast.success((tool === 'watermark'
        ? t('已导出水印文件 · ', 'Watermarked file exported · ')
        : t('已导出脱敏文件 · ', 'Redacted file exported · ')) + formatBytes(blob.size))
      void recordTask({ tool, names: [file.name], inputBytes: file.size, outputBytes: blob.size })
    } catch (error) {
      if (!signal.aborted) toast.error(error instanceof ImageError ? error.message :
        t('导出失败，请检查文件或减少页数后重试。', 'Export failed. Check the file or try fewer pages.'))
    } finally {
      if (job.current === controller) {
        job.current = null
        setProgress(undefined)
      }
    }
  }

  return {
    tool, index, count: source?.count ?? 1, format, setFormat, ...outputs[format],
    busy, progress, cancel, save,
  }
}
