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
// A full-width comma stays as it is: unlike an ASCII one it is never a decimal point.
function normalize(line: string) {
  return line
    .replace(/[！-＋－-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[‐‑–—−]/g, '-')
    .replace(/[\s\u200b]/g, ' ')
    .replace(/(?<=\d)[Oo](?=\d)/g, '0')
    .replace(/(?<=\d)[Il|](?=\d)/g, '1')
}

// Indian grouping (12,34,567) goes first so a shorter three-digit match can't win.
const grouped = String.raw`\d{1,2}(?:[,，]\s*\d{2})+[,，]\s*\d{3}|\d{1,3}(?:[,，]\s*\d{3})+`
// .50 has no space after the point: in "paid in USD. 50 people" the point ends the sentence.
const number = String.raw`(?:[+-]\s*)?(?:(?:${grouped}|\d+)(?:\.\s*\d+)?|\.\d+)`
// Euro amounts also come as 1.234,56 or 1 234,56, with the currency on either side.
const euroNumber = String.raw`(?:[+-]\s*)?(?:\d{1,3}(?:[. '’]\d{3})+(?!\d)(?:[.,]\d+)?|\d+,(?:\d{1,2}|\d{4,})(?!\d|,\d)|(?:${grouped}|\d+)(?:\.\s*\d+)?|\.\d+)`
const euroFirst = String.raw`(?:€|EUR)\s*[:=]?\s*€?\s*${euroNumber}`
const euroLast = String.raw`(?<![\d.,])${euroNumber}\s*(?:€|EUR|欧元)`
const unit = String.raw`(?:万|亿|千|百)?\s*(?:人民\s*币|元|圆|美元|港元|欧元|块|RMB|CNY|USD|EUR|HKD)`
const prefix = String.raw`(?:[￥¥$€£₹]|人民\s*币|RMB|CNY|USD|EUR|HKD|金额|总价|单价|合计|应付|实付|价款|薪资|工资)\s*[:=]?\s*[￥¥$€£₹]?`

// What follows the country code and the two check digits, from the SWIFT IBAN registry: n digits, a letters, c either.
// A letter that can stand between digits is c, because normalize() reads I and O there as 1 and 0.
// The checksum isn't verified, so an IBAN with a typo or an OCR error is covered too.
const ibanLayouts = {
  n11: 'NO', n12: 'BE', n14: 'DK FI FO GL SD', n15: 'SI', n16: 'AT BA EE LT MN XK', n17: 'HR', n18: 'CR DE ME RS VA',
  n19: 'AE IL SO TL', n20: 'CZ ES SE SK TN', n21: 'LY PT ST', n22: 'IS', n23: 'BI DJ MR', n24: 'HU PL', n25: 'EG',
  n2c18: 'SA', n3c10n2: 'MK', n3c13: 'KZ LU', n3c16: 'OM', n4c20: 'LB', n5c12: 'CH LI', n6c16: 'TR', n6c19: 'UA',
  n7c16: 'GR', n8c12: 'AD', n8c16: 'AL CY', n10c11n2: 'FR MC', n14c15: 'RU', n23c2: 'BR',
  a2n12: 'FK', a2n16: 'GE', a4n4c18: 'JO YE', a4n5c18: 'MT', a4n6c8: 'BG', a4n10: 'NL', a4n14: 'GB IE', a4n15: 'IQ',
  a4n16: 'VG', a4n19a3: 'MU', a4n20: 'HN NI SV', a4n20a3: 'SC', a4c13: 'LV', a4c14: 'BH', a4c15: 'GI', a4c16: 'PK RO',
  a4c20: 'AZ', a4c21: 'PS QA', a4c22: 'KW', a4c24: 'LC',
  c1n10c12: 'IT SM', c4n4c16: 'BY', c4n20: 'DO', c20: 'MD', c24: 'GT',
}
const ibanClass = { n: '\\d', a: '[A-Z]', c: '[A-Z\\d]' }
const ibanFormats = Object.entries(ibanLayouts).map(([layout, countries]) => {
  const rest = `n2${layout}`.replace(/([nac])(\d+)/g, (_, type: keyof typeof ibanClass, count) => `(?:[ -]{0,3}${ibanClass[type]}){${count}}`)
  return `(?:${countries.replaceAll(' ', '|')})${rest}`
})
// Match case locally. Uppercasing the whole line could change its length and shift the masks.
const iban = new RegExp(`(?<![A-Za-z0-9])(?:${ibanFormats.join('|')})(?![A-Za-z0-9])`, 'gi')

const birthDate = /^\d{6}(?:19|20)\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])/
const phoneLabel = /(?:\b(?:phone|mobile|tel|telephone|cell|cellphone|contact|call|whatsapp)|(?:手机|电话)(?:号码?)?|联系方式|热线)[^\p{L}\d]*(?:no[^\p{L}\d]*)?$/iu
const accountLabel = /(?:\b(?:account|acct|bank|a\/c)|账号|账户)[^\p{L}\d]*$/iu

