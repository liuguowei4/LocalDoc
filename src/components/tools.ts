import { FileStack, FileDown, FileImage, Files, Images, ScanText, ScanLine, Stamp, type LucideIcon } from 'lucide-react'
import { titles, toolKeys, type Tool } from '@/lib/history'
import { t } from '@/lib/i18n'

export const toolIcons = {
  pdf: FileStack, compress: FileDown, toImages: FileImage, toPdf: Files,
  images: Images, ocr: ScanText, redact: ScanLine, watermark: Stamp,
} satisfies Record<Tool, LucideIcon>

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
  pdf: tool(pdfFiles, ['编排、旋转或删除页面', 'Reorder, rotate or remove pages'],
    ['自由调整页面顺序、旋转或删除页面，轻松合并与拆分 PDF。', 'Reorder, rotate or remove pages, then merge or split your PDFs.'],
    '合并 拆分 分割 旋转 提取页面 排序 删页 merge split combine organize pdf'),
  compress: tool(pdfFiles, ['按目标大小压缩 PDF', 'Fit a PDF to a size limit'],
    ['为每份 PDF 设定体积上限。多份文件默认合并，压缩前可调整页序和拆分范围。', 'Set a size limit per output PDF. Multiple inputs merge by default. Reorder or split pages before exporting.'],
    '压缩 PDF 指定大小 体积 KB MB 减小 compress pdf reduce target size'),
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
    '图片转PDF 照片 合并 图片合成 image to pdf jpg png jpeg webp photos convert'),
  images: tool(imageFiles,['指定体积，批量转换格式','Set a size limit or change format'],
    ['批量转换 JPG、PNG 和 WebP，按画质或指定大小压缩，拖动滑块对比。','Convert JPG, PNG and WebP in batches. Set quality or a target size and compare the results.'],
    '图片压缩 指定大小 转换 体积 KB MB 照片 image compressor target size resize jpg jpeg png webp convert'),
  ocr: tool(oneDoc,['识别中英文，复制或导出 TXT','Copy text or export a TXT file'],
    ['从图片和 PDF 提取中英文，校对后复制或导出为纯文本。','Extract English and Chinese text from images or PDFs. Review, copy or download it as plain text.'],
    'OCR 扫描件 识别 复制 文字 TXT 图片转文字 PDF转文字 extract text scan english chinese'),
  redact: tool(oneDoc, ['识别并遮盖敏感信息','Find and mask sensitive details'],
    ['本地识别手机号、身份证号、邮箱、银行卡号与金额，也可以手动框选。', 'Find mainland Chinese mobile numbers and IDs, emails, card numbers and amounts locally. Draw boxes to cover anything else.'],
    '打码 隐私 脱敏 马赛克 手机号 身份证 模糊 涂黑 redact mask blur privacy'),
  watermark: tool(oneDoc,['标注用途和有效日期','Add a purpose and expiry date'],
    ['在图片或 PDF 上平铺用途水印。水印不会隐藏隐私信息，分享前请检查内容。','Repeat a watermark across images or PDF pages. A watermark leaves personal details visible. Check before sharing.'],
    '水印 证件 身份证 用途 复印件 版权 日期 watermark stamp id copy date'),
}

export function accepts(tool: Tool|'home', file: Pick<File,'name'|'type'|'size'>) {
  const allowed = (tool==='home' ? allTypes : toolbox[tool].input.accept).split(',')
  return file.size > 0 && (allowed.includes(file.type.toLowerCase()) || allowed.includes('.'+file.name.split('.').pop()?.toLowerCase()))
}

export function matchingTools(query: string, files: File[] = []) {
  const words = query.toLowerCase().trim().split(/\s+/)
  return toolKeys.filter(key => {
    const {input,keywords,short} = toolbox[key]
    const label = [titles[key],keywords,short].join(' ').toLowerCase()
    return (files.length <= 1 || input.multiple) && files.every(file=>accepts(key,file))
      && words.every(word=>label.includes(word))
  })
}
