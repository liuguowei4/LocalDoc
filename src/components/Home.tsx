import { useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, ChevronRight, Clock3, CornerDownLeft, FolderOpen, Search, Sparkles } from 'lucide-react'
import { formatBytes } from '@/lib/files'
import { t } from '@/lib/i18n'
import type { Entry, Tool } from '@/lib/history'
import { MiniArt, UploadArt } from './Artwork'
import { matchingTools, modeTitle, sectionFor, sectionIcon, sectionModes, sections, sectionShort, sectionTitle, toolbox, type Section } from './tools'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { Button } from './ui/button'

export function Home({go,choose,dragging,search,entries,count,saved,active}:{
  go:(key:Section)=>void; choose:()=>void; dragging:boolean; search:()=>void
  entries:Entry[]; count:number; saved:number; active:Tool[]
}) {
  const recent = Array.from(new Set([...active.map(sectionFor),...entries.map(e=>sectionFor(e.tool))])).slice(0,4)
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
  return <div className="home">
    <div className="page-title">
      <div>
        <h1>{t('本地工作台','Document toolkit')}</h1>
        <p>{count ? t('已在本机处理 '+count+' 个文件，节省 '+formatBytes(saved)+' 空间。',count+(count===1?' file':' files')+' processed on this device · '+formatBytes(saved)+' saved.') :
          t('整理 PDF、处理图片和保护文档隐私，全部在本机完成。','Organize PDFs, convert images and protect sensitive information on this device.')}</p>
      </div>
      <button className="home-search" onClick={search}><Search size={17}/>{t('搜索工具','Find a tool')}<kbd>{shortcut}</kbd></button>
    </div>
    <div className={'home-drop drop-zone '+(dragging?'is-dragging':'')} onClick={choose}>
      <div>
        <h2>{dragging?t('松开即可选择工具','Drop to choose a tool'):t('把文件拖到这里','Drop your files here')}</h2>
        <p>{t('添加 PDF、JPG、PNG 或 WebP，自动推荐适用工具。','Add PDFs, JPGs, PNGs or WebPs to see compatible tools.')}</p>
        <Button className="pick-files"><FolderOpen size={18}/>{t('选择文件','Choose files')}</Button>
      </div>
      <UploadArt tool="pdf"/>
    </div>
    {recent.length>0&&<section className="recent-tools">
      <h2><Clock3 size={16}/>{t('最近使用','Recent tools')}</h2>
      {recent.map(key=><button key={key} onClick={()=>go(key)}>{sectionTitle(key)}<ChevronRight size={14}/></button>)}
    </section>}
    <h2 className="home-heading">{t('全部工具','All tools')}</h2>
    <div className="home-grid">
      {(['compare',...sections.filter(key=>key!=='compare')] as const).map(key=><button key={key} className={'tool-card group'+(key==='compare'?' compare-card':'')} onClick={()=>go(key)}>
        <MiniArt tool={key}/>
        <ArrowUpRight className="tool-link" size={17}/>
        <h3>{sectionTitle(key)}</h3>
        <p>{sectionShort(key)}</p>
      </button>)}
    </div>
  </div>
}

export function ToolPicker({files,active,recency,onClose,onChoose}:{
  files: File[]; active:Tool[]; recency:Tool[]; onClose:()=>void; onChoose:(key:Tool)=>void
}) {
  const [query,setQuery]=useState('')
  const [cursor,move]=useState(0)
  const matches=matchingTools(query,files,recency)
  const recommend=files.length>0
  function keyboard(event:KeyboardEvent<HTMLInputElement>){
    if(!matches.length||event.nativeEvent.isComposing) return
    if(event.key==='Enter') {
      event.preventDefault()
      onChoose(matches[cursor])
    } else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault()
      const next=(cursor+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length
      move(next)
      document.getElementById('pick-'+matches[next])?.scrollIntoView({block:'nearest'})
    }
  }
  return <Dialog open onOpenChange={value=>{if(!value)onClose()}}>
    <DialogContent className="w-[min(94vw,550px)] space-y-3 p-4 sm:p-5">
      <DialogTitle className="flex items-center gap-2 pr-8 text-lg font-semibold">
        {recommend?<><Sparkles className="size-5 text-primary"/>{t('选择适用工具','Choose a compatible tool')}</>:t('搜索工具','Find a tool')}
      </DialogTitle>
      <DialogDescription className="truncate text-sm text-muted-foreground">
        {recommend ? (files.length===1?files[0].name:t('已选择 '+files.length+' 个文件',files.length+' files selected'))+' · '+formatBytes(files.reduce((n,f)=>n+f.size,0))
          :t('按 ↑ ↓ 选择，回车打开工具。','Use ↑ and ↓ to select, then press Enter to open.')}
      </DialogDescription>
      {!recommend&&<div className="flex items-center gap-3 rounded-xl border bg-background px-3 focus-within:border-primary">
        <Search size={18} className="text-muted-foreground"/>
        <input type="search" autoComplete="off" aria-label={t('搜索工具','Find a tool')} placeholder={t('输入名称或关键词，例如 水印','Search by tool or keyword, e.g. watermark')}
          role="combobox" aria-controls="tool-options" aria-expanded="true" aria-activedescendant={matches[cursor]?'pick-'+matches[cursor]:undefined}
          className="h-11 w-full min-w-0 outline-none!" value={query} onChange={e=>{setQuery(e.target.value);move(0)}} onKeyDown={keyboard}/>
      </div>}
      <div className="max-h-[53dvh] space-y-1 overflow-auto" role={recommend?'group':'listbox'} aria-label={t('工具列表','Tools')} id="tool-options">
        {matches.map((key,i)=>{
          const section=sectionFor(key)
          const Icon=sectionIcon(section)
          const detail=sectionModes[section].length>1&&(recommend||query.trim())
            ? modeTitle(key)+' · '+toolbox[key].short : sectionShort(section)
          const used=recommend&&active.includes(key)
          return <button key={key} id={'pick-'+key} role={recommend?undefined:'option'} aria-selected={recommend?undefined:cursor===i}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-muted aria-selected:bg-accent focus-visible:outline-offset-[-2px]"
            onClick={()=>onChoose(key)}>
            <Icon className="size-5 text-primary"/>
            <span className="flex-1"><b className="font-semibold">{sectionTitle(section)}</b><span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{detail}</span>
              {used&&<span className="text-xs font-semibold text-amber-700 dark:text-amber-300">{key==='compare' ?
                t('两份文件会替换当前对比','A new pair replaces the current comparison') : toolbox[key].input.multiple ?
                t('将追加到已有文件','Adds to the current files'):t('将替换当前文件及未导出的编辑','Replaces the current file and edits')}</span>}
            </span>
            {recommend?<ChevronRight size={17}/>:cursor===i&&<CornerDownLeft className="text-primary" size={16}/>}
          </button>
        })}
        {!matches.length&&<p className="p-6 text-center text-muted-foreground">{recommend?t('请分开添加 PDF 和图片。','Add PDFs and images separately.'):t('没有匹配的工具，换个关键词试试。','No matches. Try a different keyword.')}</p>}
      </div>
    </DialogContent>
  </Dialog>
}
