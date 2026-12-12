import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { FilePlus2, LoaderCircle, PlayCircle } from 'lucide-react'
import { toast, Toaster } from 'sonner'
import { AppShell, type Tab, type Theme } from '@/components/AppShell'
import { DropZone, toolbox } from '@/components/DropZone'
import { Button } from '@/components/ui/button'
import { ClearHistory, History } from '@/features/history/History'
import { t, useI18n } from '@/lib/i18n'
import { formatBytes } from '@/lib/files'
import { getPreference, setPreference, titles, useHistory, type Tool } from '@/lib/history'

const tools = {
  pdf: lazy(()=>import('@/features/pdf/PdfTool')),
  redact: lazy(()=>import('@/features/redact/RedactTool')),
  images: lazy(()=>import('@/features/images/ImageTool')),
}
const keys = Object.keys(tools) as Tool[]
const tabFromHash = (): Tab => {
  const key = location.hash.slice(1)
  return keys.includes(key as Tool) || key==='history' ? key as Tab : 'pdf'
}

class ToolBoundary extends Component<{children:ReactNode;reset:()=>void}> {
  state = { failed:false }
  static getDerivedStateFromError(){return {failed:true}}
  render() {
    if(!this.state.failed) return this.props.children
    return <section className="rounded-xl border bg-card p-8 text-center">
      <p className="mb-4">{t('无法打开工具，请检查本地应用资源或尝试使用其他文件。','Could not open this tool. Check the local app files or try a different document.')}</p>
      <Button onClick={this.props.reset}>{t('返回文件选择','Back to file selection')}</Button>
    </section>
  }
}

