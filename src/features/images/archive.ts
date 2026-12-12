import { Zip, ZipPassThrough } from 'fflate'
import { ImageError } from './errors'

type ImageOutput = { outputName: string; blob: Blob }

// Image payloads have already been encoded. Stream them without a second
// Deflate pass, and avoid allocating one JS array the size of the whole batch.
export async function archiveImages(files: ImageOutput[], signal: AbortSignal) {
  const estimate = files.reduce((sum, file) => sum + file.blob.size + 640, 22)
  if (files.length >= 65535 || estimate >= 0xffffffff) {
    throw new ImageError('archiveLimit')
  }
  const parts: Blob[] = []
  const zip = new Zip((error, data) => {
    if (error) throw error
    parts.push(new Blob([data as Uint8Array<ArrayBuffer>]))
  })
  const chunkSize = 1024 * 1024
  try {
    for (const { outputName, blob } of files) {
      signal.throwIfAborted()
      const entry = new ZipPassThrough(outputName)
      zip.add(entry)
      for (let start = 0; start < blob.size; start += chunkSize) {
        const chunk = await blob.slice(start, start + chunkSize).arrayBuffer()
        signal.throwIfAborted()
        entry.push(new Uint8Array(chunk))
      }
      entry.push(new Uint8Array(0), true)
    }
    zip.end()
  } catch (error) {
    zip.terminate()
    throw error
  }
  return new Blob(parts, { type: 'application/zip' })
}
