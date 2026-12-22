import { describe, expect, it, vi } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { fitRaster, targetBytes } from '../src/lib/sizeTarget'
import { exportDocuments } from '../src/features/pdf/export'
import { newPages } from '../src/features/pdf/pages'
import { buildJobs } from '../src/features/images/batch'

describe('size limits', () => {
  it('uses binary units and floors fractional byte counts', () => {
    expect(targetBytes({ amount: '200', unit: 'KB' })).toBe(204800)
    expect(targetBytes({ amount: '.3', unit: 'MB' })).toBe(314572)
    for (const amount of ['', '-1', '1e2', 'abc', '0.5', '1048577']) {
      expect(targetBytes({ amount, unit: 'KB' })).toBe(0)
    }
  })

  it('invalidates cached images when the per-file limit changes', () => {
    const files = [new File(['abc'], 'one.png')]
    const key = (targetBytes?: number) => buildJobs(files, new Set(), { format: 'webp', quality: 100, targetBytes })[0].key
    expect(new Set([key(), key(1024), key(2048)]).size).toBe(3)
  })

  it('keeps full resolution and the highest fitting measured quality', async () => {
    const trial = vi.fn(async (_: number, __: number, q: number) => new Blob([new Uint8Array(q * 100)]))
    const result = await fitRaster(400, 300, 7610, 192, trial)
    expect(result).toMatchObject({ width: 400, height: 300, quality: 76 })
    expect(result.blob.size).toBe(7600)
    expect(trial.mock.calls.length).toBeLessThanOrEqual(8)
  })

  it('resizes proportionally, reports impossible limits and honors cancellation', async () => {
    const trial = async (w: number, h: number) => new Blob([new Uint8Array(w * h)])
    const result = await fitRaster(800, 400, 25000, 192, trial)
    expect(result.width).toBeLessThan(800)
    expect(Math.abs(result.width - result.height * 2)).toBeLessThanOrEqual(1)
    expect(result.blob.size).toBeLessThanOrEqual(25000)
    const impossible = await fitRaster(800, 400, 1024, 192, trial)
    expect(impossible).toMatchObject({ width: 192, height: 96 })
    expect(impossible.blob.size).toBeGreaterThan(1024)
    const signal = AbortSignal.abort()
    await expect(fitRaster(800, 400, 3000, 192, trial, signal)).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('only reuses an unchanged complete PDF within the limit', async () => {
    const doc = await PDFDocument.create()
    for (const width of [300, 400]) doc.addPage([width, 500]).drawText('Selectable')
    const bytes = await doc.save()
    const source = new File([Uint8Array.from(bytes)], 'example.pdf')
    const pages = newPages(0, 2)
    const rasterize = vi.fn(async () => { throw new Error('Should not rasterize') })
    const original = await exportDocuments([pages], () => source, rasterize, () => {}, {targetBytes: source.size})
    expect(new Uint8Array(await original.arrayBuffer())).toEqual(bytes)
    const part = await exportDocuments([[{ ...pages[0], turn: 90 }]], () => source, rasterize, () => {}, {targetBytes: 1024 ** 2})
    const parsed = await PDFDocument.load(await part.arrayBuffer())
    expect(parsed.getPageCount()).toBe(1)
    expect(parsed.getPage(0).getRotation().angle).toBe(90)
    expect(rasterize).not.toHaveBeenCalled()
  })
})
