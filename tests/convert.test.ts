import { describe, expect, it } from 'vitest'
import { outputStem, placeImage, selectPages } from '../src/features/convert/conversion'

describe('image / PDF conversion', () => {
  it('interprets ranges as a selection of source pages without duplicates', () => {
    expect(selectPages(3, '')).toEqual([0, 1, 2])
    expect(selectPages(8, '８，1-2、5+6至8')).toEqual([0, 1, 4, 5, 6, 7])
    for (const invalid of ['-1', '0', '3-2', '1,,2', '4', '1-4', '2.5', '1-', 'O']) {
      expect(selectPages(3, invalid)).toEqual([])
    }
  })
  it('centers each photo with uniform scaling and margins', () => {
    const page = placeImage(800, 400, { paper: 'A4', orientation: 'auto', margin: 10 })
    expect(page.width).toBe(841.89)
    expect(page.image.x).toBeCloseTo(72 / 2.54)
    expect(page.image.height).toBeCloseTo(page.image.width / 2)
    expect(page.image.y * 2 + page.image.height).toBeCloseTo(page.height)
    const portrait = placeImage(400, 600, { paper: 'Letter', orientation: 'landscape', margin: 0 })
    expect(portrait.width).toBe(792)
    expect(portrait.image.height).toBeCloseTo(612)
  })
  it('respects native aspect and the PDF page limit', () => {
    const fit = { paper: 'image', orientation: 'auto', margin: 0 } as const
    expect(placeImage(600, 400, fit)).toMatchObject({ width: 450, height: 300, image: { x: 0, y: 0 } })
    expect(placeImage(100, 32000, fit).height).toBeLessThanOrEqual(14_400)
  })
  it('keeps export stems safe for ZIP entries and Windows', () => {
    expect(outputStem('..\\foo/zip.pdf')).toBe('_foo_zip')
    expect(outputStem('CON.jpg')).toBe('_CON')
    expect(outputStem('..pdf')).toBe('LocalDoc')
    expect(outputStem('年度?计划.PDF')).toBe('年度_计划')
  })
})
