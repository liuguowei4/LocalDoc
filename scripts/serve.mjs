// No npm packages required. The portable distribution contains this file and dist/.
import { createServer } from 'node:http'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root = fileURLToPath(new URL('../dist/',import.meta.url))
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml', '.wasm':'application/wasm', '.txt':'text/plain; charset=utf-8',
}
const allowed = new Map()
for (const item of readdirSync(root,{recursive:true,withFileTypes:true})) {
  if (!item.isFile()) continue
  const path = join(item.parentPath, item.name)
  allowed.set('/'+relative(root,path).split(sep).join('/'),path)
}
const port = Number(process.env.PORT || 3000)
const origin = 'http://127.0.0.1:'+port
const server = createServer((req,res)=>{
  if (req.method!=='GET' && req.method!=='HEAD') return res.writeHead(405).end()
  const key = req.url.split('?')[0]
  const filename = allowed.get(key==='/'?'/index.html':key)
  if(!filename) return res.writeHead(404).end()
  const file = statSync(filename,{throwIfNoEntry:false})
  if(!file?.isFile()) return res.writeHead(404).end()
  res.writeHead(200,{
    'Content-Type':types[extname(filename)] || 'application/octet-stream',
    'Content-Length':file.size,
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer',
    'Cache-Control':'no-cache',
    'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' blob: data:; font-src 'self' blob: data:; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; base-uri 'none'",
  })
  if(req.method==='HEAD') return res.end()
  createReadStream(filename).on('error',()=>res.destroy()).pipe(res)
})
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE' ? 'LocalDoc · port '+port+' is already in use.' : err.message)
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
  console.log('LocalDoc · '+origin+'  (Ctrl+C to stop)')
  if(process.argv.includes('--open')) {
    const opener = {win32:'explorer.exe',darwin:'open',linux:'xdg-open'}[process.platform]
    if(opener) spawn(opener,[origin],{stdio:'ignore',windowsHide:true}).on('error',()=>console.log(origin))
  }
})
