import { zipSync, strToU8 } from 'fflate'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { buildPortable } from './portable.mjs'

const {version} = JSON.parse(readFileSync('package.json','utf8'))
const web = {
  'Start-LocalDoc.cmd': strToU8('@echo off\r\ncd /d "%~dp0"\r\nnode scripts/serve.mjs --open\r\nif errorlevel 1 pause\r\n'),
  'Start-LocalDoc.command': [strToU8('#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec node scripts/serve.mjs --open\n'), {os:3,attrs:0o100755<<16}],
  'START.txt': strToU8('LocalDoc '+version+'\n\n需要 Node.js 22.13+。解压后在 Windows 双击 Start-LocalDoc.cmd，或在终端运行 node scripts/serve.mjs 。\n无需安装依赖。访问 http://127.0.0.1:3000 。按 Ctrl+C 结束。\n\nRequires Node.js 22.13+. Extract, run node scripts/serve.mjs and open http://127.0.0.1:3000 . No npm installation needed. Ctrl+C stops the server.\n'),
}
const source = {}
function collect(target, paths) {
  for(const path of paths){
    if(path.endsWith('/')){
      for(const item of readdirSync(path,{recursive:true,withFileTypes:true})){
        if (!item.isFile()) continue
        const name = join(item.parentPath,item.name).split(sep).join('/')
        target[name]=readFileSync(name)
      }
    } else target[path]=readFileSync(path)
  }
}
collect(web,['dist/','scripts/serve.mjs','LICENSE'])

