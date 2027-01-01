import { chromium, expect } from '@playwright/test'
import { unzipSync } from 'fflate'
import { PDFDocument, PDFName, StandardFonts, rgb } from 'pdf-lib'
import pngjs from 'pngjs'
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
  assert.equal(await page.locator('.home-grid button').count(),7)
  await nav('PDF Merge & Split')
  await sample()
  await page.waitForFunction(() => [...document.querySelectorAll('article img')].filter(el => el.naturalWidth).length === 6)
  await button('Flip page 1 horizontally').click()
  await selected('Flip page 1 horizontally')
  await button('Split by range').click()
  await page.getByRole('textbox', {name:'Page ranges'}).fill('1-3,4+6')
  const pdfs = Object.values(unzipSync(await download('Export ZIP (2)')))
  assert.equal(pdfs.length,2)
  assert.ok(pdfs.every(bytes => Buffer.from(bytes).toString('ascii',0,5) === '%PDF-'))
  await button('Clear').click()
  // An unflipped invoice with a stamp that only appears in print (Print + NoView).
  const invoice = await PDFDocument.create()
  const sheet = invoice.addPage([400,300])
  sheet.drawText('1.234,56 €',{x:40,y:180,size:24})
  const appearance = invoice.context.register(invoice.context.flateStream('0 0 1 rg 0 0 40 20 re f',{
    Type:'XObject',Subtype:'Form',BBox:[0,0,40,20],
  }))
  sheet.node.set(PDFName.of('Annots'),invoice.context.obj([
    {Type:'Annot',Subtype:'Stamp',F:36,Rect:[20,20,60,40],AP:{N:appearance}},
  ]))
  const invoiceFile = {name:'invoice.pdf',mimeType:'application/pdf',buffer:Buffer.from(await invoice.save())}
  await page.locator('input[type=file]').setInputFiles(invoiceFile)
  await page.getByRole('switch',{name:'Compress PDF',exact:true}).click()
  await button('Export merged PDF').click()
  const warning = page.getByRole('dialog',{name:'Check print-only content'})
  await expect(warning).toContainText('invoice.pdf')
  await expect(warning).toContainText('Print-only content detected')
  await warning.getByRole('button',{name:'Back'}).click()
  await expect(warning).toBeHidden()
  console.log('PDF thumbnails, horizontal flip, ZIP and print-only stamp warning passed')
  await nav('Image & PDF Compressor')
  await selected('Image compression')
  await sample()
  await page.getByText('Processed 3 / 3').waitFor()
  const edge = page.getByRole('combobox',{name:'Max long edge'})
  await expect(edge).toHaveValue('0')
  await edge.selectOption('1280')
  const resized = Object.values(unzipSync(await download('Download ZIP')))
  assert.equal(resized.length,3)
  for (const image of resized) {
    const size = await page.evaluate(async bytes => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(bytes)]))
      const dimensions = [bmp.width, bmp.height]
      bmp.close()
      return dimensions
    }, Array.from(image))
    assert.deepEqual(size,[1280,853])
  }
  await page.getByRole('switch',{name:'Target size',exact:true}).click()
  await expect(edge).toBeHidden()
  await button('100 KB').click()
  const images=Object.values(unzipSync(await download('Download ZIP')))
  assert.equal(images.length,3)
  assert.ok(images.every(file=>file.byteLength<=100*1024))
  console.log('Image compression and ZIP passed · bytes:', images.map(file=>file.byteLength))
  await nav('Smart Redaction')
  await expect(page.locator('.mode-switch')).toHaveCount(0)
  await sample()
  await page.getByText('5 marked', {exact:true}).waitFor()
  const redactFormat = page.getByRole('combobox',{name:'Export format',exact:true})
  await expect(redactFormat).toHaveValue('pdf')
  assert.equal((await download('Export redacted PDF')).toString('ascii',0,5),'%PDF-')
  await button('Close file').click()
  await page.locator('input[type=file]').setInputFiles(invoiceFile)
  await expect(page.getByRole('button',{name:/Remove mask · Amount/})).toHaveCount(1)
  await button('Close file').click()
  console.log('Redacted PDF and European euro amount detection passed')
  // #24: "NO" can mean a phone label or a Norwegian bank account.
  const contacts = await PDFDocument.create()
  const courier = await contacts.embedFont(StandardFonts.Courier)
  const fields = [
    ['PHONE NO ', '86 13800138000', 'phone'],
    ['TEL: ', '13900139000', 'phone'],
    ['MOBILE NO ', '86-138-0013-8000', 'phone'],
    ['IBAN ', 'NO93 8601 1117 947', 'card'],
    ['Card NO1 ', '1234 5678 9012 3456', 'card'],
    ['DK01 ', '991234 20000101 111X', 'identity'],
    ['', 'de89370400440532013000', 'card'],
    ['', 'gB29 nWbK 6016 1331 9268 19', 'card'],
    ['', 'no86 1503 1234 567', 'card'],
  ]
  const contactPage = contacts.addPage([440,44*fields.length+36])
  const baseline = i => contactPage.getHeight()-40-44*i
  fields.forEach(([label,value],i) => contactPage.drawText(label+value,{
    x:30,y:baseline(i),size:20,font:courier,color:rgb(0,0,1),
  }))
  await page.locator('input[type=file]').setInputFiles({
    name:'contacts.pdf',mimeType:'application/pdf',buffer:Buffer.from(await contacts.save()),
  })
  await expect(page.getByRole('button',{name:/Remove mask · Mobile number/})).toHaveCount(3)
  await expect(page.getByRole('button',{name:/Remove mask · National ID/})).toHaveCount(1)
  const cardMasks = page.getByRole('button',{name:/Remove mask · Bank card number/})
  const cards = page.getByRole('checkbox',{name:'Bank card number',exact:true})
  const cardCount = fields.filter(([, , kind]) => kind === 'card').length
  await redactFormat.selectOption('png')
  for (const enabled of [true,false]) {
    await cards.setChecked(enabled)
    await expect(cardMasks).toHaveCount(enabled ? cardCount : 0)
    const png = pngjs.PNG.sync.read(await download('Export redacted PNG'))
    const scale = png.width / contactPage.getWidth()
    fields.forEach(([label,value,kind],i) => {
      // Across the entire number, including its suffix, blue is 255 on text and paper, 0 under a mask.
      const y = png.height - Math.round((baseline(i)+7)*scale)
      const left = 30+courier.widthOfTextAtSize(label,20)
      const right = left+courier.widthOfTextAtSize(value,20)
      const blue = !enabled && kind==='card' ? 255 : 0
      for (let x=Math.ceil((left+1)*scale); x<(right-1)*scale; x++) {
        assert.equal(png.data[4*(y*png.width+x)+2],blue,'Unexpected mask for '+label+'with cards enabled = '+enabled)
      }
    })
  }
  await cards.check()
  await button('Close file').click()
  console.log('IBAN, phone filtering and full card and ID coverage passed in offline PNG exports')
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
  await expect(redactFormat).toHaveValue('pdf')
  console.log('OCR with bundled language data passed')
  await button('Close file').click()
  const contract = await PDFDocument.create()
  contract.setAuthor('OfflineUser')
  const pageHeights = [120,180]
  for (const height of pageHeights) {
    contract.addPage([300,height]).drawText('13800138000',{x:30,y:50,size:20,color:rgb(0,0,1)})
  }
  const contractFile = {name:'contract.pdf',mimeType:'application/pdf',buffer:Buffer.from(await contract.save())}
  await page.locator('input[type=file]').setInputFiles(contractFile)
  await page.getByText('2 marked',{exact:true}).waitFor()
  await button('Next page').click()
  await redactFormat.selectOption('pdf-current')
  const redacted = await PDFDocument.load(await download('Export redacted PDF'))
  assert.deepEqual(redacted.getPages().map(p=>p.getSize()),[{width:300,height:180}])
  await redactFormat.selectOption('png-all')
  const masked = unzipSync(await download('Download ZIP'))
  assert.deepEqual(Object.keys(masked),['LocalDoc-001-p001.png','LocalDoc-001-p002.png'])
  for (const [i, data] of Object.values(masked).entries()) {
    const png = pngjs.PNG.sync.read(Buffer.from(data))
    assert.deepEqual([png.width,png.height],[600,pageHeights[i]*2])
    // Blue text on white can only turn solid black when the correct page's mask is applied.
    const start = ((png.height-2*60)*png.width+2*40)*4
    const stripe = png.data.subarray(start,start+160*4)
    assert.ok(stripe.every((v,j)=>v===(j%4===3?255:0)), 'Missing redaction on page '+(i+1))
  }
  console.log('Redacted current-page PDF and numbered PNG archive with page-specific masks passed')
  await expect(page.locator('.privacy-queue')).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles([
    {name:'screenshot.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')},
  ])
  await expect(page.locator('.privacy-row[data-state=done]')).toHaveCount(2,{timeout:60000})
  await expect(page.locator('.metadata-tag[data-flag=author]')).toHaveText('Author')
  const audit=(await download('Check report · TXT')).toString('utf8')
  assert.match(audit,/Mobile number/)
  assert.match(audit,/Author/)
  assert.doesNotMatch(audit,/OfflineUser|13800138000|contract\.pdf|screenshot\.png/)
  await button('Export ZIP').click()
  const cleanFiles=unzipSync(await download('Confirm export'))
  assert.deepEqual(Object.keys(cleanFiles),['LocalDoc-001.pdf','LocalDoc-002.png'])
  const cleanPdf=await PDFDocument.load(cleanFiles['LocalDoc-001.pdf'],{updateMetadata:false})
  assert.equal(cleanPdf.context.trailerInfo.Info,undefined)
  assert.equal(cleanPdf.getPageCount(),2)
  assert.equal(pngjs.PNG.sync.read(Buffer.from(cleanFiles['LocalDoc-002.png'])).width,1100)
  await button('Remove file 2').click()
  await expect(page.locator('.privacy-queue')).toHaveCount(0)
  await expect(redactFormat).toHaveValue('png-all')
  await expect(page.getByRole('combobox',{name:'Review page'})).toHaveValue('1')
  console.log('Offline adaptive redaction, anonymous report, mixed export and single-file state restoration passed')
  await nav('Image & PDF Compressor')
  await selected('Image compression')
  await button('PDF compression').click()
  await selected('PDF compression')
  await sample()
  await button('100 KB').click()
  await page.getByRole('spinbutton',{name:'Size limit'}).fill('1')
  await button('Export compressed PDF').click()
  const overage = page.getByRole('alert').filter({hasText:/[1-9]\d* bytes? over the limit\. Nothing was exported\./})
  await expect(overage).toBeVisible({timeout:30000})
  await button('200 KB').click()
  await expect(overage).toHaveCount(0)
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
  await nav('Image & PDF Watermark')
  await sample()
  await button('Rental').click()
  const wmFormat = page.getByRole('combobox',{name:'Export format',exact:true})
  await expect(wmFormat).toHaveValue('pdf')
  assert.equal((await download('Export watermarked PDF')).toString('ascii',0,5),'%PDF-')
  await button('Close file').click()
  const originalPng = Buffer.from(bytes,'base64')
  const width = originalPng.readUInt32BE(16), height = originalPng.readUInt32BE(20)
  await page.locator('input[type=file]').setInputFiles({name:'watermark.png',mimeType:'image/png',buffer:originalPng})
  await expect(wmFormat).toHaveValue('pdf')
  await expect(button('Export watermarked PDF')).toBeEnabled()
  const markedPdf = await PDFDocument.load(await download('Export watermarked PDF'))
  assert.deepEqual(markedPdf.getPages().map(p=>p.getSize()),[{width:width*.75,height:height*.75}])
  await wmFormat.selectOption('png')
  await expect(button('Export watermarked PNG')).toBeEnabled()
  const markedPng = await download('Export watermarked PNG')
  assert.equal(markedPng.toString('ascii',1,4),'PNG')
  assert.deepEqual([markedPng.readUInt32BE(16),markedPng.readUInt32BE(20)],[width,height])
  console.log('Watermarked image exported directly as both one-page PDF and PNG')
  await button('Close file').click()
  await page.locator('input[type=file]').setInputFiles({name:'pages.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdfs[0])})
  await expect(wmFormat).toHaveValue('pdf')
  await button('Next page').click()
  await wmFormat.selectOption('pdf-current')
  const currentPdf = await PDFDocument.load(await download('Export watermarked PDF'))
  assert.equal(currentPdf.getPageCount(),1)
  await wmFormat.selectOption('png-all')
  const pages = unzipSync(await download('Download ZIP'))
  assert.deepEqual(Object.keys(pages),['pages-watermarked-p001.png','pages-watermarked-p002.png','pages-watermarked-p003.png'])
  assert.ok(Object.values(pages).every(data=>Buffer.from(data).toString('ascii',1,4)==='PNG'))
  console.log('Watermarked current-page PDF and numbered all-page PNG archive passed')
  await nav('Extract Text (OCR)')
  await sample()
  const result=page.getByRole('textbox',{name:'Extracted text'})
  await result.waitFor({timeout:45000})
  await expect(page.getByText('tessdata_fast 88169441')).toBeVisible()
  await button('Export TXT').click({trial:true,timeout:45000})
  assert.match((await download('Export TXT')).toString('utf8'),/13800138000/)
  console.log('Target PDF compression, both conversions, watermarks and OCR text export passed')
  // Reuse the two 11-digit PDF text layers without a second image recognition pass.
  await button('Close file').click()
  await page.locator('input[type=file]').setInputFiles(contractFile)
  await expect(page.getByText('Total: 22 characters',{exact:true})).toBeVisible()
  await result.fill('文😀')
  await expect(page.getByText('Page: 2 characters',{exact:true})).toBeVisible()
  const editedTotal = page.getByText('Total: 13 characters',{exact:true})
  await expect(editedTotal).toBeVisible()
  await button('Next page').click()
  await expect(result).toHaveValue('13800138000')
  await expect(editedTotal).toBeVisible()
  console.log('Multi-page OCR totals after Unicode edits and page navigation passed')
  await nav('Image & PDF Compare')
  await sample()
  await expect(page.locator('.change-item')).toHaveCount(5)
  await button('Mark as reviewed · 1').click()
  const report=(await download('Export TXT')).toString('utf8')
  assert.match(report,/USD 12,500/)
  assert.match(report,/USD 18,500/)
  assert.match(report,/Amount · Reviewed/)
  assert.match(report,/Percentage · Pending/)
  const reportPdf = await PDFDocument.load(await download('Export PDF report'))
  assert.equal(reportPdf.getTitle(),'LocalDoc · Text comparison report')
  assert.ok(reportPdf.getPageCount() >= 1)
  await button('Visual changes').click()
  await expect(page.locator('.visual-finding')).toHaveCount(2)
  await expect(page.getByText(/Changed pixels on these pages/)).toBeVisible()
  await button('Clear').click()
  await button('Discard and continue').click()
  await page.locator('.language-switch').click()
  await button('试用示例').click()
  const chinese=(await download('导出 TXT')).toString('utf8')
  assert.match(chinese,/人民币12,500元/)
  assert.match(chinese,/甲方不得向第三方转让使用权/)
  assert.equal((await PDFDocument.load(await download('导出 PDF 报告'))).getTitle(),'LocalDoc · 文字对比报告')
  await page.locator('.language-switch').click()
  console.log('Contract highlights, review, PDF/TXT reports and all-page visual comparison passed')
  await nav('History')
  await page.getByText('Project plan.pdf',{exact:false}).first().waitFor()
  const csv = async () => (await download('Export CSV')).toString('utf8')
  const all = await csv()
  assert.ok(all.startsWith('\uFEFFtime_utc,tool,files,input_bytes,output_bytes,saved_bytes\r\n'))
  assert.doesNotMatch(all,/Project plan|\.pdf|\.png/i)
  await page.getByRole('combobox',{name:'Filter by tool'}).selectOption('compress')
  const filtered = await csv()
  assert.ok(filtered.length < all.length && filtered.includes(',images,'))
  await page.getByRole('searchbox').fill('does-not-exist')
  await expect(button('Export CSV')).toBeDisabled()
  await button('Reset filters').press('Enter')
  assert.equal(await csv(),all)
  console.log('Offline image resizing, exact PDF overage, filename-free CSV and filter reset passed')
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
