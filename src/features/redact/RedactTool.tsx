import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  AlertCircle, ChevronDown, CreditCard, Download, FileImage, FileText, IdCard,
  LoaderCircle, Mail, Phone, RefreshCw, Scan, ScanText, ShieldCheck, Wallet, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t as translate, useI18n } from '@/lib/i18n'
import { categoryLabels, mergeMasks, type Category, type Mask } from './detection'
import { exportRedacted, paint, type Output, type Style } from './masks'
import { Preview } from './Preview'
import { isPdf, openSource, scanSource, type ScanStage, type Source } from './source'

type Props = { files: File[]; onAdd: () => void; onReset: () => void; onEdited:(value:boolean)=>void }
type Step = { type: 'add' | 'remove'; page: number; mask: Mask }
type Change = Step | { type: 'scan'; page: number; masks: Mask[] } | { type: 'restart' } | { type: 'undo' }
type Model = { pages: Mask[][]; steps: Step[] }
const icons = { phone: Phone, identity: IdCard, email: Mail, card: CreditCard, money: Wallet, manual: Scan }
const empty: Mask[] = []

function scanLabel(stage: ScanStage) {
  switch (stage.kind) {
    case 'prepare': return translate('准备识别', 'Preparing scan')
    case 'load': return translate('正在加载中英文识别引擎', 'Loading Chinese and English OCR')
    case 'text': return translate('提取文本 ', 'Reading text ') + stage.page + ' / ' + stage.total
    case 'ocr': return translate('本地 OCR · 第 ' + stage.page + ' 页', 'Local OCR · Page ' + stage.page)
  }
}

function edit(state: Model, action: Change): Model {
  if (action.type === 'restart') {
    return { pages: state.pages.map((page) => page.filter((m) => m.kind === 'manual')), steps: [] }
  }
  const pages = state.pages.slice()
  if (action.type === 'scan') {
    pages[action.page] = mergeMasks(pages[action.page] ?? [], action.masks)
    return { ...state, pages }
  }
  const step = action.type === 'undo' ? state.steps.at(-1) : action
  if (!step) return state
  const { page, mask } = step
  const remove = action.type === 'undo' ? step.type === 'add' : step.type === 'remove'
  const items = pages[page] ?? []
  pages[page] = remove ? items.filter((other) => other !== mask) : [...items, mask]
  const steps = action.type === 'undo' ? state.steps.slice(0, -1) : [...state.steps.slice(-99), step]
  return { pages, steps }
}

function Thumbnail({ style }: { style: Style }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    paint(ref.current!.getContext('2d')!, [{x: 0, y: 0, w: 88, h: 30, kind: 'manual'}], style)
  }, [style])
  return <canvas ref={ref} aria-hidden width={88} height={30} className="mx-auto mb-1.5 w-11 rounded-sm" />
}

