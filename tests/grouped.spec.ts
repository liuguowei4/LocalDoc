import { expect, test, type Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'

async function samplePdf() {
  const pdf = await PDFDocument.create()
  pdf.addPage([320, 240]).drawText('Page one', { x: 30, y: 100 })
  pdf.addPage([240, 320]).drawText('Page two', { x: 30, y: 100 })
  return Buffer.from(await pdf.save())
}

async function drop(page: Page, kind: 'image' | 'pdf' | 'mixed' | 'twoPdfs') {
  const pdf = kind === 'image' ? [] : Array.from(await samplePdf())
  await page.getByRole('main').evaluate(async (target, { kind, pdf }) => {
    const files = new DataTransfer()
    if (kind !== 'image') {
      for (const name of kind==='twoPdfs'?['one.pdf','two.pdf']:['pages.pdf']) {
        files.items.add(new File([Uint8Array.from(pdf)], name, { type: 'application/pdf' }))
      }
    }
    if (kind === 'image' || kind === 'mixed') {
      const canvas = document.createElement('canvas')
      canvas.getContext('2d')!.fillRect(0, 0, 80, 80)
      const image = await new Promise<Blob>(done => canvas.toBlob(blob => done(blob!)))
      files.items.add(new File([image], 'photo.png', { type: 'image/png' }))
    }
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: files }))
  }, { kind, pdf })
}

test('首页拒绝混合拖放，仅为多份 PDF 推荐支持批量处理的模式', async ({ page }) => {
  await page.goto('/')
  await drop(page, 'mixed')
  await expect(page.getByText('请分开添加 PDF 和图片。', {exact:true})).toBeVisible()
  await page.keyboard.press('Escape')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCount(0)
  await drop(page, 'twoPdfs')
  const options = dialog.getByRole('group').getByRole('button')
  await expect(options).toHaveCount(2)
  await expect(options.filter({hasText: 'PDF 合并与拆分'})).toHaveCount(1)
  await options.filter({hasText: '图片与 PDF 压缩'}).click()
  await expect(page.getByRole('button', {name:'PDF 压缩',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('article')).toHaveCount(4)
})

test('互转按拖入格式选择方向，混合输入不覆盖编辑，最近使用只显示一次', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const selected = (name: string) => expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  const title = '图片与 PDF 互转'
  await page.locator('.home-grid').getByText(title, { exact: true }).click()
  await selected('图片转 PDF')
  await drop(page, 'pdf')
  await selected('PDF 转图片')
  const range = page.getByRole('textbox', { name: '页码范围' })
  await range.fill('2')
  await expect(button('下载当前页')).toBeEnabled()

  await drop(page, 'image')
  await selected('图片转 PDF')
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('combobox', { name: '页边距' }).selectOption('0')
  await drop(page, 'mixed')
  await expect(page.getByText('请分开添加 PDF 和图片。', {exact:true})).toBeVisible()
  await selected('图片转 PDF')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: '页边距' })).toHaveValue('0')

  await drop(page, 'pdf')
  await expect(page.getByRole('dialog')).toContainText('替换已编辑的文件')
  await button('取消').click()
  await selected('图片转 PDF')
  await button('PDF 转图片').click()
  await expect(range).toHaveValue('2')
  await drop(page, 'twoPdfs')
  await expect(page.getByText('PDF 转图片每次只能添加一个 PDF。',{exact:true})).toBeVisible()
  await expect(range).toHaveValue('2')
  await page.getByRole('navigation').getByText('工具首页').click()
  const recent = page.locator('.recent-tools').getByRole('button')
  await expect(recent).toHaveCount(1)
  await expect(recent).toHaveText(title)
  await recent.click()
  await selected('PDF 转图片')
  await expect(range).toHaveValue('2')
  await button('图片转 PDF').click()
  await drop(page, 'pdf')
  await button('确认替换').click()
  await selected('PDF 转图片')
  await expect(range).toHaveValue('')
})

test('压缩按输入类型切换、独立保留各自限额，历史按合并后的工具筛选', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const limit = page.getByRole('spinbutton', { name: '目标大小' })
  const download = async (label: string) => {
    const [file] = await Promise.all([page.waitForEvent('download'), button(label).click()])
    expect(await file.failure()).toBeNull()
  }
  await nav.getByText('图片与 PDF 压缩').click()
  await expect(button('图片压缩')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('input[type=file]').setInputFiles({
    name: 'scan.pdf', mimeType: 'application/pdf', buffer: await samplePdf(),
  })
  await expect(button('PDF 压缩')).toHaveAttribute('aria-pressed', 'true')
  await button('500 KB').click()
  await drop(page, 'image')
  await expect(button('图片压缩')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('switch', { name: '指定大小' }).click()
  await button('100 KB').click()
  await download('打包下载 ZIP')
  await button('PDF 压缩').click()
  await expect(limit).toHaveValue('500')
  await download('导出压缩 PDF')
  await nav.getByText('工具首页').click()
  await nav.getByText('图片与 PDF 压缩').click()
  await expect(button('PDF 压缩')).toHaveAttribute('aria-pressed', 'true')
  await button('图片压缩').click()
  await expect(limit).toHaveValue('100')

  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox').fill('PDF 转图片')
  await dialog.getByRole('option').filter({ hasText: '图片与 PDF 互转' }).click()
  await expect(button('PDF 转图片')).toHaveAttribute('aria-pressed', 'true')
  await drop(page, 'pdf')
  await download('下载当前页')
  await drop(page, 'image')
  await download('导出 PDF')
  await nav.getByText('历史记录').click()
  const select = page.getByRole('combobox', { name: '按工具筛选' })
  await expect(select.locator('option')).toHaveCount(7)
  const entries = page.getByRole('main').getByRole('paragraph').filter({ hasText: ' · ' })
  await select.selectOption('convert')
  await expect(entries).toHaveCount(2)
  for (const mode of ['图片转 PDF', 'PDF 转图片']) await expect(entries.filter({hasText:mode})).toHaveCount(1)
  await select.selectOption('compress')
  await expect(entries).toHaveCount(2)
  for (const mode of ['图片压缩与转换', 'PDF 压缩']) await expect(entries.filter({hasText:mode})).toHaveCount(1)
  await page.goto('/')
  await page.reload()
  await page.locator('.recent-tools').getByText('图片与 PDF 压缩').click()
  await expect(button('PDF 压缩')).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('article')).toHaveCount(0)
})
