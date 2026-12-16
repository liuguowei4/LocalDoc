import { useEffect, useState } from 'react'
import { ChevronsLeftRight, FileImage, LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { imageErrorMessage } from './errors'
import type { Converted } from './encode'
import type { ImageJob, ImageState } from './batch'

function useObjectUrl(blob: Blob) {
  const [source, setSource] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    setSource({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return source?.blob === blob ? source.url : undefined
}

export function Thumbnail({ blob }: { blob: Blob }) {
  const src = useObjectUrl(blob)
  return <img src={src} alt="" className="size-full object-contain" />
}

function SplitView({ file, result }: { file: File; result: Converted }) {
  const { t } = useI18n()
  const [split, setSplit] = useState(50)
  const before = useObjectUrl(file)
  const after = useObjectUrl(result.blob)
  const original = t('原图', 'Original')
  const processed = t('处理后', 'Result')
  const imageClass = 'pointer-events-none absolute inset-0 size-full select-none object-contain'
  const labelClass = 'pointer-events-none absolute top-3 rounded-md bg-slate-950/65 px-2 py-1 text-xs text-white backdrop-blur-md'
  return (
    <div className="image-compare relative min-h-60 flex-1 overflow-hidden focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary">
      <img alt={original} src={before} className={imageClass} style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }} />
      <img alt={processed} src={after} className={imageClass} style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }} />
      <span aria-hidden="true" className={labelClass + ' left-3'}>{original}</span>
      <span aria-hidden="true" className={labelClass + ' right-3'}>{processed}</span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_5px_#0006]" style={{ left: split + '%' }}>
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-slate-800 shadow-lg ring-1 ring-black/10">
          <ChevronsLeftRight className="size-5" />
        </span>
      </div>
      <input aria-label={t('画质对比', 'Compare quality')} aria-valuetext={t('原图占 ' + split + '%', split + '% original')} type="range" min={0} max={100}
        value={split} onChange={event => setSplit(Number(event.currentTarget.value))}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  )
}

type Props = { job: ImageJob; state?: ImageState; onRetry: () => void; paused?: boolean }

export default function Comparison({ job, state, onRetry, paused }: Props) {
  const { t } = useI18n()
  const result = state?.status === 'ready' ? state.result : undefined
  return (
    <section aria-label={t('画质对比预览', 'Image comparison preview')} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
        <h2 className="text-sm font-semibold">{t('画质对比', 'Compare quality')}</h2>
        <span className="text-xs text-muted-foreground">{t('左右拖动滑块查看差异', 'Drag the slider to compare')}</span>
      </div>
      {result ? (
        <SplitView file={job.file} result={result} />
      ) : (
        <div className="flex min-h-60 flex-1 flex-col items-center justify-center gap-3 bg-muted/50 p-5 text-center text-sm text-muted-foreground">
          {state?.status === 'failed' ? (
            <>
              <TriangleAlert className="size-7 text-amber-500" />
              <span>{imageErrorMessage(state.reason)}</span>
              <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw />{t('重试', 'Retry')}</Button>
            </>
          ) : paused ? (
            <span>{t('已暂停处理', 'Processing paused')}</span>
          ) : (
            <>
              <LoaderCircle className="size-6 animate-spin text-primary" />
              <span>{state ? t('正在处理图片…', 'Processing image…') : t('等待处理…', 'Waiting to process…')}</span>
            </>
          )}
        </div>
      )}
      <div className="flex min-h-14 flex-wrap items-center gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
        <FileImage className="size-4 shrink-0" />
        <span className="min-w-20 flex-1 truncate" title={job.outputName}>{job.outputName}</span>
        {result && (
          <span className="shrink-0 tabular-nums">
            {result.originalKept && <span className="mr-2 text-primary">{t('保留原图', 'Original kept')}</span>}
            {result.resized && <span className="mr-2 text-primary">{t('已缩小', 'Resized')}</span>}
            {result.width} × {result.height}
          </span>
        )}
      </div>
    </section>
  )
}
