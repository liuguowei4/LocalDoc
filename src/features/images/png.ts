import { unzlibSync, zlibSync } from 'fflate'

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value
  for (let n = 0; n < 8; n++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  return crc >>> 0
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 255]!
  return (crc ^ 0xffffffff) >>> 0
}

// The filtered scanlines are preserved byte-for-byte, including 16-bit and
// indexed pixels. Only the zlib stream changes. Leave other chunks intact.
export async function shrinkPng(source: Blob): Promise<Blob> {
  if (source.size < 45 || source.size > 64 * 1024 ** 2) return source
  const bytes = new Uint8Array(await source.arrayBuffer())
  const view = new DataView(bytes.buffer)
  if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
      view.getUint32(12) !== 0x49484452 || bytes[28] !== 0) return source

  const width = view.getUint32(16)
  const height = view.getUint32(20)
  const channels = [1, 0, 3, 1, 2, 0, 4][bytes[25]!] ?? 0
  const stride = 1 + Math.ceil(width * channels * bytes[24]! / 8)
  const expected = stride * height
  if (!channels || !expected || expected > 64 * 1024 ** 2) return source

  let start = -1
  let end = 0
  let length = 0
  const parts: Uint8Array[] = []
  for (let pos = 8; pos + 12 <= bytes.length;) {
    const size = view.getUint32(pos)
    if (pos + size + 12 > bytes.length) return source
    if (view.getUint32(pos + 4) === 0x49444154) {
      if (start < 0) start = pos
      else if (pos !== end) return source
      end = pos + size + 12
      length += size
      parts.push(bytes.subarray(pos + 8, pos + 8 + size))
    }
    pos += size + 12
  }
  if (start < 0 || length < 6) return source

  const compressed = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    compressed.set(part, offset)
    offset += part.length
  }
  const scanlines = unzlibSync(compressed, { out: new Uint8Array(expected + 1) })
  if (scanlines.length !== expected) return source
  const result = zlibSync(scanlines, { level: 9 })
  if (result.length + 12 >= end - start) return source

  const chunk = new Uint8Array(result.length + 12)
  const output = new DataView(chunk.buffer)
  output.setUint32(0, result.length)
  output.setUint32(4, 0x49444154) // IDAT
  chunk.set(result, 8)
  output.setUint32(chunk.length - 4, crc32(chunk.subarray(4, -4)))
  return new Blob([source.slice(0, start), chunk, source.slice(end)], { type: 'image/png' })
}
