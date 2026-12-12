import { ArrowUpRight, FolderOpen } from 'lucide-react'
import { MiniArt, UploadArt } from './Artwork'
import { titles, type Tool } from '@/lib/history'
import { Button } from './ui/button'

export const toolbox = {
  pdf: {
    description: '自由调整页面顺序、旋转或删除页面，轻松合并与拆分 PDF。',
    short: '自由编排页面，合并或拆分 PDF',
    heading: '拖拽 PDF 文件到这里',
    hint: '支持同时添加多个 PDF 文件',
    choose: '选择 PDF 文件',
    accept: '.pdf,application/pdf',
  },
  redact: {
    description: '本地识别手机号、身份证号、邮箱、银行卡号与金额，也可以手动框选。',
    short: '自动识别并遮盖文档中的敏感信息',
    heading: '拖拽 PDF 或图片到这里',
    hint: '每次处理一个文件，支持 PDF、JPG、PNG 与 WebP',
    choose: '选择文件',
    accept: '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp',
  },
  images: {
    description: '批量压缩与转换图片格式，拖动滑块查看画质变化。',
    short: '批量压缩图片，转换 JPG、PNG、WebP',
    heading: '拖拽图片到这里',
    hint: '支持批量添加 JPG、PNG 与 WebP 图片',
    choose: '选择图片',
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  }
}

export function DropZone({tool, choose, go, dragging}: {tool:Tool;choose:()=>void;go:(tool:Tool)=>void;dragging:boolean}) {
  const meta = toolbox[tool]
  const others = (Object.keys(toolbox) as Tool[]).filter(t=>t!==tool)
  return <>
    <div className={'drop-zone '+(dragging?'is-dragging':'')} onClick={choose}>
      <UploadArt tool={tool} />
      <h2>{dragging?'松开鼠标以添加文件':meta.heading}</h2>
      <p>{meta.hint}</p>
      <Button size="lg" className="pick-files"><FolderOpen className="size-5" strokeWidth={2}/>{meta.choose}</Button>
    </div>
    <div className="more-tools">
      <h2>更多工具</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
        {others.map(t=><button className="tool-card group" key={t} onClick={()=>go(t)}>
          <MiniArt tool={t}/>
          <div className="text-left">
            <h3>{titles[t]}</h3>
            <p>{toolbox[t].short}</p>
          </div>
          <ArrowUpRight strokeWidth={1.8} className="ml-auto size-5 shrink-0 self-start text-muted-foreground/70 transition group-hover:text-primary" />
        </button>)}
      </div>
    </div>
  </>
}
