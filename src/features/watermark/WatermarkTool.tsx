import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, Check, ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, RefreshCw, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t, useI18n } from '@/lib/i18n'
import { isPdf, openSource, type Page, type Source } from '@/features/redact/source'
import { exportRaster, type Output } from '@/features/redact/raster'
import { watermark, type Watermark } from './paint'

const templateText = () => [
  t('仅供办理入职手续使用','For onboarding only'),
  t('仅供房屋租赁使用','For rental application only'),
  t('仅供办理业务使用','For application use only'),
]
const defaults = (): Watermark => ({
  text: templateText()[0], expires:'', expiryLabel:'', color:'#2455c7', angle:-30, size:4, opacity:32, spacing:20,
})
const field = 'w-full rounded-lg border bg-background px-3 py-2 text-sm font-normal'
type Props = { files: File[]; onAdd: () => void; onReset: () => void; onEdited:(value:boolean)=>void }

export default function WatermarkTool({ files:[file], onAdd, onReset, onEdited }: Props) {
  useI18n()
  const [source,setSource]=useState<Source>()
  const [failed,fail]=useState<'password'|'file'|'page'>()
  const [page,setPage]=useState<Page>()
  const [index,setIndex]=useState(0)
  const [format,setFormat]=useState<Output>(isPdf(file)?'pdf':'png')
  const [settings,update]=useState(defaults)
  const [progress,setProgress]=useState<number>()
  const job = useRef<AbortController | null>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const busy = progress!==undefined
  const count = source?.count??1
  const valid = Boolean(settings.text.trim())
  const patch=(values:Partial<Watermark>)=>{
    onEdited(true)
    update(old=>({...old,...values}))
  }

  useEffect(()=>{
    const lifetime = new AbortController()
    openSource(file,lifetime.signal).then(value=>{
      if(!lifetime.signal.aborted) setSource(value)
    }).catch(error=>{
      if(!lifetime.signal.aborted) fail(error?.name==='PasswordException'?'password':'file')
    })
    return ()=>{job.current?.abort();lifetime.abort()}
  },[file])

  useEffect(()=>{
    if(!source)return
    let current=true
    source.render(index).then(p=>{if(current)setPage(p)}).catch(()=>{if(current)fail('page')})
    return ()=>{current=false}
  },[source,index])

  useLayoutEffect(()=>{
    const canvas=preview.current
    if(!canvas||!page)return
    if(canvas.width!==page.canvas.width) canvas.width=page.canvas.width
    if(canvas.height!==page.canvas.height) canvas.height=page.canvas.height
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(page.canvas,0,0)
    watermark(ctx,settings)
  },[page,settings])

  function navigate(next:number){
    setPage(undefined)
    fail(undefined)
    setIndex(next)
  }

  async function save(){
    if(!source||busy||!valid||!page)return
    const controller = new AbortController()
    job.current=controller
    setProgress(0)
    try{
      const blob=await exportRaster(source,index,format,ctx=>watermark(ctx,settings),step=>{
        if(!controller.signal.aborted)setProgress(step)
      },controller.signal)
      if(controller.signal.aborted)return
      const suffix=format==='png'&&count>1?'-p'+(index+1):''
      downloadBlob(blob,file.name.replace(/\.[^.]+$/,'')+t('-水印','-watermarked')+suffix+'.'+format)
      toast.success(t('已导出水印文件 · ','Watermarked file exported · ')+formatBytes(blob.size))
      await recordTask({tool:'watermark',names:[file.name],inputBytes:file.size,outputBytes:blob.size})
    } catch {
      if(!controller.signal.aborted)toast.error(t('导出失败，请检查文件或减少页数后重试。','Export failed. Check the file or try fewer pages.'))
    } finally {
      if(job.current===controller){job.current=null;setProgress(undefined)}
    }
  }

  const controls = [
    ['opacity',t('不透明度','Opacity'),10,95,1,'%'],
    ['angle',t('倾斜角度','Angle'),-90,90,5,'°'],
    ['size',t('字号','Text size'),2,9,.5,'%'],
    ['spacing',t('行距','Row spacing'),12,40,1,'%'],
  ] as const

  return <section className="space-y-4">
    <header className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm">
      <FileText className="size-5 text-primary"/>
      <span className="flex-1 truncate font-medium" title={file.name}>{file.name}</span>
      <span className="mr-1 hidden text-xs text-muted-foreground sm:inline">{formatBytes(file.size)}</span>
      <Button size="sm" variant="outline" onClick={onAdd} disabled={busy}><RefreshCw/>{t('更换文件','Replace file')}</Button>
      <Button size="icon-sm" variant="ghost" aria-label={t('关闭文件','Close file')} onClick={onReset} disabled={busy}><X/></Button>
    </header>
    {failed&&failed!=='page'?<div role="alert" className="flex items-center justify-center gap-2 rounded-xl border bg-card p-8 text-sm">
      <AlertCircle className="size-5 text-destructive"/>
      {failed==='password'?t('请先解锁受密码保护的 PDF。','Unlock the password-protected PDF first.'):t('无法读取文件，请检查格式或更换文件。','Could not read this file. Check the format or replace it.')}
    </div>:
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-muted">
        <div className="flex h-12 items-center justify-between gap-1 border-b bg-card px-4 text-sm">
          <strong className="font-medium">{t('实时预览','Live preview')}</strong>
          <div className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
            <Button variant="ghost" size="icon-sm" aria-label={t('上一页','Previous page')} disabled={busy||!index} onClick={()=>navigate(index-1)}><ChevronLeft/></Button>
            <span>{index+1} / {count}</span>
            <Button variant="ghost" size="icon-sm" aria-label={t('下一页','Next page')} disabled={busy||index>=count-1} onClick={()=>navigate(index+1)}><ChevronRight/></Button>
          </div>
        </div>
        <div className="grid min-h-48 flex-1 place-items-center p-4 md:p-6">
          {page ? <canvas ref={preview} className="max-h-[min(68vh,750px)] max-w-full shadow-md" aria-label={t('水印预览','Watermark preview')}/> :
          failed==='page'?<p role="alert">{t('无法预览此页，请检查原文件。','This page could not be rendered.')}</p>:<LoaderCircle className="animate-spin text-primary"/>}
        </div>
      </div>
      <aside className="min-w-0 space-y-4 rounded-xl border bg-card p-4 text-sm shadow-xs">
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <div className="flex items-center justify-between"><label htmlFor="wm-text" className="font-semibold">{t('水印文字','Watermark text')}</label>
            <Button variant="ghost" className="text-muted-foreground" size="xs" onClick={()=>{onEdited(false);update(defaults())}}><RotateCcw/>{t('重置','Reset')}</Button>
          </div>
          <input id="wm-text" className={field} maxLength={54} value={settings.text} aria-invalid={!valid} onChange={e=>patch({text:e.target.value})}/>
          {!valid&&<p className="text-xs text-destructive">{t('请输入用途或选择下方模板。','Enter a purpose or pick a template.')}</p>}
          <div className="flex flex-wrap gap-1.5">
            {[t('入职','Onboarding'),t('租房','Rental'),t('办理业务','Application')].map((label,i)=>
              <Button key={i} size="xs" variant="secondary" aria-pressed={settings.text===templateText()[i]} className="aria-pressed:bg-accent aria-pressed:text-primary" onClick={()=>patch({text:templateText()[i]})}>{label}</Button>)}
          </div>
          <label className="block text-xs text-muted-foreground">{t('有效期至（选填）','Valid until (optional)')}
            <input type="date" className={field+' mt-1.5 min-w-0 text-foreground'} value={settings.expires}
              onChange={e=>patch({expires:e.target.value,expiryLabel:t('有效期至','Valid until')})}/>
          </label>
          <div className="flex items-center justify-between border-t pt-3">
            <span className="text-xs">{t('文字颜色','Text color')}</span>
            <div className="flex gap-2">
              {['#2455c7','#343945','#ca243c','#ffffff'].map((color,i)=><button key={color} aria-pressed={settings.color===color}
                aria-label={t(['蓝色','深灰色','红色','白色'][i],['Blue','Charcoal','Red','White'][i])} onClick={()=>patch({color})}
                className="grid size-6 place-items-center rounded-full border border-slate-300" style={{background:color,color:i===3?'black':'white'}}>
                {settings.color===color&&<Check size={15}/>}</button>)}
            </div>
          </div>
          {controls.map(([key,label,min,max,step,unit])=><label key={key} className="block text-xs">
            <span className="flex justify-between"><span>{label}</span><span className="tabular-nums text-muted-foreground">{settings[key]}{unit}</span></span>
            <input className="mt-1 block h-4 w-full accent-primary" type="range" aria-label={label} min={min} max={max} step={step} value={settings[key]} onChange={e=>patch({[key]:Number(e.target.value)})}/>
          </label>)}
          <select aria-label={t('导出格式','Export format')} className={field} value={format} onChange={e=>setFormat(e.target.value as Output)}>
            <option value="pdf">{t('PDF · 全部页面','PDF · All pages')}</option>
            <option value="png">{t('PNG · 当前页','PNG · Current page')}</option>
          </select>
        </fieldset>
        <Button className="w-full" disabled={!page||busy||!valid} onClick={()=>void save()}>
          {busy?<><LoaderCircle className="animate-spin"/>{t('正在导出','Exporting')} {format==='pdf'&&progress+' / '+count}</>:<><Download/>{t('导出水印 ','Export watermarked ')+format.toUpperCase()}</>}
        </Button>
        {busy&&<Button className="w-full" variant="outline" onClick={()=>job.current?.abort()}>{t('取消导出','Cancel export')}</Button>}
        <p className="text-xs leading-5 text-muted-foreground">{t('导出会将页面转成图片，原文字层和链接将丢失。请保留原件并检查水印清晰度。','Export flattens pages into images. Text and links are lost. Keep your original and check the watermark.')}</p>
      </aside>
    </div>}
  </section>
}
