import { degrees, PDFDocument, type PDFPage } from 'pdf-lib'
import { Zip, ZipPassThrough } from 'fflate'
import type { PageRef } from './pages'

export interface Raster {
  bytes: ArrayBuffer
  width: number
  height: number
}

export type ReportProgress = (completed: number, total: number) => void

/** pdf-lib and fflate both return regular, non-shared byte arrays. */
function blobPart(bytes: Uint8Array): ArrayBuffer {
  if (bytes.buffer instanceof ArrayBuffer && !bytes.byteOffset && bytes.length === bytes.buffer.byteLength) {
    return bytes.buffer
  }
  return Uint8Array.from(bytes).buffer
}

/** Copy pages from each source together so shared fonts and images are only copied once. */
async function copyPages(
  target: PDFDocument,
  pages: PageRef[],
  load: (source: number) => Promise<PDFDocument>,
  advance: (n: number) => void,
) {
  const bySource = new Map<number, number[]>()
  pages.forEach((page, position) => {
    const positions = bySource.get(page.source)
    if (positions) positions.push(position)
    else bySource.set(page.source, [position])
  })
  const ordered = new Array<PDFPage>(pages.length)
  for (const [source, positions] of bySource) {
    const original = await load(source)
    const copied = await target.copyPages(original, positions.map((pos) => pages[pos].index))
    positions.forEach((position, i) => {
      const page = copied[i]
      if (pages[position].turn) {
        page.setRotation(degrees((page.getRotation().angle + pages[position].turn) % 360))
      }
      ordered[position] = page
    })
    advance(positions.length)
  }
  ordered.forEach((page) => target.addPage(page))
}

export async function exportDocuments(
  groups: PageRef[][],
  file: (source: number) => File,
  rasterize: ((page: PageRef) => Promise<Raster>) | undefined,
  progress: ReportProgress,
): Promise<Blob> {
  const total = groups.reduce((sum, group) => sum + group.length, 0)
  let completed = 0
  const advance = (n: number) => progress((completed += n), total)
  // Splitting a single file into hundreds of PDFs must not re-parse it for each page.
  const cache = new Map<number, PDFDocument>()
  const load = async (source: number) => {
    const cached = cache.get(source)
    if (cached) return cached
    const original = await PDFDocument.load(await file(source).arrayBuffer(), { updateMetadata: false })
    cache.set(source, original)
    return original
  }
  const parts: Blob[] = []
  const zip = groups.length > 1 ? new Zip((error, chunk) => {
    if (error) throw error
    parts.push(new Blob([blobPart(chunk)]))
  }) : undefined

  for (const [index, group] of groups.entries()) {
    const output = await PDFDocument.create()
    output.setCreator('LocalDoc')
    output.setProducer('LocalDoc')
    if (rasterize) {
      for (const ref of group) {
        const { bytes, width, height } = await rasterize(ref)
        const image = await output.embedJpg(bytes)
        output.addPage([width, height]).drawImage(image, { width, height })
        advance(1)
      }
    } else {
      await copyPages(output, group, load, advance)
    }
    const data = await output.save({ useObjectStreams: true })
    if (!zip) return new Blob([blobPart(data)], { type: 'application/pdf' })
    const suffix = String(index + 1).padStart(Math.max(2, String(groups.length).length), '0')
    const entry = new ZipPassThrough(`LocalDoc-${suffix}.pdf`)
    zip.add(entry)
    entry.push(data, true)
  }
  zip?.end()
  return new Blob(parts, { type: 'application/zip' })
}