const portable = {
  'LocalDoc.html': strToU8(await buildPortable()),
  'START.txt': strToU8(`LocalDoc ${version}

1. 解压整个 ZIP，双击 LocalDoc.html。
2. 推荐用近期版本的桌面 Chrome 或 Edge 打开。选择任一工具，点「试用示例」即可体验。
3. 右上角可切换中英文。关闭或刷新前请先导出，分享脱敏文件前请逐页复核。

打开「智能打码脱敏」，点「试用示例」查看一份合同，或点「批量示例」检查三份文件。
可混合拖入 PDF 和图片。一份文件时预览区加宽，点「追加」自动展开列表。移除到只剩一份时保留该文件的编辑。
批量导出包含勾选文件的全部页面。PDF 生成 PDF，图片转为 PNG。多份副本打包为 ZIP，只有一份时直接下载。
副本默认按编号命名。检查报告和新增脱敏历史只用编号。旧记录和其他工具可能保留原文件名。
批量执行「脱敏并清理」会跳过整份没有遮罩的文件。「仅清理元数据」不会打码，所有可见内容都会保留。
两种方式都会重绘页面，PDF 副本无法保留可复制文字、链接、交互表单或数字签名。请保存好原件。
核对金额时，检查 1.234,56 € 和 ₹12,34,567.00 等金额是否从货币符号到最后一位都已遮住。扫描件可能漏读，请逐页复核。
国际银行账号（IBAN）支持大写、小写和混合大小写。NO86 连写通常归入「银行卡号」，PHONE NO 86 后的手机号归入「手机号码」。
切换类别后请逐页检查导出件，确认国家代码和末尾字符都已遮住，必要时手动补框。

「OCR 文字提取」同时显示本页和已处理页面的字符数。编辑后合计自动更新，停止扫描后只统计已处理页。
内置中英文识别。横排日语可选用本机的 jpn.traineddata 或其 gzip 副本，需另行准备指定版本。
等首次扫描结束或停止后，点「选择日语模型」。关闭或更换文件会恢复内置中英文。
模型说明与下载链接 https://github.com/liuguowei4/LocalDoc/blob/v${version}/docs/FAQ.md#zh

在「PDF 合并与拆分」中，可点「水平翻转」纠正反向扫描件。链接、批注和表单可能留在原位。
压缩时，转为图片的页面会丢失仅在打印时显示的印章和批注。下载前请核对提示，需要保留时请返回并使用原件。

水印和单份脱敏默认将全部页面导出为一份 PDF。只需要一页时，翻到该页，选择「PDF · 当前页」或「PNG · 当前页」。
「PNG · 全部页面」会按页码打包成一个 ZIP。水印不遮盖隐私，未打码页面会保留原画面。

核对合同，打开「图片与 PDF 对比」，选择原稿和修订稿，可混选 PDF 和图片。
「文字差异」逐字对比全文。可按金额、日期与期限、百分比、否定词筛选，点击差异跳到对应页，逐条标记已复核。
「画面差异」按相同页码自动检查整份文件。中途有增删页时，请手动对齐两侧页码。
OCR 和重点标签可能出错，请核对原件。复核标记仅本次有效，PDF 和 TXT 报告包含全部文字差异及原文片段，请妥善保管。

批量压缩时，打开「图片与 PDF 压缩」，请分批添加图片和 PDF。多份 PDF 默认分别压缩并打包为 ZIP。
如需单份 PDF，请选「合并压缩」。将导出的 ZIP 解压到新文件夹，避免覆盖原件。
PDF 仍超限时，提示会列出超出的字节数，整批暂停导出。请提高上限或拆分后重试。
手动调画质时，JPG 和 WebP 可将长边限制为 1280、1920 或 2560 px。小图不会放大。
在「历史记录」里，点「导出 CSV」保存当前列表的统计，不含文件名。点「重置筛选」恢复完整列表，保留记录。

无需安装、启动服务或连接网络。若系统默认用编辑器打开，请右键选择浏览器。
在共享设备上，可在设置中关闭记录并在历史页清空。

1. Extract the ZIP and double-click LocalDoc.html.
2. Use a recent desktop Chrome or Edge browser. Open a tool and choose Try sample.
3. Switch languages at the top right. Export before closing or refreshing.
   Check every page of redacted documents before sharing.

In Smart Redaction, choose Try sample for one agreement or Batch sample for three files.
Drop PDFs and images together. One file gets a wider preview. Add more opens the review
queue. Removing files until only one remains keeps that file's edits.
Batch export includes all pages of selected files. PDFs stay PDFs and images become PNGs.
Multiple copies download as a ZIP. A single copy downloads directly.
Copies use numbered names by default. Check reports and new redaction history always use
file numbers. Older records and other tools may contain original filenames.
In batches, Redact & clean skips files with no masks. Metadata only leaves all visible
content exposed. Both options flatten PDF copies, removing selectable text, links,
interactive forms and digital signatures. Keep the originals.
Check the entire amount, including the last digit, for formats like 1.234,56 € and ₹12,34,567.00.
OCR can miss characters. Draw any missing masks and check the exported copy.
Bank card number covers detected IBANs in any letter case. A joined NO86 prefix usually indicates an account.
Chinese mobile numbers after a phone label such as PHONE NO stay under Mobile number (CN).
After filtering, check the country code and last characters on every exported page. Draw extra masks if needed.

Extract Text (OCR) shows the current page's character count and a running total.
Edits update the total. If you stop a scan, the count includes only processed pages.
English and Chinese are included. For horizontal Japanese, get the specified model separately.
Finish or stop the first scan, then select Choose Japanese model. Choose jpn.traineddata or
a gzip copy. Closing or replacing the file restores English and Chinese.
Model details and download link https://github.com/liuguowei4/LocalDoc/blob/v${version}/docs/FAQ.md#english

In PDF Merge & Split, use Flip horizontally to correct a mirrored scan. Check the positions
of links, annotations and form fields. When compression converts pages to images, print-only
stamps and annotations disappear. Choose Back and use the original if you need to retain them.

Watermark and single-file redaction default to one PDF containing all pages. For a single
page, navigate to it and select PDF or PNG with Current page. PNG · All pages
downloads a ZIP of numbered images. Watermarks do not hide sensitive details.
Pages without masks stay visible when exporting the full document.

Open Image & PDF Compare and choose any two PDFs or images. Under Text changes,
filter by amount, date, term, percentage or negation. Select a change to see it on both
pages and mark it as reviewed. Check OCR and rule-based labels against the originals.
Visual changes scans both documents by page number. Match pages manually after insertions.
Review marks last for this comparison only. PDF and TXT reports contain all text changes
and excerpts, even when filtered. Store them carefully.

In Image & PDF Compressor, add images and PDFs in separate batches.
Multiple PDFs export as separate files in a ZIP. Choose Merge PDFs for a single output.
Extract the exported ZIP to a new folder to avoid overwriting originals.
If a PDF is over the limit, the batch stops and shows the exact overage in bytes.
With Target size off, choose a Max long edge of 1280, 1920 or 2560 px for JPG or WebP.
Smaller images keep their dimensions. In History, Export CSV saves the visible rows
without filenames. Reset filters restores the full list and keeps all your records.

No setup, server or internet connection is required. If a text editor opens,
right-click the file and choose your browser.
On shared devices, disable history in Settings and clear old entries in History.
`),
  'LICENSE': readFileSync('LICENSE'),
  'licenses/third-party.txt': readFileSync('dist/third-party.txt'),
}
for (const [name, data] of Object.entries(web)) {
  if (name.startsWith('dist/pdfjs/') && /\/LICENSE/.test(name)) portable['licenses/'+name.slice(5)] = data
}
// Keep private recordings and outtakes out of the public source archive.
const demoFiles = readdirSync('docs').filter(name => /^demo\.(gif|png)$/.test(name)).map(name => 'docs/'+name)
collect(source,['src/','tests/','docs/RECORDING.md','docs/FAQ.md','docs/i18n/ja.md',...demoFiles,'scripts/','public/favicon.svg','src-tauri/capabilities/','src-tauri/icons/','src-tauri/src/',
  'src-tauri/Cargo.toml','src-tauri/build.rs','src-tauri/tauri.conf.json','.dockerignore','.gitignore','.gitattributes','index.html','Dockerfile','nginx.conf',
  'package.json','package-lock.json','vite.config.ts','tsconfig.json','playwright.config.ts','components.json','README.md','LICENSE',
  'docs/demo-en.png','docs/demo-compare.png','docs/demo-privacy.png','docs/demo-compression.png','docs/RELEASE.md','docs/CHANGELOG.md','.github/workflows/release.yml',
  'playwright.testingbot.config.ts','.github/workflows/testingbot.yml',
  'CONTRIBUTING.md','.github/ISSUE_TEMPLATE/','.github/pull_request_template.md',
  '.github/workflows/ci.yml','.github/workflows/contributors.yml'])
mkdirSync('releases',{recursive:true})
const sums=[]
for (const [label, files] of Object.entries({portable,web,source})){
  const name=label==='portable'?'LocalDoc-Portable.zip':'LocalDoc-'+version+'-'+label+'.zip'
  const archive=zipSync(files,{level:7,mtime:new Date(2000,0,1)})
  writeFileSync('releases/'+name,archive)
  sums.push(createHash('sha256').update(archive).digest('hex')+'  '+name)
  console.log(name,archive.byteLength+' bytes')
}
writeFileSync('releases/LocalDoc-Portable.zip.sha256',sums[0]+'\n')
writeFileSync('releases/SHA256SUMS.txt',sums.join('\n')+'\n')