export default function RedactTool({ files, onAdd, onReset, onEdited }: Props) {
  const { t } = useI18n()
  const labels = categoryLabels(t)
  const kinds = Object.keys(labels) as Category[]
  const styles = { black: t('纯黑遮罩', 'Black'), mosaic: t('马赛克', 'Mosaic'), blur: t('高斯模糊', 'Blur') }
  const file = files[0]
  const pdf = isPdf(file)
  const FileIcon = pdf ? FileText : FileImage
  const [source, setSource] = useState<Source>()
  const [failure, setFailure] = useState<'protected' | 'unreadable'>()
  const [index, setIndex] = useState(0)
  const [style, setStyle] = useState<Style>('black')
  const [output, setOutput] = useState<Output>(pdf ? 'pdf' : 'png')
  const [model, dispatch] = useReducer(edit, { pages: [], steps: [] })
  const [excluded, setExcluded] = useState<Category[]>([])
  const [restart, setRestart] = useState(0)
  const [progress, setProgress] = useState<{ stage: ScanStage; value: number } | null>({ stage: { kind: 'prepare' }, value: 0 })
  const [saving, setSaving] = useState<number>()
  const [warning, setWarning] = useState<'incomplete' | 'stopped'>()
  const scan = useRef<AbortController | null>(null)
  const save = useRef<AbortController | null>(null)

  useEffect(() => {
    const lifetime = new AbortController()
    openSource(file, lifetime.signal).then((doc) => {
      if (!lifetime.signal.aborted) setSource(doc)
    }).catch((error) => {
      if (!lifetime.signal.aborted) setFailure(error?.name === 'PasswordException' ? 'protected' : 'unreadable')
    })
    return () => {
      save.current?.abort()
      lifetime.abort()
    }
  }, [file])

  useEffect(() => {
    if (!source) return
    const controller = new AbortController()
    scan.current = controller
    setWarning(undefined)
    dispatch({ type: 'restart' })
    scanSource(source, controller.signal, (page, masks) => {
      if (!controller.signal.aborted) dispatch({ type: 'scan', page, masks })
    }, (stage, value) => {
      if (!controller.signal.aborted) setProgress({ stage, value })
    }, restart > 0).catch(() => {
      if (!controller.signal.aborted) setWarning('incomplete')
    }).finally(() => {
      if (!controller.signal.aborted) setProgress(null)
    })
    return () => controller.abort()
  }, [source, restart])

  const busy = saving !== undefined
  const modified = busy || model.steps.length > 0 || excluded.length > 0 || style !== 'black'
    || model.pages.some(items=>items?.some(mask=>mask.kind==='manual'))
  useEffect(()=>onEdited(modified),[onEdited,modified])
  const scanning = progress !== null
  const pages = useMemo(() => excluded.length
    ? model.pages.map((page) => page.filter((mask) => !excluded.includes(mask.kind)))
    : model.pages, [model.pages, excluded])
  const active = pages[index] ?? empty
  const total = pages.reduce((sum, page) => sum + page.length, 0)
  const counts = new Map<Category, number>()
  model.pages.forEach((page) => page.forEach(({kind}) => counts.set(kind, (counts.get(kind) ?? 0) + 1)))

  async function download() {
    if (!source || busy || scanning) return
    const controller = new AbortController()
    save.current = controller
    setSaving(0)
    try {
      const blob = await exportRedacted(source, index, pages, style, output, setSaving, controller.signal)
      if (controller.signal.aborted) return
      const base = file.name.replace(/\.[^.]+$/, '')
      const suffix = output === 'png' && source.count > 1 ? '-p' + (index + 1) : ''
      downloadBlob(blob, base + translate('-已脱敏', '-redacted') + suffix + '.' + output)
      toast.success(translate('已导出脱敏文件 · ', 'Redacted file exported · ') + formatBytes(blob.size))
      await recordTask({ tool: 'redact', names: [file.name], inputBytes: file.size, outputBytes: blob.size })
    } catch {
      if (!controller.signal.aborted) toast.error(translate('导出失败，请检查文件或减少页数后重试', 'Export failed. Check the file or try fewer pages.'))
    } finally {
      if (!controller.signal.aborted) setSaving(undefined)
    }
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3">
        <FileIcon className="ml-1 size-5 shrink-0 text-primary"/>
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={file.name}>{file.name}</span>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{formatBytes(file.size)}</span>
        <Button size="sm" variant="outline" onClick={onAdd} disabled={busy}><RefreshCw/>{t('更换文件', 'Replace file')}</Button>
        <Button size="icon-sm" variant="ghost" aria-label={t('关闭文件', 'Close file')} title={t('关闭文件', 'Close file')} onClick={onReset} disabled={busy}><X/></Button>
      </header>
      {failure ? (
        <div role="alert" className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm">
          <AlertCircle className="size-5 text-destructive"/>
          {failure === 'protected'
            ? t('该 PDF 受密码保护，请先解密后再打开。', 'This PDF is password protected. Unlock it before opening it here.')
            : t('文件无法打开，请检查文件格式或更换文件。', 'Could not open the file. Check its format or try another file.')}
        </div>
      ) : !source ? <LoaderCircle aria-label={t('打开文件', 'Opening file')} className="mx-auto mt-12 size-7 animate-spin text-primary"/> : (
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_278px]">
          <Preview source={source} index={index} navigate={setIndex} style={style} masks={active} locked={busy}
            add={(mask) => {
              setExcluded((prev) => prev.filter((kind) => kind !== 'manual'))
              dispatch({ type: 'add', page: index, mask })
            }}
            remove={(mask) => dispatch({ type: 'remove', page: index, mask })}
            canUndo={model.steps.length > 0}
            undo={() => {
              setIndex(model.steps.at(-1)?.page ?? index)
              dispatch({ type: 'undo' })
            }}
          />
          <aside className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">{t('敏感信息', 'Sensitive data')}</h2>
              <span className="shrink-0 rounded-full bg-accent px-2 py-1 text-xs font-medium text-primary">{t('已标记 ' + total + ' 处', total + ' marked')}</span>
            </div>
            {scanning ? (
              <div className="space-y-2" role="status">
                <div className="flex items-center justify-between text-xs font-medium text-primary">
                  <span className="inline-flex items-center gap-2"><LoaderCircle className="size-4 animate-spin"/>{scanLabel(progress.stage)}</span>
                  <Button size="xs" variant="ghost" onClick={() => {
                    scan.current?.abort()
                    setProgress(null)
                    setWarning('stopped')
                  }}>{t('停止', 'Stop')}</Button>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width]" style={{width: progress.value + '%'}}/>
                </div>
              </div>
            ) : (
              <Button className="w-full" variant="outline" disabled={busy} onClick={() => setRestart((v) => v + 1)}
                title={t('重置自动识别结果并逐页运行中英文 OCR，保留手动框选', 'Clear automatic results and run Chinese and English OCR on every page. Manual masks are kept.')}>
                <ScanText/>{t('重新扫描', 'Scan again')}
              </Button>
            )}
            {warning && <p role="alert" className="text-xs leading-5 text-amber-700 dark:text-amber-400">
              {warning === 'stopped'
                ? t('已停止扫描，请手动检查剩余内容。', 'Scan stopped. Review the remaining content manually.')
                : t('自动扫描未完成，请重试或手动框选。', 'The scan did not finish. Try again or draw masks manually.')}
            </p>}
            <fieldset disabled={busy} className="space-y-0.5">
              <legend className="sr-only">{t('选择需要保留的遮罩', 'Choose which masks to keep')}</legend>
              {kinds.map((kind) => {
                const Icon = icons[kind]
                return (
                  <label key={kind} className="flex cursor-pointer items-center gap-2 rounded-md py-1.5 text-sm">
                    <input type="checkbox" className="size-3.5 accent-primary"
                      checked={!excluded.includes(kind)}
                      onChange={({ target }) => setExcluded(target.checked
                        ? excluded.filter((item) => item !== kind)
                        : [...excluded, kind])}/>
                    <Icon className="ml-0.5 size-4 text-muted-foreground"/>{labels[kind]}
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{counts.get(kind) ?? 0}</span>
                  </label>
                )
              })}
            </fieldset>
            <div className="border-t border-border pt-4">
              <h2 className="mb-3 text-sm font-semibold">{t('打码样式', 'Redaction style')}</h2>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(styles) as Style[]).map((key) => (
                  <button className={'rounded-lg border px-1 py-2 text-xs transition ' + (style === key
                    ? 'border-primary bg-accent font-medium text-primary' : 'border-border hover:bg-muted')}
                    key={key} disabled={busy} aria-pressed={style === key} onClick={() => setStyle(key)}
                    title={key === 'blur' ? t('高斯模糊', 'Gaussian blur') : styles[key]}>
                    <Thumbnail style={key}/>{styles[key]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-auto space-y-3 border-t border-border pt-4">
              <label className="flex items-center justify-between gap-2 text-sm font-semibold">
                {t('导出格式', 'Format')}
                <span className="relative">
                  <select className="appearance-none rounded-lg border border-border bg-card py-2 pr-7 pl-2 text-xs font-normal"
                    value={output} disabled={busy} onChange={(event) => setOutput(event.target.value as Output)}>
                    <option value="pdf">{t('PDF · 全部页面', 'PDF · All pages')}</option>
                    <option value="png">{t('PNG · 当前页', 'PNG · Current page')}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-2.5 right-2 size-3.5"/>
                </span>
              </label>
              <Button className="w-full" onClick={download} disabled={scanning || busy || !(output === 'pdf' ? total : active.length)}>
                {busy ? <><LoaderCircle className="animate-spin"/>{t('正在导出', 'Exporting')} {saving} / {output === 'pdf' ? source.count : 1}</>
                  : <><Download/>{t('导出脱敏', 'Export redacted')} {output.toUpperCase()}</>}
              </Button>
              {!scanning && !busy && !(output === 'pdf' ? total : active.length) && (
                <p className="text-xs text-muted-foreground">{t('当前未标记内容，请先在预览中框选。', 'No masks selected. Draw a mask on the preview first.')}</p>
              )}
              <p className="flex gap-1.5 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"/>
                {t('所有样式均先覆盖原像素，导出不含文字层。自动识别可能漏检，请逐页核对。',
                  'Every style replaces the original pixels. Exports contain no text layer. Check each page for anything the scan missed.')}
              </p>
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}
