import { describe, expect, it } from 'vitest'
import { degrees, PDFDocument } from 'pdf-lib'
import { unzipSync } from 'fflate'
import { editPages, newPages, planExport } from '../src/features/pdf/pages'
import { exportDocuments } from '../src/features/pdf/export'

describe('PDF page editing', () => {
  const pages = newPages(0, 6)
  it('keeps edited pages in their original files even after interleaving sources', () => {
    const [a, b, c] = newPages(0, 3)
    const [d, e] = newPages(2, 2)
    const turned = { ...c, turn: 90 }
    const edited = [e, turned, d, a]
    expect(planExport(edited, 'bySource', '').groups).toEqual([[turned, a], [e, d]])
    expect(planExport(edited, 'merge', '').groups).toEqual([edited])
    expect(planExport([b], 'bySource', '').groups).toEqual([[b]])
    expect(planExport([], 'bySource', '').error).toBeTruthy()
  })

  it('applies ranges to the current order and handles Chinese punctuation', () => {
    const reversed = [...pages].reverse()
    const { groups } = planExport(reversed, 'ranges', '１–２＋４， 3；5至6')
    expect(groups.map((group) => group.map((page) => page.index))).toEqual([[5, 4, 2], [3], [1, 0]])
    expect(planExport(pages, 'single', '').groups).toHaveLength(6)
  })

  it.each(['', '2-1', '2.0', '1,,2', '1+', '0', '-1', '1-7', '99999999999'])(
    'rejects invalid selection "%s"', (range) => {
      expect(planExport(pages, 'ranges', range).error).toBeTruthy()
    },
  )

  it('undo only reverses edits, preserving appended files', () => {
    const moved = editPages({ pages, undo: [] }, { type: 'move', from: '0:0', to: '0:5' })
    const rotated = editPages(moved, { type: 'rotate', id: '0:0' })
    const deleted = editPages(rotated, { type: 'delete', id: '0:1' })
    const added = editPages(deleted, { type: 'append', pages: newPages(1, 1) })
    const restored = editPages(added, { type: 'undo' })
    expect(added.pages).toHaveLength(6)
    expect(restored.pages[5]).toMatchObject({ id: '0:0', turn: 90 })
    expect(restored.pages[6].id).toBe('1:0')
    expect(pages[0].turn).toBe(0)
  })
})

async function source(widths: number[]) {
  const original = await PDFDocument.create()
  for (const width of widths) {
    original.addPage([width, 600]).setRotation(degrees(90))
  }
  return new File([Uint8Array.from(await original.save())], 'example.pdf')
}

describe('real PDF export', () => {
  it('preserves separate documents under safe, unique archive names', async () => {
    const names = ['a.pdf', 'A.PDF', 'a (2).pdf', '../合同.pdf', 'NUL.pdf', 'café.pdf', 'cafe\u0301.pdf']
    const files = await Promise.all(names.map(async (name, i) => new File([await source([100 + i])], name)))
    const { groups } = planExport(files.flatMap((_, i) => newPages(i, 1)), 'bySource', '')
    const zip = await exportDocuments(groups, i => files[i], undefined, () => {}, {
      mode: 'bySource', targetBytes: 100 * 1024,
    })
    const content = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    expect(Object.keys(content)).toEqual([
      'a.pdf', 'A (2).pdf', 'a (2) (2).pdf', '_合同.pdf', '_NUL.pdf', 'café.pdf', 'café (2).pdf',
    ])
    for (const [i, data] of Object.values(content).entries()) {
      expect(data).toEqual(new Uint8Array(await files[i].arrayBuffer()))
    }
  })

  it('interleaves sources, retaining page dimensions and original rotations', async () => {
    const files = [await source([100, 200]), await source([300])]
    const [a, b] = newPages(0, 2)
    const [c] = newPages(1, 1)
    const blob = await exportDocuments([[b, { ...c, turn: 270 }, a]], (i) => files[i], undefined, () => {})
    expect(blob.type).toBe('application/pdf')
    const output = await PDFDocument.load(await blob.arrayBuffer())
    expect(output.getPages().map((page) => [page.getWidth(), page.getRotation().angle])).toEqual([
      [200, 90], [300, 0], [100, 90],
    ])
  })

  it('zips each split document with the requested page counts', async () => {
    const file = await source([100, 200, 300])
    const pages = newPages(0, 3)
    const { groups } = planExport(pages, 'ranges', '3+1,2')
    const zip = await exportDocuments(groups, () => file, undefined, () => {})
    const content = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    expect(Object.keys(content)).toEqual(['LocalDoc-01.pdf', 'LocalDoc-02.pdf'])
    const first = await PDFDocument.load(content['LocalDoc-01.pdf'])
    const second = await PDFDocument.load(content['LocalDoc-02.pdf'])
    expect(first.getPages().map((page) => page.getWidth())).toEqual([300, 100])
    expect(second.getPageCount()).toBe(1)
  })
})
