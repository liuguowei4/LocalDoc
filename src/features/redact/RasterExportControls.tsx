import { useId, type ReactNode } from 'react'
import { Archive, ChevronDown, Download, FileImage, FileText, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { outputs, type Output } from './raster'
import type { useRasterExport } from './useRasterExport'

type Props = {
  state: ReturnType<typeof useRasterExport>
  disabled: boolean
  children?: ReactNode
}

export function RasterExportControls({ state, disabled, children }: Props) {
  const { t } = useI18n()
  const id = useId()
  const { tool, count, index, format, setFormat, all, extension, busy, progress, save, cancel } = state
  const zip = extension === 'zip'
  const Icon = zip ? Archive : extension === 'pdf' ? FileText : FileImage
  const scope = zip
    ? t(count + ' 张 PNG · ZIP', count + (count === 1 ? ' PNG' : ' PNGs') + ' · ZIP')
    : all ? t('共 ' + count + ' 页', count + (count === 1 ? ' page' : ' pages'))
      : t('仅第 ' + (index + 1) + ' 页', 'Page ' + (index + 1) + ' only')
  const action = tool === 'watermark' ? t('导出水印 ', 'Export watermarked ') : t('导出脱敏 ', 'Export redacted ')
  const status = zip && progress === count ? t('正在打包 ZIP…', 'Creating ZIP…')
    : t('正在导出', 'Exporting') + (all ? ' ' + progress + ' / ' + count : '…')

  return <div className="mt-auto space-y-2.5 border-t border-border pt-3">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <label htmlFor={id} className="text-sm font-semibold">{t('导出格式', 'Export format')}</label>
      <span id={id+'-scope'} aria-live="polite" className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-primary tabular-nums">{scope}</span>
    </div>
    <div className="relative">
      <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/>
      <select id={id} aria-describedby={id+'-scope'} disabled={busy} value={format}
        onChange={event => setFormat(event.target.value as Output)}
        className="h-10 w-full appearance-none rounded-lg border border-border bg-background pr-8 pl-9 text-sm transition hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60">
        {(Object.keys(outputs) as Output[]).map(value =>
          <option key={value} value={value}>
            {outputs[value].extension === 'pdf' ? 'PDF' : 'PNG'} · {outputs[value].all ? t('全部页面', 'All pages') : t('当前页', 'Current page')}
          </option>)}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"/>
    </div>
    {children}
    <Button className="w-full" onClick={save} disabled={busy || disabled} aria-describedby={id+'-scope'}>
      {busy ? <><LoaderCircle className="animate-spin"/><span role="status">{status}</span></>
        : zip ? <><Archive/>{t('打包下载 ZIP', 'Download ZIP')}</>
          : <><Download/>{action + extension.toUpperCase()}</>}
    </Button>
    {busy && <Button className="w-full" variant="outline" onClick={cancel}>{t('取消导出', 'Cancel export')}</Button>}
  </div>
}
