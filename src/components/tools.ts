import { ArrowLeftRight, FileStack, FileDown, FileImage, Files, Images, Minimize2, ScanText, ScanLine, Stamp, GitCompareArrows, type LucideIcon } from 'lucide-react'
import { titles, type Tool } from '@/lib/history'
import { t } from '@/lib/i18n'

export const toolIcons = {
  pdf: FileStack, compress: FileDown, toImages: FileImage, toPdf: Files,
  images: Images, ocr: ScanText, redact: ScanLine, watermark: Stamp, compare: GitCompareArrows,
} satisfies Record<Tool, LucideIcon>

// Tool keys stay stable for bookmarks, open editors and IndexedDB records.
// Only sections are exposed as top-level navigation and search results.
export const sections = ['pdf','convert','compress','compare','ocr','redact','watermark'] as const
export type Section = typeof sections[number]
export const sectionModes = {
  pdf:['pdf'], convert:['toPdf','toImages'], compress:['images','compress'],
  ocr:['ocr'], redact:['redact'], watermark:['watermark'], compare:['compare'],
} as const satisfies Record<Section, readonly Tool[]>

export function sectionFor(tool: Tool): Section {
  if (tool==='toImages'||tool==='toPdf') return 'convert'
  if (tool==='images') return 'compress'
  return tool
}

export function modeTitle(tool: Tool) {
  if (tool==='images') return t('图片压缩','Image compression')
  if (tool==='compress') return t('PDF 压缩','PDF compression')
  return titles[tool]
}

export function sectionTitle(key: Section|'home'|'history') {
  if (key==='convert') return t('图片与 PDF 互转','Image & PDF Converter')
  if (key==='compress') return t('图片与 PDF 压缩','Image & PDF Compressor')
  return titles[key]
}

export function sectionShort(key: Section) {
  if (key==='convert') return t('多图合成 PDF，或将 PDF 逐页转为图片','Combine images into a PDF or save pages as images')
  if (key==='compress') return t('按目标大小压缩，支持批量图片和 PDF','Compress photos or PDFs to a size limit')
  return toolbox[key].short
}

export function sectionIcon(key: Section) {
  if (key==='convert') return ArrowLeftRight
  if (key==='compress') return Minimize2
  return toolIcons[key]
}

export function preferredMode(section:Section, recent:Tool[]):Tool {
  return recent.find(tool=>sectionFor(tool)===section) ?? sectionModes[section][0]
}

const pdfTypes = '.pdf,application/pdf'
const imageTypes = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp'
export const allTypes = pdfTypes + ',' + imageTypes
const oneDoc = {
  accept: allTypes, multiple: false,
  get heading() { return t('拖拽 PDF 或图片到这里', 'Drop a PDF or image here') },
  get hint() { return t('每次处理一个文件，支持 PDF、JPG、PNG 与 WebP', 'One file at a time · PDF, JPG, PNG or WebP') },
  get choose() { return t('选择文件', 'Choose file') },
}
const pdfFiles = {
  accept: pdfTypes, multiple: true,
  get heading() { return t('拖拽 PDF 文件到这里', 'Drop PDF files here') },
  get hint() { return t('支持同时添加多个 PDF 文件', 'Add one or more PDFs at once.') },
  get choose() { return t('选择 PDF 文件', 'Choose PDFs') },
}
const imageFiles = {
  accept: imageTypes, multiple: true,
  get heading() { return t('拖拽图片到这里', 'Drop images here') },
  get hint() { return t('支持批量添加 JPG、PNG 与 WebP 图片', 'Add JPG, PNG or WebP images in batches.') },
  get choose() { return t('选择图片', 'Choose images') },
}

// Keep shared getters live when the user changes language.
function tool(source: typeof oneDoc, short: [string,string], description: [string,string], keywords: string) {
  return {
    input: source, keywords,
    get short() { return t(...short) },
    get description() { return t(...description) },
  }
}

