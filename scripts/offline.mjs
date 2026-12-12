import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'

const files = readdirSync('dist', {recursive: true, withFileTypes: true})
  .filter(file => file.isFile() && file.name !== 'sw.js')
  .map(file => join(file.parentPath,file.name).split(sep).join('/').slice(4))
  .sort()
const hash = createHash('sha256')
for (const file of files) hash.update(file).update(readFileSync('dist'+file))
const cacheName = 'localdoc-static-'+hash.digest('hex').slice(0,20)
const source = readFileSync('scripts/offline-worker.js','utf8')
writeFileSync('dist/sw.js', 'const CACHE = '+JSON.stringify(cacheName)+';\nconst FILES = '+JSON.stringify(files)+';\n'+source)
console.log('LocalDoc offline bundle · '+files.length+' static assets')
