import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, BadgeCheck, ChartNoAxesColumn, CircleHelp, History, LayoutGrid, Languages, Laptop, Menu, Moon, PanelLeft, Settings, ShieldCheck, Sun, X } from 'lucide-react'
import { sections, sectionIcon, sectionTitle, type Section } from './tools'
import { getPreference, setPreference } from '@/lib/history'
import { useI18n } from '@/lib/i18n'
import { version } from '../../package.json'
import { formatBytes } from '@/lib/files'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { Switch } from './ui/switch'
import { GraphicPalette, Scenery } from './Artwork'

export type Tab = Section|'history'|'home'
export type Theme = 'light'|'dark'|'system'
const nav = ['home', ...sections] as const

export function AppShell({children, tab, go, saved, count, dark, theme, setTheme}: {
  children: ReactNode; tab:Tab; go:(tab:Tab)=>void; saved:number;count:number; dark:boolean; theme:Theme;setTheme:(theme:Theme)=>void
}) {
  const [collapsed, collapse] = useState(false)
  const { t, locale, setLocale } = useI18n()
  const themes = [{id:'light',label:t('浅色','Light'),icon:Sun},{id:'dark',label:t('深色','Dark'),icon:Moon},{id:'system',label:t('系统','System'),icon:Laptop}] as const
  const sidebarLabel = collapsed ? t('展开侧栏','Show sidebar') : t('收起侧栏','Hide sidebar')
  const modeLabel = dark ? t('切换浅色模式','Switch to light mode') : t('切换深色模式','Switch to dark mode')
  const [modal,show] = useState<'settings'|'help'|'privacy'|null>(null)
  const [menu, setMenu] = useState(false)
  const [record, setRecord] = useState(()=>getPreference('history','on')!=='off')
  useEffect(() => {
    const update = () => setRecord(getPreference('history','on') !== 'off')
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  function changeTab(key:Tab) {
    go(key)
    setMenu(false)
  }
  const side = <>
    <div className="brand"><img src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href || '/favicon.svg'} width="36" height="36" alt=""/>LocalDoc
      <Button size="icon-sm" variant="ghost" className="ml-auto lg:hidden" onClick={()=>setMenu(false)} aria-label={t('关闭菜单','Close menu')}><X/></Button>
    </div>
    <nav aria-label={t('文档工具','Document tools')}>
      {nav.map(key=>{
        const Icon = key==='home' ? LayoutGrid : sectionIcon(key)
        return <button key={key} onClick={()=>changeTab(key)} aria-current={tab===key?'page':undefined}>
          <Icon/>{sectionTitle(key)}
        </button>
      })}
      <hr/>
      <button onClick={()=>changeTab('history')} aria-current={tab==='history'?'page':undefined}><History/>{t('历史记录','History')}</button>
    </nav>
    <div className="side-foot">
      <button className="stat-card group" onClick={()=>changeTab('history')}>
        <span className="stat-label"><ChartNoAxesColumn size={17} strokeWidth={2.5}/>{t('本地处理统计','Local totals')}<ArrowRight className="ml-auto opacity-0 group-hover:opacity-80" size={15}/></span>
        <div className="stat-numbers">
          <div><strong>{count.toLocaleString(locale)}</strong><span>{t('处理文件','Files')}</span></div>
          <div><strong>{formatBytes(saved).split(' ')[0]}<small> {formatBytes(saved).split(' ')[1]}</small></strong><span>{t('节省空间','Saved')}</span></div>
        </div>
        <Scenery/>
      </button>
      <button className="side-settings" onClick={()=>{setMenu(false);show('settings')}}><Settings/>{t('设置','Settings')}<span>v{version}</span></button>
    </div>
  </>
  return <div className={'app-shell '+(collapsed?'is-collapsed':'')}>
    <GraphicPalette/>
    <aside className="sidebar">{side}</aside>
    <Dialog open={menu} onOpenChange={setMenu}>
      <DialogContent aria-describedby={undefined} className="left-0 top-0 flex h-dvh max-h-dvh w-[min(84vw,280px)] translate-0 flex-col space-y-0 rounded-none p-0 [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">{t('导航菜单','Navigation')}</DialogTitle>{side}
      </DialogContent>
    </Dialog>
    <div className="work-area">
      <header className="topbar">
        <button className="icon-button hidden lg:grid" title={sidebarLabel} aria-label={sidebarLabel} onClick={()=>collapse(!collapsed)}><PanelLeft/></button>
        <button className="icon-button grid lg:hidden" aria-label={t('打开菜单','Open menu')} onClick={()=>setMenu(true)}><Menu/></button>
        <i className="bar-divider hidden lg:block"/>
        <button className="privacy-badge" onClick={()=>show('privacy')}><ShieldCheck size={17} strokeWidth={2.2}/><span>{t('100% 本地离线处理','100% Local & Offline')}<span className="privacy-detail">{t(' · 文件不离开你的设备',' · Files stay on your device')}</span></span></button>
        <div className="grow"/>
        <button className="help language-switch" onClick={()=>setLocale(locale==='zh'?'en':'zh')} title={t('切换到英文','Switch to Chinese')} aria-label={t('Switch to English','切换到中文')}>
          <Languages/><span lang={t('en','zh-CN')}>{t('English','中文')}</span>
        </button>
        <button className="help" aria-label={t('使用帮助','Help')} title={t('使用帮助','Help')} onClick={()=>show('help')}><CircleHelp/><span className="hidden sm:inline">{t('使用帮助','Help')}</span></button>
        <i className="bar-divider hidden sm:block"/>
        <button className="icon-button grid" title={modeLabel} aria-label={modeLabel} onClick={()=>setTheme(dark?'light':'dark')}>{dark?<Sun/>:<Moon/>}</button>
      </header>
      <main>{children}</main>
    </div>
    <Dialog open={!!modal} onOpenChange={open=>{if(!open)show(null)}}>
      <DialogContent aria-describedby={undefined}>
        {modal==='settings'?<>
          <DialogTitle className="text-lg font-semibold">{t('设置','Settings')}</DialogTitle>
          <section className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-medium">{t('界面语言','Language')}</h3>
            <div className="flex gap-2">
              <Button lang="zh-CN" aria-pressed={locale==='zh'} variant={locale==='zh'?'default':'outline'} onClick={()=>setLocale('zh')}>简体中文</Button>
              <Button lang="en" aria-pressed={locale==='en'} variant={locale==='en'?'default':'outline'} onClick={()=>setLocale('en')}>English</Button>
            </div>
          </section>
          <section>
            <h3 className="mb-3 font-medium">{t('外观模式','Appearance')}</h3>
            <div className="grid grid-cols-3 gap-2">{themes.map(({id,label,icon:Icon})=><Button key={id} className="px-1.5 max-[400px]:[&>svg]:hidden" variant={theme===id?'default':'outline'} onClick={()=>setTheme(id)}><Icon/>{label}</Button>)}</div>
          </section>
          <section className="flex items-center justify-between gap-4 border-t pt-5">
            <div><h3 className="font-medium">{t('记录处理历史','Save activity history')}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">{t('关闭后不再添加记录，已有记录可在历史记录页清空。','Turn this off to stop adding entries. Clear existing entries in History.')}</p>
            </div>
            <Switch aria-label={t('记录处理历史','Save activity history')} checked={record} onCheckedChange={v=>{setRecord(v);setPreference('history',v?'on':'off')}}/>
          </section>
          <p className="flex items-center gap-1 border-t pt-4 text-xs text-muted-foreground"><BadgeCheck size={15}/> LocalDoc v{version} · {t('开源本地文档工具箱','Open-source document toolkit')}</p>
        </>:modal==='help'?<>
          <DialogTitle className="text-lg font-semibold">{t('使用帮助','Help')}</DialogTitle>
          <div className="space-y-4 leading-6 text-muted-foreground">
            <p><b className="block text-foreground">{t('添加文件','Add files')}</b>{t('将文件拖到工作台，或按 Ctrl / ⌘ + O 选择。切换工具会保留当前工作，刷新或关闭页面会丢弃未导出的编辑。','Drop files into the workspace or press Ctrl / ⌘ + O. You can switch tools without losing edits. Reloading or closing the page discards unsaved work.')}</p>
            <p><b className="block text-foreground">{t('合并与拆分','Merge and split')}</b>{t('拖动页面调整顺序，按当前序号选择页码。扫描件可尝试压缩，含文字的 PDF 建议保留原始画质。','Drag pages into order. Use their new page numbers for ranges. Try compression on scans, or leave it off to preserve searchable text.')}</p>
            <p><b className="block text-foreground">{t('智能打码','Redaction')}</b>{t('自动检测可能遗漏内容，请逐页复核。敏感资料建议使用纯黑遮罩，原文件不会被覆盖。','Automatic detection may miss details. Review every page and use solid black for sensitive content. Your original stays unchanged.')}</p>
            <p><b className="block text-foreground">{t('搜索与切换','Find tools and switch modes')}</b>{t('按 Ctrl / ⌘ + K 搜索工具。互转和压缩工具会按文件类型自动切换，也可在顶部手动选择。请分批添加图片和 PDF。','Press Ctrl / ⌘ + K to search. The converter and compressor select a mode by file type. Switch manually at the top. Add images and PDFs in separate batches.')}</p>
            <p><b className="block text-foreground">{t('指定大小','Target size')}</b>{t('图片或 PDF 的大小上限按每个输出文件计算。压缩可能降低分辨率，请检查清晰度。','Size limits apply to each output image or PDF. Compression can reduce resolution, so check the result.')}</p>
            <p><b className="block text-foreground">{t('文字与水印','Text and watermarks')}</b>{t('识别结果可校对、复制或导出 TXT。用途水印不会遮盖敏感信息，分享前请确认需要打码的部分。','Review, copy or save recognized text. Watermarks leave details visible. Redact sensitive content before sharing.')}</p>
          </div>
        </>:<>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="text-emerald-500"/>{t('本地隐私保护','Privacy on this device')}</DialogTitle>
          <DialogDescription className="leading-6 text-muted-foreground">{t('PDF、图片和识别内容都在当前设备上处理。识别模型、字体与脚本由应用自带。无需账户，没有第三方分析或上传接口。','PDFs, images and recognized text are processed on this device. OCR models, fonts and scripts are bundled with LocalDoc. No account, third-party analytics or upload service.')}</DialogDescription>
          <p className="leading-6 text-muted-foreground">{t('历史记录仅在此浏览器中保存文件名、工具、时间和体积。文件名也可能包含隐私，在共享设备上可关闭记录并清空已有历史。','This browser stores file names, tool names, dates and sizes. File names can be private. On a shared device, disable history and clear existing entries.')}</p>
          <Button variant="outline" onClick={()=>show('settings')}>{t('管理历史偏好','History settings')}<ArrowRight/></Button>
        </>}
      </DialogContent>
    </Dialog>
  </div>
}
