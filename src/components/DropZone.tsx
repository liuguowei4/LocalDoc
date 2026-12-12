import { ArrowUpRight, FolderOpen } from 'lucide-react'
import { t } from '@/lib/i18n'
import { MiniArt, UploadArt } from './Artwork'
import { titles, type Tool } from '@/lib/history'
import { Button } from './ui/button'

export const toolbox = {
  pdf: {
    get description() { return t('自由调整页面顺序、旋转或删除页面，轻松合并与拆分 PDF。', 'Reorder, rotate or remove pages, then merge or split your PDFs.') },
    get short() { return t('自由编排页面，合并或拆分 PDF', 'Organize pages and combine or split PDFs.') },
    get heading() { return t('拖拽 PDF 文件到这里', 'Drop PDF files here') },
    get hint() { return t('支持同时添加多个 PDF 文件', 'Add one or more PDFs at once.') },
    get choose() { return t('选择 PDF 文件', 'Choose PDFs') },
    accept: '.pdf,application/pdf',
  },
  redact: {
    get description() { return t('本地识别手机号、身份证号、邮箱、银行卡号与金额，也可以手动框选。', 'Find mainland Chinese mobile numbers and IDs, emails, card numbers and amounts locally. Draw boxes to cover anything else.') },
    get short() { return t('自动识别并遮盖文档中的敏感信息', 'Find and cover sensitive details in documents.') },
    get heading() { return t('拖拽 PDF 或图片到这里', 'Drop a PDF or image here') },
    get hint() { return t('每次处理一个文件，支持 PDF、JPG、PNG 与 WebP', 'One file at a time · PDF, JPG, PNG or WebP') },
    get choose() { return t('选择文件', 'Choose file') },
    accept: '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp',
  },
  images: {
    get description() { return t('批量压缩与转换图片格式，拖动滑块查看画质变化。', 'Compress or convert a batch of images and compare quality with the slider.') },
    get short() { return t('批量压缩图片，转换 JPG、PNG、WebP', 'Compress and convert JPG, PNG and WebP files.') },
    get heading() { return t('拖拽图片到这里', 'Drop images here') },
    get hint() { return t('支持批量添加 JPG、PNG 与 WebP 图片', 'Add JPG, PNG or WebP images in batches.') },
    get choose() { return t('选择图片', 'Choose images') },
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  }
}

export function DropZone({tool, choose, go, dragging}: {tool:Tool;choose:()=>void;go:(tool:Tool)=>void;dragging:boolean}) {
  const meta = toolbox[tool]
  const others = (Object.keys(toolbox) as Tool[]).filter(t=>t!==tool)
  return <>
    <div className={'drop-zone '+(dragging?'is-dragging':'')} onClick={choose}>
      <UploadArt tool={tool} />
      <h2>{dragging?t('松开鼠标以添加文件','Drop to add files'):meta.heading}</h2>
      <p>{meta.hint}</p>
      <Button size="lg" className="pick-files"><FolderOpen className="size-5" strokeWidth={2}/>{meta.choose}</Button>
    </div>
    <div className="more-tools">
      <h2>{t('更多工具','More tools')}</h2>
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
