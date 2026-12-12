import { useEffect, useState } from 'react'
import { ChevronsLeftRight, FileImage, LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
  const [split, setSplit] = useState(50)
  const before = useObjectUrl(file)
  const after = useObjectUrl(result.blob)
  const imageClass = 'pointer-events-none absolute inset-0 size-full select-none object-contain'
  const labelClass = 'pointer-events-none absolute top-3 rounded-md bg-slate-950/65 px-2 py-1 text-xs text-white backdrop-blur-md'
  return (
    <div className="image-compare relative min-h-60 flex-1 overflow-hidden focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary">
      <img alt="原图" src={before} className={imageClass} style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }} />
      <img alt="处理后" src={after} className={imageClass} style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }} />
      <span className={labelClass + ' left-3'}>原图</span>
      <span className={labelClass + ' right-3'}>处理后</span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_5px_#0006]" style={{ left: split + '%' }}>
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-slate-800 shadow-lg ring-1 ring-black/10">
          <ChevronsLeftRight className="size-5" />
        </span>
      </div>
      <input aria-label="画质对比" aria-valuetext={'原图占 ' + split + '%'} type="range" min={0} max={100}
        value={split} onChange={event => setSplit(Number(event.currentTarget.value))}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  )
}

type Props = { job: ImageJob; state?: ImageState; onRetry: () => void }

export default function Comparison({ job, state, onRetry }: Props) {
  const result = state?.status === 'ready' ? state.result : undefined
  return (
    <section aria-label="画质对比预览" className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
      <div className="flex h-14 items-center justify-between gap-2 border-b px-4">
        <h2 className="text-sm font-semibold">画质对比</h2>
        <span className="text-xs text-muted-foreground">左右拖动滑块查看差异</span>
      </div>
      {result ? (
        <SplitView file={job.file} result={result} />
      ) : (
        <div className="flex min-h-60 flex-1 flex-col items-center justify-center gap-3 bg-muted/50 p-5 text-center text-sm text-muted-foreground">
          {state?.status === 'failed' ? (
            <>
              <TriangleAlert className="size-7 text-amber-500" />
              <span>{state.reason}</span>
              <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw />重试</Button>
            </>
          ) : (
            <>
              <LoaderCircle className="size-6 animate-spin text-primary" />
              <span>{state ? '正在处理图片…' : '等待处理…'}</span>
            </>
          )}
        </div>
      )}
      <div className="flex min-h-14 items-center gap-2 border-t px-4 text-xs text-muted-foreground">
        <FileImage className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate" title={job.outputName}>{job.outputName}</span>
        {result && (
          <span className="shrink-0 tabular-nums">
            {result.originalKept && <span className="mr-2 text-primary">保留原图</span>}
            {result.width} × {result.height}
          </span>
        )}
      </div>
    </section>
  )
}