function preferIban(text: string, start: number, value: string, plain: Match[]) {
  const before = text.slice(0, start)
  if (/\bIBAN[^\p{L}\d]*$/iu.test(before)) return true

  // NO + 86 + eleven digits can also mean "phone number" and a Chinese dialing code.
  // Prefer a phone label, then an attached NO86 prefix or a 4-4-3 account grouping.
  if (/^NO[ -]*86/i.test(value)) {
    if (phoneLabel.test(before)) return false
    if (accountLabel.test(before) || /^NO86/i.test(value) || /^NO[ -]+86[ -]+\d{4}[ -]+\d{4}[ -]+\d{3}$/i.test(value)) return true
  }

  // A separate lowercase word like "it" must not absorb prose after a long number.
  if (/[a-z]/.test(value.slice(0, 2)) && /^.. +\d{3,} +[a-z]+ +[a-z]/i.test(value)) return false

  const end = start + value.length
  return !plain.some((m) => m.kind === 'phone' ? m.start >= start && m.end <= end : m.kind === 'identity'
    && m.start < end && m.end > start && birthDate.test(text.slice(m.start, m.end).replace(/\D/g, '')))
}

export function detect(line: string): Match[] {
  const text = normalize(line)
  const plain = applyRules(text)
  const ibans = [...text.matchAll(iban)]
    .filter((m) => preferIban(text, m.index, m[0], plain))
    .map((m) => ({ start: m.index, end: m.index + m[0].length }))
  if (!ibans.length) return plain
  let matches = applyRules(text, ibans)
  // Every digit that is found without the IBAN rule stays covered. In "NO1 1234 5678 9012 3456" the label and
  // the first digits look like an IBAN, so the card and that part become one match.
  for (const found of plain) {
    const isCovered = (i: number) => matches.some((m) => m.start <= i && i < m.end)
    if (!text.slice(found.start, found.end).split('').some((c, i) => /[\dx]/i.test(c) && !isCovered(found.start + i))) continue
    const touching = matches.filter((m) => m.start < found.end && m.end > found.start)
    matches = matches.filter((m) => !touching.includes(m))
    matches.push({
      kind: found.kind,
      start: Math.min(found.start, ...touching.map((m) => m.start)),
      end: Math.max(found.end, ...touching.map((m) => m.end)),
    })
  }
  return matches.sort((a, b) => a.start - b.start)
}

