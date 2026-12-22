/** Safe on Windows and as a flat ZIP entry, with room for a suffix and extension. */
export function outputStem(name: string, fallback = 'LocalDoc', length = 56) {
  const base = name.normalize('NFC').replace(/\.[^.]*$/, '')
    .replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]/gu, '_').replace(/^[. ]+|[. ]+$/g, '') || fallback
  const short = Array.from(base).slice(0, length).join('').replace(/[. ]+$/g, '')
  return /^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(short) ? '_' + short : short
}

export function uniqueFilename(stem: string, extension: string, used: Set<string>) {
  let name = stem + extension
  let count = 1
  while (used.has(name.toLowerCase())) name = stem + ' (' + (++count) + ')' + extension
  used.add(name.toLowerCase())
  return name
}

export function formatBytes(bytes: number, precision = 1) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const unit = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(bytes) / Math.log(1024))))
  return Number((bytes / 1024 ** unit).toFixed(precision)) + ' ' + units[unit]
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.replace(/[<>:"/\\|?*]/g, '_')
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
