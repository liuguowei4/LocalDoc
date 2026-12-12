export function categoryLabels(t: (zh: string, en: string) => string) {
  return {
    phone: t('手机号码', 'Mobile number (CN)'),
    identity: t('身份证号', 'National ID (CN)'),
    email: t('电子邮箱', 'Email address'),
    card: t('银行卡号', 'Bank card number'),
    money: t('金额', 'Amount'),
    manual: t('手动框选', 'Manual selection'),
  }
}

export type Category = keyof ReturnType<typeof categoryLabels>
export type Match = { kind: Exclude<Category, 'manual'>; start: number; end: number }
export type Rect = { x: number; y: number; w: number; h: number }
export type Mask = Rect & { kind: Category }

// Keep offsets in the source string, including full-width characters and spaces.
function normalize(line: string) {
  return line
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[‐‑–—−]/g, '-')
    .replace(/[\s\u200b]/g, ' ')
    .replace(/(?<=\d)[Oo](?=\d)/g, '0')
    .replace(/(?<=\d)[Il|](?=\d)/g, '1')
}

const number = String.raw`(?:[+-]\s*)?(?:\d{1,3}(?:,\s*\d{3})+|\d+)(?:\.\s*\d+)?`
const unit = String.raw`(?:万|亿|千|百)?\s*(?:人民\s*币|元|圆|美元|港元|欧元|块|RMB|CNY|USD|EUR|HKD)`
const prefix = String.raw`(?:[￥¥$€£]|人民\s*币|RMB|CNY|USD|EUR|HKD|金额|总价|单价|合计|应付|实付|价款|薪资|工资)\s*[:=]?\s*[￥¥$€£]?`

export function detect(line: string): Match[] {
  const text = normalize(line)
  const matches: Match[] = []
  const add = (kind: Match['kind'], re: RegExp) => {
    for (const match of text.matchAll(re)) {
      const start = match.index!
      const end = start + match[0].length
      if (matches.some((m) => m.start < end && m.end > start)) continue
      const isBank = kind === 'identity' && !/x$/i.test(match[0])
        && /(?:银行卡|卡号|账号|账户|bank|card)[:\s]*$/i.test(text.slice(0, start))
      matches.push({ kind: isBank ? 'card' : kind, start, end })
    }
  }

  if (text.includes('@')) {
    add('email', /[a-z0-9_%+-]+(?:\s*\.\s*[a-z0-9_%+-]+)*\s*(?:\(\s*)?@\s*[a-z0-9-]+(?:\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,}/gi)
  }
  add('phone', /(?<!\d)\+?86[ -]?1[ -]?[3-9](?:[ -]?\d){9}(?!\d)/g)
  add('identity', /(?<!\d)\d(?:[ -]{0,3}\d){16}[ -]{0,3}(?:x|\d(?!\d))(?![ -]\d(?!\d))/gi)
  add('card', /(?<!\d)\d(?:[ -]{0,3}\d){12,18}(?!\d)/g)
  add('phone', /(?<!\d)1[ -]?[3-9](?:[ -]{0,3}\d){9}(?!\d)/g)
  add('money', new RegExp(prefix + number + '(?:\\s*' + unit + ')?', 'gi'))
  add('money', new RegExp('(?<![\\d.])' + number + '\\s*' + unit, 'gi'))
  add('money', /[零壹贰叁肆伍陆柒捌玖拾佰仟万亿]+[圆元][零壹贰叁肆伍陆柒捌玖角分整正]*/g)
  add('money', /(?<![\d.])(?:\d{1,3}(?:,\s*\d{3})+|\d+)\.\s*\d{2}(?![\d.])/g)
  return matches.sort((a, b) => a.start - b.start)
}

// Text is laid out in a coordinate system whose X axis follows the baseline.
// The optional advance table has one entry per UTF-16 boundary.
export type Run = Rect & { text: string; angle?: number; advances?: number[] }

function bounds(run: Run, start: number, end: number): Rect {
  const { x, y, w, h, angle = 0, advances, text } = run
  const x1 = x + (advances?.[start] ?? (start / text.length) * w)
  const x2 = x + (advances?.[end] ?? (end / text.length) * w)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const xs = [x1 * cos, x2 * cos]
  const ys = [y * sin, (y + h) * sin]
  return {
    x: Math.min(...xs) - Math.max(...ys),
    y: Math.min(y * cos, (y + h) * cos) + Math.min(x1 * sin, x2 * sin),
    w: Math.abs((x2 - x1) * cos) + Math.abs(h * sin),
    h: Math.abs((x2 - x1) * sin) + Math.abs(h * cos),
  }
}

function scanLine(line: Run[]): Mask[] {
  let text = ''
  let previous: Run | undefined
  const spans = line.map((run) => {
    if (previous && run.x - previous.x - previous.w > run.h * 0.15) text += ' '
    const start = text.length
    text += run.text
    previous = run
    return { run, start, end: text.length }
  })
  return detect(text).map(({ start, end, kind }) => {
    const parts = spans.filter((part) => part.start < end && part.end > start)
    const boxes = parts.map((part) => bounds(part.run, Math.max(start - part.start, 0), Math.min(end, part.end) - part.start))
    const pad = Math.max(2, Math.max(...parts.map((p) => p.run.h)) * 0.15)
    const x = Math.floor(Math.min(...boxes.map((b) => b.x)) - pad)
    const y = Math.floor(Math.min(...boxes.map((b) => b.y)) - pad)
    const right = Math.ceil(Math.max(...boxes.map((b) => b.x + b.w)) + pad)
    const bottom = Math.ceil(Math.max(...boxes.map((b) => b.y + b.h)) + pad)
    return { kind, x, y, w: right - x, h: bottom - y }
  })
}

export function scanRuns(runs: Run[]): Mask[] {
  const byAngle = new Map<number, Run[]>()
  for (const run of runs) {
    if (!run.text.trim() || run.w <= 0 || run.h <= 0) continue
    const angle = Math.round((run.angle ?? 0) * 1000)
    if (!byAngle.has(angle)) byAngle.set(angle, [])
    byAngle.get(angle)!.push(run)
  }
  const found: Mask[] = []
  for (const group of byAngle.values()) {
    let row: Run[] = []
    const center = (r: Run) => r.y + r.h / 2
    const flush = () => {
      row.sort((a, b) => a.x - b.x)
      let begin = 0
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1]
        if (row[i].x - prev.x - prev.w > Math.max(prev.h, row[i].h) * 1.5) {
          found.push(...scanLine(row.slice(begin, i)))
          begin = i
        }
      }
      found.push(...scanLine(row.slice(begin)))
      row = []
    }
    for (const run of group.sort((a, b) => center(a) - center(b))) {
      if (row.length && center(run) - center(row[0]) > Math.min(run.h, row[0].h) * 0.55) flush()
      row.push(run)
    }
    if (row.length) flush()
  }
  return found
}

/** Merge duplicates from the PDF text layer and OCR, retaining the larger coverage. */
export function mergeMasks(existing: Mask[], incoming: Mask[]) {
  const result = [...existing]
  for (const b of incoming) {
    const index = result.findIndex((a) => {
      if (a.kind !== b.kind) return false
      const width = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const height = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      return width > 0 && height > 0 && width * height > Math.min(a.w * a.h, b.w * b.h) * 0.6
    })
    if (index < 0) {
      result.push(b)
    } else {
      const a = result[index]
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const w = Math.max(a.x + a.w, b.x + b.w) - x
      const h = Math.max(a.y + a.h, b.y + b.h) - y
      result[index] = { x, y, w, h, kind: a.kind }
    }
  }
  return result
}
