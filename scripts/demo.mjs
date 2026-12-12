import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import { createRequire } from 'node:module'

const require=createRequire(import.meta.url)
const {PNG}=require('pngjs')
const {GIFEncoder,quantize,applyPalette}=require('gifenc')
const files=readdirSync('test-results',{recursive:true})
  .filter(f=>/^demo-\d\.png$/.test(basename(f))).sort()
if(files.length!==6) throw new Error('Run npm run test:e2e before generating the preview.')
const gif=GIFEncoder()
for(const file of files){
  const png=PNG.sync.read(readFileSync(join('test-results',file)))
  const pixels=new Uint8ClampedArray(png.data)
  const palette=quantize(pixels,256)
  gif.writeFrame(applyPalette(pixels,palette),png.width,png.height,{palette,delay:2100,repeat:0})
}
gif.finish()
mkdirSync('docs',{recursive:true})
writeFileSync('docs/demo.gif',gif.bytes())
