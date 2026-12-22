import { chromium, expect } from '@playwright/test'
import { unzipSync } from 'fflate'
import { readFileSync, writeFileSync, mkdtempSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const file = resolve(process.argv[2] ?? 'releases/LocalDoc-Portable.zip')
const temp = mkdtempSync(join(tmpdir(), 'LocalDoc 离线 '))
const entry = join(temp, 'LocalDoc.html')
const errors = []
let browser
try {
  // Use a fresh browser profile. The single HTML file must work by itself.
  const data = readFileSync(file)
  writeFileSync(entry, file.endsWith('.html') ? data : unzipSync(data)['LocalDoc.html'])
  browser = await chromium.launch({ channel: process.env.LOCALDOC_BROWSER || (process.platform === 'win32' ? 'chrome' : undefined) })
  const ctx = await browser.newContext({ locale: 'en-US', offline: true })
  const page = await ctx.newPage()
  page.setDefaultTimeout(16000)
  ctx.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 350)) })
  const button = name => page.getByRole('button', {name,exact:true})
  const nav = name => page.getByRole('navigation').getByText(name,{exact:true}).click()
  const sample = () => button('Try sample').click()
  const selected = name => expect(button(name)).toHaveAttribute('aria-pressed','true')
  async function download(label) {
    const ready = page.waitForEvent('download')
    await button(label).click()
    const file = await ready
    return readFileSync(await file.path())
  }
  await page.goto(pathToFileURL(entry).href)
  await page.getByRole('heading',{name:'Document toolkit'}).waitFor()
  const {version} = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  await expect(page.getByText('v'+version,{exact:true})).toBeVisible()
  assert.equal(await page.locator('.home-grid button').count(),6)
  await nav('PDF Merge & Split')
  await sample()
  await page.waitForFunction(() => [...document.querySelectorAll('article img')].filter(el => el.naturalWidth).length === 6)
  await button('Split by range').click()
  await page.getByRole('textbox', {name:'Page ranges'}).fill('1-3,4+6')
  const pdfs = Object.values(unzipSync(await download('Export ZIP (2)')))
  assert.equal(pdfs.length,2)
  assert.ok(pdfs.every(bytes => Buffer.from(bytes).toString('ascii',0,5) === '%PDF-'))
  console.log('PDF thumbnails and ZIP passed')
  await nav('Image & PDF Compressor')
  await selected('Image compression')
  await sample()
  await page.getByText('Processed 3 / 3').waitFor()
  await page.getByRole('switch',{name:'Target size',exact:true}).click()
  await button('100 KB').click()
  const images=Object.values(unzipSync(await download('Download ZIP')))
  assert.equal(images.length,3)
  assert.ok(images.every(file=>file.byteLength<=100*1024))
  console.log('Image compression and ZIP passed · bytes:', images.map(file=>file.byteLength))
  await nav('Smart Redaction')
  await sample()
  await page.getByText('5 marked', {exact:true}).waitFor()
  assert.equal((await download('Export redacted PDF')).toString('ascii',0,5),'%PDF-')
  console.log('Redacted PDF passed')
  const bytes = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width=1100;canvas.height=160
    const c=canvas.getContext('2d')
    c.fillStyle='white';c.fillRect(0,0,1100,160)
    c.font='60px Arial';c.fillStyle='black';c.fillText('13800138000',50,105)
    return canvas.toDataURL().split(',')[1]
  })
  await page.locator('input[type=file]').setInputFiles({name:'scan.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')})
  await page.getByText('1 marked',{exact:true}).waitFor({timeout:45000})
  console.log('OCR with bundled language data passed')
  await nav('Image & PDF Compressor')
  await selected('Image compression')
  await button('PDF compression').click()
  await selected('PDF compression')
  await sample()
  await button('200 KB').click()
  const packed = await download('Export compressed PDF')
  assert.ok(packed.length <= 200 * 1024 && packed.toString('ascii',0,5)==='%PDF-')
  console.log('Compressed sample PDF · bytes:',packed.length)
  await page.locator('input[type=file]').setInputFiles(pdfs.map(bytes=>({
    name:'Report.pdf', mimeType:'application/pdf', buffer:Buffer.from(bytes),
  })))
  await selected('Separate PDFs')
  const separate = unzipSync(await download('Export ZIP (3)'))
  assert.deepEqual(Object.keys(separate),['Landscape.pdf','Report.pdf','Report (2).pdf'])
  for (const pdf of Object.values(separate)) {
    assert.ok(pdf.length <= 200 * 1024 && Buffer.from(pdf).toString('ascii',0,5)==='%PDF-')
  }
  console.log('Batch PDF compression, duplicate names and individual limits passed')
  await button('Image compression').click()
  await expect(button('100 KB')).toHaveAttribute('aria-pressed','true')
  await nav('Image & PDF Converter')
  await selected('Images to PDF')
  await sample()
  assert.equal((await download('Export PDF')).toString('ascii',0,5),'%PDF-')
  await button('PDF to Images').click()
  await selected('PDF to Images')
  await sample()
  const shots=Object.values(unzipSync(await download('Download ZIP')))
  assert.equal(shots.length,3)
  assert.ok(shots.every(data=>Buffer.from(data).toString('ascii',1,4)==='PNG'))
  await button('Images to PDF').click()
  await expect(button('Export PDF')).toBeEnabled()
  console.log('Grouped conversion and compression modes retained their work offline')
  await nav('Watermark')
  await sample()
  await button('Rental').click()
  assert.equal((await download('Export watermarked PDF')).toString('ascii',0,5),'%PDF-')
  await nav('Extract Text (OCR)')
  await sample()
  const result=page.getByRole('textbox',{name:'Extracted text'})
  await result.waitFor({timeout:45000})
  await button('Export TXT').click({trial:true,timeout:45000})
  assert.match((await download('Export TXT')).toString('utf8'),/13800138000/)
  console.log('Target PDF compression, both conversions, watermarks and OCR text export passed')
  await nav('History')
  await page.getByText('Project plan.pdf',{exact:false}).first().waitFor()
  await page.locator('.language-switch').click()
  await page.reload()
  await page.getByRole('heading',{name:'历史记录'}).waitFor()
  assert.deepEqual(errors,[])
  console.log('History and language preference passed. No network requests.')
} catch (e) {
  const page = browser?.contexts()[0]?.pages()[0]
  console.error(errors.slice(0,10), (await page?.locator('body').innerText().catch(()=>''))?.slice(0,1200))
  throw e
} finally {
  await browser?.close()
  rmSync(entry, {force:true})
  rmdirSync(temp)
}
