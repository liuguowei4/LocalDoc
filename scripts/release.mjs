import { zipSync, strToU8 } from 'fflate'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { createHash } from 'node:crypto'

const {version} = JSON.parse(readFileSync('package.json','utf8'))
const portable = {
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
collect(portable,['dist/','scripts/serve.mjs','LICENSE'])
// Keep private recordings and outtakes out of the public source archive.
const demoFiles = readdirSync('docs').filter(name => /^demo\.(gif|png)$/.test(name)).map(name => 'docs/'+name)
collect(source,['src/','tests/','docs/RECORDING.md',...demoFiles,'scripts/','public/favicon.svg','src-tauri/capabilities/','src-tauri/icons/','src-tauri/src/',
  'src-tauri/Cargo.toml','src-tauri/build.rs','src-tauri/tauri.conf.json','.dockerignore','.gitignore','.gitattributes','index.html','Dockerfile','nginx.conf',
  'package.json','package-lock.json','vite.config.ts','tsconfig.json','playwright.config.ts','components.json','README.md','LICENSE'])
mkdirSync('releases',{recursive:true})
const sums=[]
for (const [label, files] of Object.entries({web:portable,source})){
  const name='LocalDoc-'+version+'-'+label+'.zip'
  const archive=zipSync(files,{level:7})
  writeFileSync('releases/'+name,archive)
  sums.push(createHash('sha256').update(archive).digest('hex')+'  '+name)
  console.log(name,archive.byteLength+' bytes')
}
writeFileSync('releases/SHA256SUMS.txt',sums.join('\n')+'\n')
