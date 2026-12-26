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

水印和脱敏默认将全部页面导出为一份 PDF。只需要一页时，翻到该页，选择「PDF · 当前页」或「PNG · 当前页」。
「PNG · 全部页面」会按页码打包成一个 ZIP。水印不遮盖隐私，未打码页面会保留原画面。

核对合同，打开「图片与 PDF 对比」，选择原稿和修订稿，可混选 PDF 和图片。
「文字差异」逐字对比整份文档，点击差异跳到对应页。「画面差异」只比较当前两页。
图片和扫描件会在本机进行 OCR，可能漏字或误识。请复核原件，妥善保管含原文的 TXT 报告。

批量压缩时，打开「图片与 PDF 压缩」，请分批添加图片和 PDF。多份 PDF 默认分别压缩并打包为 ZIP。
如需单份 PDF，请选「合并压缩」。将导出的 ZIP 解压到新文件夹，避免覆盖原件。

无需安装、启动服务或连接网络。若系统默认用编辑器打开，请右键选择浏览器。
历史记录可能包含文件名。在共享设备上，可在设置中关闭记录并在历史页清空。

1. Extract the ZIP and double-click LocalDoc.html.
2. Use a recent desktop Chrome or Edge browser. Open a tool and choose Try sample.
3. Switch languages at the top right. Export before closing or refreshing.
   Check every page of redacted documents before sharing.

Watermark and Redaction default to one PDF containing all pages. For a single
page, navigate to it and select PDF or PNG with Current page. PNG · All pages
downloads a ZIP of numbered images. Watermarks do not hide sensitive details.
Pages without masks stay visible when exporting the full document.

Open Image & PDF Compare and choose any two PDFs or images. Text changes compares
the entire pair of documents. Select a change to jump to the corresponding pages.
Visual changes compares only the two selected pages. Check OCR against the originals.
Store TXT reports carefully because they can contain sensitive excerpts.

In Image & PDF Compressor, add images and PDFs in separate batches.
Multiple PDFs export as separate files in a ZIP. Choose Merge PDFs for a single output.
Extract the exported ZIP to a new folder to avoid overwriting originals.

No setup, server or internet connection is required. If a text editor opens,
right-click the file and choose your browser. History includes file names.
On shared devices, disable it in Settings and clear old entries in History.
`),
  'LICENSE': readFileSync('LICENSE'),
  'licenses/third-party.txt': readFileSync('dist/third-party.txt'),
}
for (const [name, data] of Object.entries(web)) {
  if (name.startsWith('dist/pdfjs/') && /\/LICENSE/.test(name)) portable['licenses/'+name.slice(5)] = data
}
// Keep private recordings and outtakes out of the public source archive.
const demoFiles = readdirSync('docs').filter(name => /^demo\.(gif|png)$/.test(name)).map(name => 'docs/'+name)
collect(source,['src/','tests/','docs/RECORDING.md',...demoFiles,'scripts/','public/favicon.svg','src-tauri/capabilities/','src-tauri/icons/','src-tauri/src/',
  'src-tauri/Cargo.toml','src-tauri/build.rs','src-tauri/tauri.conf.json','.dockerignore','.gitignore','.gitattributes','index.html','Dockerfile','nginx.conf',
  'package.json','package-lock.json','vite.config.ts','tsconfig.json','playwright.config.ts','components.json','README.md','LICENSE',
  'docs/demo-en.png','docs/demo-compare.png','docs/RELEASE.md','.github/workflows/release.yml'])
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
