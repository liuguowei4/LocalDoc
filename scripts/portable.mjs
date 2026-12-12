import { build, transformWithEsbuild } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

// The two decoder workers normally load auxiliary files by URL. A file: page
// cannot fetch sibling files, so resolve only their bundled assets in memory.
// Nothing is patched on the main thread or in the normal web distribution.
function localDecoder(files) {
  const read = input => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    const key = url.pathname.replace(/^\/[A-Za-z]:\//, '/')
    if (url.protocol !== 'file:' || !Object.hasOwn(files, key)) {
      throw new Error('Missing offline asset: ' + key)
    }
    const binary = atob(files[key])
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  }
  self.fetch = async url => new Response(read(url), {
    headers: { 'Content-Type': String(url).endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' },
  })
  const load = self.importScripts.bind(self)
  self.importScripts = (...paths) => {
    for (const path of paths) {
      const url = URL.createObjectURL(new Blob([read(path)], {type: 'text/javascript'}))
      try { load(url) } finally { URL.revokeObjectURL(url) }
    }
  }
}

function installAssets(assets, decoder) {
  const urls = new Map()
  window.localDocAsset = name => {
    if (!urls.has(name)) {
      const item = assets[name]
      if (!item) throw new Error('Missing offline worker: ' + name)
      const parts = []
      if (item.files) parts.push('(' + decoder.toString() + ')(' + JSON.stringify(item.files) + ');\n')
      parts.push(item.code)
      urls.set(name, URL.createObjectURL(new Blob(parts, {type: 'text/javascript'})))
    }
    return urls.get(name)
  }
}

function decoderFiles(folder) {
  const data = {}
  for (const f of readdirSync('dist/' + folder, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || f.name === 'worker.min.js') continue
    const path = f.parentPath.replaceAll('\\', '/') + '/' + f.name
    data[path.slice(4)] = readFileSync(path).toString('base64')
  }
  return data
}

export async function buildPortable() {
  const result = await build({
    mode: 'portable',
    logLevel: 'error',
    // Chromium blocks module workers created by a file: document. Classic
    // workers with embedded scripts require neither a server nor file flags.
    worker: { format: 'iife' },
    build: {
      write: false,
      modulePreload: false,
      cssCodeSplit: false,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
    experimental: {
      renderBuiltUrl(filename, { hostType }) {
        if (hostType === 'js') return { runtime: 'window.localDocAsset(' + JSON.stringify(filename) + ')' }
      },
    },
  })
  const assets = {
    '/ocr/worker.min.js': { code: readFileSync('dist/ocr/worker.min.js', 'utf8'), files: decoderFiles('ocr') },
  }
  let main, css, html
  for (const part of result.output) {
    if (part.type === 'chunk' && part.isEntry) { main = part.code; continue }
    const source = Buffer.from(part.source ?? part.code).toString('utf8')
    if (part.fileName === 'index.html') html = source
    else if (part.fileName.endsWith('.css')) css = source
    else if (/\.m?js$/.test(part.fileName)) {
      const pdf = part.fileName.endsWith('.mjs')
      const code = pdf ? (await transformWithEsbuild(source, part.fileName, {
        format: 'iife', loader: 'js', target: 'es2022', minify: true,
        define: { 'import.meta.url': 'self.location.href' },
      })).code : source
      assets[part.fileName] = { code, files: pdf ? decoderFiles('pdfjs') : undefined }
    } else throw new Error('Unexpected portable build asset: ' + part.fileName)
  }
  if (!main || !css || !html || !Object.keys(assets).some(k => k.endsWith('.mjs'))) throw new Error('Missing portable assets')
  for (const name of Object.keys(assets)) {
    if (!main.includes(name)) throw new Error('Unreferenced worker: ' + name)
  }
  // The markup contains only trusted build outputs. Hash the exact module body
  // instead of permitting arbitrary inline scripts in the downloaded document.
  const script = ('(' + installAssets.toString() + ')(' + JSON.stringify(assets) + ',' + localDecoder.toString() + ');\n' + main)
    .replace(/\r\n?/g, '\n').replace(/<\/script/gi, '<\\/script')
  const hash = createHash('sha256').update(script).digest('base64')
  const policy = "default-src 'none'; connect-src blob:; img-src data: blob:; style-src 'unsafe-inline'; script-src 'sha256-" +
    hash + "' 'wasm-unsafe-eval' blob:; worker-src blob:; font-src data: blob:; base-uri 'none'; form-action 'none'"
  const icon = 'data:image/svg+xml;base64,' + readFileSync('dist/favicon.svg').toString('base64')
  return html.replace(/content="default-src [^"]+"/, 'content="' + policy + '"')
    .replace('/favicon.svg', icon)
    .replace(/<script type="module"[^>]*><\/script>/, '')
    .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
    .replace('<div id="root"></div>', () => '<div id="root" style="text-align:initial"><p style="padding:2rem">Opening LocalDoc… 请使用新版 Chrome 或 Edge 打开此文件。 Open this file in a recent version of Chrome or Edge.</p></div><script type="module">' + script + '</script>')
}