export default function App() {
  const { locale } = useI18n()
  const [tab,setTab] = useState(tabFromHash)
  const [files, setFiles] = useState<Record<Tool, File[]>>({pdf:[],redact:[],images:[]})
  const [redactVersion,replace] = useState(0)
  const [dragging,drag] = useState(false)
  const [example,load] = useState(false)
  const revision = useRef({pdf:0,redact:0,images:0})
  const [theme, changeTheme] = useState<Theme>(()=>getPreference('theme','light') as Theme)
  const [prefersDark,prefer] = useState(()=>matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme === 'dark' || (theme==='system' && prefersDark)
  const input = useRef<HTMLInputElement>(null)
  const {entries,count,saved,available} = useHistory()
  const isHistory = tab==='history'
  const busy = !isHistory && files[tab].length > 0
  const choose = ()=>input.current?.click()
  function go(key:Tab) {
    if(key === tab) return
    location.hash = key
  }
  useEffect(()=>{
    document.documentElement.classList.toggle('dark',dark)
    document.documentElement.style.colorScheme = dark ? 'dark':'light'
  },[dark])
  useEffect(()=>{
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = ()=>prefer(media.matches)
    const navigate = ()=>{setTab(tabFromHash());drag(false);window.scrollTo(0,0)}
    window.addEventListener('hashchange',navigate)
    media.addEventListener('change',update)
    return ()=>{
      window.removeEventListener('hashchange',navigate)
      media.removeEventListener('change',update)
    }
  },[])
  useEffect(()=>{
    document.title = titles[tab]+' · LocalDoc'
    function onKey(e:KeyboardEvent) {
      if(!isHistory && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='o' && !document.querySelector('[role=dialog]')) {
        e.preventDefault()
        choose()
      }
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[tab,isHistory,locale])

  function add(key:Tool, incoming: File[]) {
    const allowed = toolbox[key].accept.split(',')
    const accepted = incoming.filter(f=>f.size>0 && (allowed.includes(f.type.toLowerCase()) || allowed.includes('.'+f.name.split('.').pop()?.toLowerCase())))
    if (!accepted.length) return toast.error(t('文件为空或格式不支持，请重新选择','Choose a nonempty file in a supported format.'))
    if (key==='redact' && accepted.length>1) return toast.error(t('智能打码每次处理一个文件，请单独添加','Choose one file at a time for redaction.'))
    if(accepted.length<incoming.length) toast.warning(t('已跳过空文件或格式不支持的文件','Skipped empty or unsupported files.'))
    revision.current[key]++
    if(key==='redact') replace(v=>v+1)
    setFiles(current=>({...current,[key]:key==='redact'?accepted:[...current[key],...accepted]}))
  }
  function clear(key:Tool) {
    revision.current[key]++
    setFiles(current=>({...current,[key]:[]}))
    window.scrollTo(0,0)
  }
  async function tryExample(key:Tool) {
    const start = revision.current[key]
    load(true)
    try {
      const {makeExample} = await import('@/lib/examples')
      const sample = await makeExample(key)
      if (revision.current[key] === start) add(key, sample)
    } catch { toast.error(t('示例文件生成失败，请重新尝试','Could not generate the sample. Please try again.')) }
    finally {load(false)}
  }
  return <div className="min-h-dvh"
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drag(!isHistory)}}}
    onDragLeave={e=>{if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget as Node)) drag(false)}}
    onDrop={e=>{
      if(!e.dataTransfer.types.includes('Files')) return
      e.preventDefault();drag(false)
      if(!isHistory) add(tab,Array.from(e.dataTransfer.files))
      else toast.info(t('请先选择要使用的工具','Select a tool first.'))
    }}>
    <AppShell {...{tab,go,count,saved,dark,theme}} setTheme={v=>{changeTheme(v);setPreference('theme',v)}}>
      <div className="page-title">
        <div>
          <h1>{titles[tab]}</h1>
          <p>{isHistory ? (count ? t('已为您本地安全处理 '+count+' 个文件，节省 '+formatBytes(saved)+' 空间。', count+(count===1?' file':' files')+' processed locally · '+formatBytes(saved)+' saved.') : t('仅保留此浏览器的处理记录，不保存原始文件。','History stays in this browser. Original files are never stored here.')) : toolbox[tab].description}</p>
        </div>
        {isHistory ? !!entries.length && <ClearHistory/> : !busy &&
          <Button variant="outline" className="try-button" disabled={example} onClick={()=>void tryExample(tab)}>
            {example?<LoaderCircle className="animate-spin"/>:<PlayCircle className="size-[17px]"/>}{t('试用示例','Try sample')}
          </Button>}
      </div>
      {!isHistory && <input type="file" className="hidden" ref={input} aria-label={t('添加本地文件','Add local files')} multiple={tab!=='redact'} accept={toolbox[tab].accept}
        onChange={e=>{const selected=Array.from(e.target.files??[]);e.target.value='';if(selected.length)add(tab,selected)}}/>}
      {isHistory ? <History {...{go,entries,available}}/> : !busy && <DropZone tool={tab} {...{choose,go,dragging}}/>}
      {keys.map(key=>{
        if(!files[key].length) return null
        const View = tools[key]
        const reset = ()=>clear(key)
        return <div key={key==='redact'?key+redactVersion:key} hidden={key!==tab}>
          <ToolBoundary reset={reset}>
            <Suspense fallback={<p className="flex items-center justify-center gap-2 py-28 text-muted-foreground"><LoaderCircle className="animate-spin"/>{t('正在打开工具…','Opening tool…')}</p>}>
              <View files={files[key]} onAdd={choose} onReset={reset}/>
            </Suspense>
          </ToolBoundary>
        </div>
      })}
      {dragging&&busy&&<div className="pointer-events-none fixed inset-4 z-40 flex items-center justify-center gap-3 rounded-xl border-2 border-dashed border-primary bg-card/90 text-xl font-semibold text-primary"><FilePlus2/>{tab==='redact'?t('松开以更换文件','Drop to replace file'):t('松开以添加文件','Drop to add files')}</div>}
    </AppShell>
    <Toaster key={locale} position="bottom-center" theme={dark?'dark':'light'} richColors closeButton containerAriaLabel={t('通知','Notifications')} toastOptions={{closeButtonAriaLabel:t('关闭通知','Dismiss notification')}}/>
  </div>
}