export const toolbox = {
  compare: tool({...oneDoc, multiple:true,
    get hint(){return t('可混选 PDF、JPG、PNG 和 WebP','Choose two PDFs or images, in any combination')},
  }, ['逐字核对合同，定位增删和修改','Check wording, amounts and signatures side by side'],
    ['左侧放原稿，右侧放修订稿。逐字对比合同，或查看签章、手写和版面变化。','Compare the original on the left with the revision on the right. Check text, signatures and layout.'],
    '图片对比 PDF对比 合同对比 合同审查 文字对比 差异 比较 修订 版本 签章 逐字 对照 diff compare comparison contract changes revision image pdf'),
  pdf: tool(pdfFiles, ['编排、旋转或删除页面', 'Reorder, rotate or remove pages'],
    ['自由调整页面顺序、旋转或删除页面，轻松合并与拆分 PDF。', 'Reorder, rotate or remove pages, then merge or split your PDFs.'],
    '合并 拆分 分割 旋转 提取页面 排序 删页 merge split combine organize pdf'),
  compress: tool(pdfFiles, ['按目标大小压缩 PDF', 'Fit a PDF to a size limit'],
    ['多份 PDF 默认分别压缩，可打包下载或合并为一份。支持为每份 PDF 设定体积上限。', 'Compress PDFs separately in a ZIP or merge them into one. Set a size limit per PDF.'],
    'PDF压缩 压缩 PDF 批量压缩 分别压缩 合并压缩 打包 ZIP 指定大小 体积 KB MB 减小 compress pdf compression reduce target size batch separate'),
  toImages: tool({
    accept: pdfTypes, multiple: false,
    get heading() { return t('拖拽一个 PDF 到这里', 'Drop one PDF here') },
    get hint() { return t('按页转换，可单张下载或打包为 ZIP', 'Convert pages individually or download a ZIP.') },
    get choose() { return t('选择 PDF 文件','Choose PDF') },
  }, ['逐页导出 JPG 或 PNG', 'Save pages as JPG or PNG'],
    ['选择需要的页码，将 PDF 转成图片，单张下载或打包导出。','Choose pages and save them as individual images or a ZIP.'],
    '导出 PDF转图片 PDF转JPG PDF转PNG PDF to images JPEG JPG PNG convert'),
  toPdf: tool(imageFiles, ['多张图片排成一份 PDF', 'Combine photos into one PDF'],
    ['按顺序排列图片，自定义纸张尺寸和边距，合成一份 PDF。','Arrange photos, choose a paper size and margins, and export one PDF.'],
    '图片转PDF 照片 合并 图片合成 image to pdf images to pdf jpg png jpeg webp photos convert'),
  images: tool(imageFiles,['指定体积，批量转换格式','Set a size limit or change format'],
    ['批量转换 JPG、PNG 和 WebP，按画质或指定大小压缩，拖动滑块对比。','Convert JPG, PNG and WebP in batches. Set quality or a target size and compare the results.'],
    '图片压缩 指定大小 转换 体积 KB MB 照片 image compressor image compression target size resize jpg jpeg png webp convert'),
  ocr: tool(oneDoc,['识别中英文，复制或导出 TXT','Copy text or export a TXT file'],
    ['从图片和 PDF 提取中英文，校对后复制或导出为纯文本。','Extract English and Chinese text from images or PDFs. Review, copy or download it as plain text.'],
    'OCR 扫描件 识别 复制 文字 TXT 图片转文字 PDF转文字 extract text scan english chinese'),
  redact: tool(oneDoc, ['识别并遮盖敏感信息','Find and mask sensitive details'],
    ['本地识别手机号、身份证号、邮箱、银行卡号与金额，也可以手动框选。', 'Find mainland Chinese mobile numbers and IDs, emails, card numbers and amounts locally. Draw boxes to cover anything else.'],
    '打码 隐私 脱敏 马赛克 手机号 身份证 模糊 涂黑 redact mask blur privacy'),
  watermark: tool(oneDoc,['标注用途和有效日期','Add a purpose and expiry date'],
    ['在图片或 PDF 上平铺用途水印。水印不会隐藏隐私信息，分享前请检查内容。','Repeat a watermark across images or PDF pages. A watermark leaves personal details visible. Check before sharing.'],
    '图片与PDF水印 图片水印 PDF水印 证件水印 身份证 用途 复印件 版权 日期 image & pdf watermark stamp id copy date'),
}

export function accepts(tool: Tool|'home', file: Pick<File,'name'|'type'|'size'>) {
  const allowed = (tool==='home' ? allTypes : toolbox[tool].input.accept).split(',')
  return file.size > 0 && (allowed.includes(file.type.toLowerCase()) || allowed.includes('.'+file.name.split('.').pop()?.toLowerCase()))
}

export function modeForFiles(section: Section, files: File[]): Tool | undefined {
  return sectionModes[section].find(key=>files.every(file=>accepts(key,file)))
}

export function matchingTools(query:string, files:File[] = [], recent:Tool[] = []):Tool[] {
  const words = query.trim().toLowerCase().split(/\s+/)
  const compact = words.join('')
  const result:Tool[]=[]
  for (const section of sections) {
    if (files.length) {
      if(section==='compare' && files.length>2) continue
      const key = modeForFiles(section,files)
      if(key && (files.length===1 || toolbox[key].input.multiple)) result.push(key)
      continue
    }
    const modes:readonly Tool[] = sectionModes[section]
    const preferred = preferredMode(section,recent)
    const includes = (label:string)=>words.every(word=>label.toLowerCase().includes(word))
    const matches = modes.filter(key=>includes([titles[key],modeTitle(key),toolbox[key].keywords,toolbox[key].short].join(' ')))
    const phrases = modes.filter(key=>[titles[key],modeTitle(key),toolbox[key].keywords]
      .some(name=>name.toLowerCase().replaceAll(' ','').includes(compact)))
    if(phrases.length===1) result.push(phrases[0])
    else if(matches.length===1) result.push(matches[0])
    else if(matches.length || includes(sectionTitle(section)+' '+sectionShort(section))) result.push(preferred)
  }
  return result
}
