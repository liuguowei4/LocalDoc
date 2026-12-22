import { degrees, PDFDocument, type PDFPage } from 'pdf-lib'
import { Zip, ZipPassThrough } from 'fflate'
import { outputStem, uniqueFilename } from '@/lib/files'
import type { ExportMode, PageRef } from './pages'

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
  rasterize: ((page: PageRef, budget?: number) => Promise<Raster>) | undefined,
  progress: ReportProgress,
  { mode, targetBytes, signal }: { mode?: ExportMode; targetBytes?: number; signal?: AbortSignal } = {},
): Promise<Blob> {
  const total = groups.reduce((sum, group) => sum + group.length, 0)
  let completed = 0
  const advance = (n: number) => {
    signal?.throwIfAborted()
    progress((completed += n), total)
  }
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

  const create = async () => {
    const output = await PDFDocument.create()
    output.setCreator('LocalDoc')
    output.setProducer('LocalDoc')
    return output
  }
  const encodeGroup = async (group: PageRef[]) => {
    signal?.throwIfAborted()
    if (!rasterize || targetBytes !== undefined) {
      // Try to keep text, vector shapes and the original page resolution.
      // Reusing a source is only safe for its entire unedited page sequence.
      const source = group[0].source
      if (targetBytes !== undefined && file(source).size <= targetBytes &&
          group.every((p, i) => p.source === source && p.index === i && !p.turn) &&
          (await load(source)).getPageCount() === group.length) {
        advance(group.length)
        return new Uint8Array(await file(source).arrayBuffer())
      }
      const output = await create()
      await copyPages(output, group, load, targetBytes === undefined ? advance : () => signal?.throwIfAborted())
      const data = await output.save({ useObjectStreams: true })
      if (!rasterize || targetBytes === undefined || data.length <= targetBytes) {
        if (targetBytes !== undefined) advance(group.length)
        return data
      }
    }
    const output = await create()
    // Leave room for the PDF catalog, image descriptors and page streams.
    // Unused JPEG bytes carry forward to the remaining pages. This estimate
    // never decides eligibility: check the serialized PDF before shipping it.
    let remaining = targetBytes === undefined ? undefined : targetBytes - 1024 - group.length * 460
    for (const [i, ref] of group.entries()) {
      signal?.throwIfAborted()
      const budget = remaining === undefined ? undefined : Math.max(1, Math.floor(remaining / (group.length - i)))
      const { bytes, width, height } = await rasterize(ref, budget)
      if (remaining !== undefined) remaining -= bytes.byteLength
      const image = await output.embedJpg(bytes)
      output.addPage([width, height]).drawImage(image, { width, height })
      advance(1)
    }
    return output.save({ useObjectStreams: true })
  }
  const used = new Set<string>()
  for (const [index, group] of groups.entries()) {
    const data = await encodeGroup(group)
    signal?.throwIfAborted()
    if (targetBytes !== undefined && data.length > targetBytes) {
      throw new Error(`PDF_TARGET_EXCEEDED:${index + 1}:${data.length}`)
    }
    if (!zip) return new Blob([blobPart(data)], { type: 'application/pdf' })
    const suffix = String(index + 1).padStart(Math.max(2, String(groups.length).length), '0')
    const source = group[0].source
    // Each source occurs in exactly one group in per-file mode.
    if (mode === 'bySource') cache.delete(source)
    const name = mode === 'bySource'
      ? uniqueFilename(outputStem(file(source).name), '.pdf', used)
      : `LocalDoc-${suffix}.pdf`
    const entry = new ZipPassThrough(name)
    zip.add(entry)
    entry.push(data, true)
  }
  zip?.end()
  return new Blob(parts, { type: 'application/zip' })
}
