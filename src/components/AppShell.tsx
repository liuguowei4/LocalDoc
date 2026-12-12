import { useState, type ReactNode } from 'react'
import { ArrowRight, BadgeCheck, ChartNoAxesColumn, CircleHelp, FileStack, History, Images, Laptop, Menu, Moon, PanelLeft, ScanLine, Settings, ShieldCheck, Sun, X } from 'lucide-react'
import { getPreference, setPreference, titles, type Tool } from '@/lib/history'
import { formatBytes } from '@/lib/files'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { Switch } from './ui/switch'
import { GraphicPalette, Scenery } from './Artwork'

export type Tab = Tool|'history'
export type Theme = 'light'|'dark'|'system'
const nav = { pdf: FileStack, redact: ScanLine, images: Images }
const themes = [{id:'light',label:'浅色',icon:Sun},{id:'dark',label:'深色',icon:Moon},{id:'system',label:'系统',icon:Laptop}] as const

export function AppShell({children, tab, go, saved, count, dark, theme, setTheme}: {
  children: ReactNode; tab:Tab; go:(tab:Tab)=>void; saved:number;count:number; dark:boolean; theme:Theme;setTheme:(theme:Theme)=>void
}) {
  const [modal,show] = useState<'settings'|'help'|'privacy'|null>(null)
  const [collapsed, collapse] = useState(false)
  const [menu, setMenu] = useState(false)
  const [record, setRecord] = useState(()=>getPreference('history','on')!=='off')
  function changeTab(key:Tab) {
    go(key)
    setMenu(false)
  }
  const side = <>
    <div className="brand"><img src="/favicon.svg" width="36" height="36" alt=""/>LocalDoc
      <Button size="icon-sm" variant="ghost" className="ml-auto lg:hidden" onClick={()=>setMenu(false)} aria-label="关闭菜单"><X/></Button>
    </div>
    <nav aria-label="文档工具">
      <p>工具箱</p>
      {Object.entries(nav).map(([key,Icon])=><button key={key} onClick={()=>changeTab(key as Tab)} aria-current={tab===key?'page':undefined}>
        <Icon/>{titles[key as Tool]}
      </button>)}
      <hr/>
      <button onClick={()=>changeTab('history')} aria-current={tab==='history'?'page':undefined}><History/>历史记录</button>
    </nav>
    <div className="side-foot">
      <button className="stat-card group" onClick={()=>changeTab('history')}>
        <span className="stat-label"><ChartNoAxesColumn size={17} strokeWidth={2.5}/>本地处理统计<ArrowRight className="ml-auto opacity-0 group-hover:opacity-80" size={15}/></span>
        <div className="stat-numbers">
          <div><strong>{count.toLocaleString('zh-CN')}</strong><span>处理文件</span></div>
          <div><strong>{formatBytes(saved).split(' ')[0]}<small> {formatBytes(saved).split(' ')[1]}</small></strong><span>节省空间</span></div>
        </div>
        <Scenery/>
      </button>
      <button className="side-settings" onClick={()=>{setMenu(false);show('settings')}}><Settings/>设置<span>v1.0.0</span></button>
    </div>
  </>
  return <div className={'app-shell '+(collapsed?'is-collapsed':'')}>
    <GraphicPalette/>
    <aside className="sidebar">{side}</aside>
    <Dialog open={menu} onOpenChange={setMenu}>
      <DialogContent aria-describedby={undefined} className="left-0 top-0 flex h-dvh max-h-dvh w-[min(84vw,280px)] translate-0 flex-col space-y-0 rounded-none p-0 [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">导航菜单</DialogTitle>{side}
      </DialogContent>
    </Dialog>
    <div className="work-area">
      <header className="topbar">
        <button className="icon-button hidden lg:grid" title={collapsed?'展开侧栏':'收起侧栏'} aria-label={collapsed?'展开侧栏':'收起侧栏'} onClick={()=>collapse(!collapsed)}><PanelLeft/></button>
        <button className="icon-button grid lg:hidden" aria-label="打开菜单" onClick={()=>setMenu(true)}><Menu/></button>
        <i className="bar-divider hidden lg:block"/>
        <button className="privacy-badge" onClick={()=>show('privacy')}><ShieldCheck size={17} strokeWidth={2.2}/>100% 本地离线处理 · 文件不离开你的设备</button>
        <div className="grow"/>
        <button className="help" aria-label="使用帮助" title="使用帮助" onClick={()=>show('help')}><CircleHelp/><span className="hidden sm:inline">使用帮助</span></button>
        <i className="bar-divider hidden sm:block"/>
        <button className="icon-button grid" title={dark?'切换浅色模式':'切换深色模式'} aria-label={dark?'切换浅色模式':'切换深色模式'} onClick={()=>setTheme(dark?'light':'dark')}>{dark?<Sun/>:<Moon/>}</button>
      </header>
      <main>{children}</main>
    </div>
    <Dialog open={!!modal} onOpenChange={open=>{if(!open)show(null)}}>
      <DialogContent aria-describedby={undefined}>
        {modal==='settings'?<>
          <DialogTitle className="text-lg font-semibold">设置</DialogTitle>
          <section>
            <h3 className="mb-3 font-medium">外观模式</h3>
            <div className="grid grid-cols-3 gap-2">{themes.map(({id,label,icon:Icon})=><Button key={id} variant={theme===id?'default':'outline'} onClick={()=>setTheme(id)}><Icon/>{label}</Button>)}</div>
          </section>
          <section className="flex items-center justify-between gap-4 border-t pt-5">
            <div><h3 className="font-medium">记录处理历史</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">关闭后不再添加记录，已有记录可在历史记录页清空。</p>
            </div>
            <Switch aria-label="记录处理历史" checked={record} onCheckedChange={v=>{setRecord(v);setPreference('history',v?'on':'off')}}/>
          </section>
          <p className="flex items-center gap-1 border-t pt-4 text-xs text-muted-foreground"><BadgeCheck size={15}/> LocalDoc v1.0.0 · 开源本地文档工具箱</p>
        </>:modal==='help'?<>
          <DialogTitle className="text-lg font-semibold">使用帮助</DialogTitle>
          <div className="space-y-4 leading-6 text-muted-foreground">
            <p><b className="block text-foreground">添加文件</b>将文件拖到工作台，或按 Ctrl / ⌘ + O 选择。切换工具会保留当前工作，刷新或关闭页面会丢弃未导出的编辑。</p>
            <p><b className="block text-foreground">合并与拆分</b>拖动页面调整顺序，按当前序号选择页码。扫描件可尝试压缩，含文字的 PDF 建议保留原始画质。</p>
            <p><b className="block text-foreground">智能打码</b>自动检测可能遗漏内容，请逐页复核。敏感资料建议使用纯黑遮罩，原文件不会被覆盖。</p>
            <p><b className="block text-foreground">图片压缩</b>选择目标格式与画质，拖动对比线查看效果，可下载单张或打包为 ZIP。</p>
          </div>
        </>:<>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="text-emerald-500"/>本地隐私保护</DialogTitle>
          <DialogDescription className="leading-6 text-muted-foreground">PDF、图片和识别内容都在当前设备上处理。识别模型、字体与脚本由应用自带。无需账户，没有第三方分析或上传接口。</DialogDescription>
          <p className="leading-6 text-muted-foreground">历史记录仅在此浏览器中保存文件名、工具、时间和体积。文件名也可能包含隐私，在共享设备上可关闭记录并清空已有历史。</p>
          <Button variant="outline" onClick={()=>show('settings')}>管理历史偏好<ArrowRight/></Button>
        </>}
      </DialogContent>
    </Dialog>
  </div>
}
