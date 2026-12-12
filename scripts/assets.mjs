import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
for (const dir of ['public/ocr/lang', 'public/ocr/core', 'public/pdfjs']) {
  mkdirSync(dir, { recursive: true })
}
const core = 'node_modules/tesseract.js-core'
// LSTM-only bundles embed WASM. Both SIMD and baseline devices work offline.
for (const file of ['tesseract-core-simd-lstm.wasm.js', 'tesseract-core-lstm.wasm.js']) {
  copyFileSync(`${core}/${file}`, `public/ocr/core/${file}`)
}
for (const lang of ['chi_sim', 'eng']) {
  const data = `node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`
  copyFileSync(data, `public/ocr/lang/${lang}.traineddata.gz`)
}
copyFileSync('node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js')
for (const dir of ['cmaps', 'standard_fonts', 'wasm']) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true })
}

const notices = ['LocalDoc · third-party software', 'PDF.js font and codec license files are included under /pdfjs/.']
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
for (const [path, meta] of Object.entries(lock.packages)) {
  if (!path || meta.dev || !existsSync(path)) continue
  const name = path.split('node_modules/').at(-1)
  notices.push('--- '+name+' '+meta.version+' · '+(meta.license ?? 'see package')+' ---')
  for (const file of readdirSync(path,{withFileTypes:true})) {
    if (file.isFile() && /^(licen[cs]e|notice|copyright)([-.].*)?$/i.test(file.name)) {
      notices.push(readFileSync(path+'/'+file.name,'utf8'))
    }
  }
}
writeFileSync('public/third-party.txt', notices.join('\n\n'))