function applyRules(text: string, ibans: { start: number; end: number }[] = []): Match[] {
  const matches: Match[] = []
  // Is there a part of an amount between start and end that has no mask yet? Percentages stay visible.
  const hasMore = (start: number, end: number) => {
    for (let i = start; i < end; i++) {
      if (/[\s:=+-]/.test(text[i]) || matches.some((m) => m.start <= i && i < m.end)) continue
      const percentage = /^[\d.,]+\s*%/.exec(text.slice(i))
      if (!percentage) return true
      i += percentage[0].length - 1
    }
    return false
  }
  const add = (kind: Match['kind'], re: RegExp) => {
    for (const match of text.matchAll(re)) {
      let start = match.index!
      let end = start + match[0].length
      // In "$5 USD 19%" the 19 is a rate, not a second price. In "USD 100, 200%" only 100 is a price.
      if (kind === 'money' && /\d$/.test(match[0]) && /^\s*%/.test(text.slice(end))) {
        const price = /^.*\d(?=[,，]?\s+[\d.,，]+$)/.exec(match[0])
        if (!price) continue
        end = start + price[0].length
      }
      const overlapping = matches.filter((m) => m.start < end && m.end > start)
      if (overlapping.length) {
        if (kind !== 'money' || overlapping.some((m) => m.kind !== 'money') || !hasMore(start, end)) continue
        // 2024 EUR 500 can be read both ways: cover both numbers.
        start = Math.min(start, ...overlapping.map((m) => m.start))
        end = Math.max(end, ...overlapping.map((m) => m.end))
        for (const m of overlapping) matches.splice(matches.indexOf(m), 1)
      }
      const isBank = kind === 'identity' && !/x$/i.test(match[0])
        && /(?:银行卡|卡号|账号|账户|bank|card)[:\s]*$/i.test(text.slice(0, start))
      // OCR may insert more than one space. Only reclassify a full number with a phone label.
      const isPhone = kind === 'card' && /^861[3-9]\d{9}$/.test(match[0].replace(/[ -]/g, ''))
        && phoneLabel.test(text.slice(0, start))
      matches.push({ kind: isBank ? 'card' : isPhone ? 'phone' : kind, start, end })
    }
  }

  if (text.includes('@')) {
    add('email', /[a-z0-9_%+-]+(?:\s*\.\s*[a-z0-9_%+-]+)*\s*(?:\(\s*)?@\s*[a-z0-9-]+(?:\s*\.\s*[a-z0-9-]+)*\s*\.\s*[a-z]{2,}/gi)
  }
  for (const { start, end } of ibans) {
    if (matches.some((m) => m.start < end && m.end > start)) continue
    matches.push({ kind: 'card', start, end })
    // Keep the rules below from finding an ID, a card or an amount in its digits.
    text = text.slice(0, start) + '#'.repeat(end - start) + text.slice(end)
  }
  add('phone', /(?<!\d)\+?86[ -]?1[ -]?[3-9](?:[ -]?\d){9}(?!\d)/g)
  add('identity', /(?<!\d)\d(?:[ -]{0,3}\d){16}[ -]{0,3}(?:x|\d(?!\d))(?![ -]\d(?!\d))/gi)
  add('card', /(?<!\d)\d(?:[ -]{0,3}\d){12,18}(?!\d)/g)
  add('phone', /(?<!\d)1[ -]?[3-9](?:[ -]{0,3}\d){9}(?!\d)/g)
  add('money', new RegExp(`${euroFirst}|${euroLast}`, 'gi'))
  add('money', new RegExp(euroFirst, 'gi'))
  add('money', /(?<![\d.,])(?:\d{1,3}(?:[. ]\d{3})+|\d+),\d{2}(?!\d|[.,]\d|\s*%)/g)
  // First without the unit: in USD .50 USD 500 the second USD belongs to the next amount.
  add('money', new RegExp(prefix + number, 'gi'))
  add('money', new RegExp(prefix + number + '(?:\\s*' + unit + ')?', 'gi'))
  add('money', new RegExp('(?<![\\d.])' + number + '\\s*' + unit, 'gi'))
  add('money', /[零壹贰叁肆伍陆柒捌玖拾佰仟万亿]+[圆元][零壹贰叁肆伍陆柒捌玖角分整正]*/g)
  add('money', new RegExp(String.raw`(?<![\d.])(?:${grouped}|\d+)\.\s*\d{2}(?![\d.])`, 'g'))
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
