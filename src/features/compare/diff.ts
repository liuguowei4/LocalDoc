/** Half-open UTF-16 ranges in the original strings. An empty range denotes an insertion or deletion. */
export type Change = { a: number; b: number; endA: number; endB: number }

// Compare Unicode code points, but keep the original offsets for PDF/OCR highlights.
function tokenize(text: string, ignoreWhitespace: boolean) {
  const codes = new Uint32Array(text.length)
  const offsets = new Uint32Array(text.length + 1)
  let count = 0
  for (let i = 0; i < text.length;) {
    const code = text.codePointAt(i)!
    if (!ignoreWhitespace || !/\s/u.test(text[i])) {
      offsets[count] = i
      codes[count++] = code
    }
    i += code > 0xffff ? 2 : 1
  }
  offsets[count] = text.length
  return {
    codes: codes.subarray(0, count),
    start: (i: number) => offsets[i],
    startsLine: (i: number) => !i || text.slice(offsets[i - 1], offsets[i]).includes('\n'),
    // Whitespace between a changed character and the next match is not part of the edit.
    end: (i: number, j: number) => i === j ? offsets[i] : offsets[j - 1] + (codes[j - 1] > 0xffff ? 2 : 1),
  }
}

const maxDistance = 384

// Myers shortest edit path. Row d stores the furthest x on each diagonal k
// after d insertions/deletions. All rows fit in a single reusable <600 KiB buffer.
function edits(left: Uint32Array, right: Uint32Array, range: Change, path: Int32Array) {
  const { a, b, endA, endB } = range
  const n = endA - a, m = endB - b
  if (Math.abs(n - m) > maxDistance) return
  const center = (d: number) => d * d + d
  const insert = (d: number, k: number) => k === -d || (k !== d &&
    path[center(d - 1) + k - 1] < path[center(d - 1) + k + 1])
  let budget = 8 * (n + m) + maxDistance * maxDistance
  for (let d = 0; d <= Math.min(n + m, maxDistance); d++) {
    for (let k = -d; k <= d; k += 2) {
      const prev = center(d - 1) + k
      let x = d === 0 ? 0 : insert(d, k) ? path[prev + 1] : path[prev - 1] + 1
      let y = x - k
      while (x < n && y < m && left[a + x] === right[b + y]) {
        if (--budget < 0) return
        x++
        y++
      }
      path[center(d) + k] = x
      if (x !== n || y !== m) continue

      const changes: Change[] = []
      for (let row = d; row > 0; row--) {
        const diagonal = x - y
        const adding = insert(row, diagonal)
        const previous = diagonal + (adding ? 1 : -1)
        x = path[center(row - 1) + previous]
        y = x - previous
        const stopA = a + x + (adding ? 0 : 1)
        const stopB = b + y + (adding ? 1 : 0)
        const next = changes.at(-1)
        if (next && next.a === stopA && next.b === stopB) {
          next.a = a + x
          next.b = b + y
        } else {
          changes.push({ a: a + x, b: b + y, endA: stopA, endB: stopB })
        }
      }
      return changes.reverse()
    }
  }
}

// Large rewrites: split on an unchanged phrase near the middle of both
// documents. Sample a bounded number of candidates and verify every hit.
function anchor(left: Uint32Array, right: Uint32Array, range: Change, width: number) {
  const { a, b, endA, endB } = range
  if (endA - a < width || endB - b < width) return
  const midA = (a + endA - width) / 2, midB = (b + endB - width) / 2
  const key = (codes: Uint32Array, start: number) => {
    let hash = 0
    for (let k = 0; k < width; k++) hash = Math.imul(hash, 16777619) ^ codes[start + k]
    return hash
  }
  const candidates = new Map<number, number>()
  const stride = Math.ceil((endA - a) / 8192)
  // Scan a dense strip as well: regular sampling alone can hit the *changed*
  // digit every time in a long sequence of equal-length amounts.
  for (let i = a; i <= endA - width; i += Math.abs(i - midA) <= 128 + stride ? 1 : stride) {
    const hash = key(left, i)
    const old = candidates.get(hash)
    if (old === undefined || Math.abs(i - midA) < Math.abs(old - midA)) candidates.set(hash, i)
  }
  let best: Change | undefined
  let distance = Infinity
  for (let j = b; j <= endB - width; j++) {
    const i = candidates.get(key(right, j))
    if (i === undefined) continue
    const displacement = Math.min(Math.abs((i - a) - (j - b)), Math.abs((endA - i) - (endB - j)))
    const score = Math.abs(i - midA) + Math.abs(j - midB) + 2 * displacement
    if (score >= distance) continue
    let k = 0
    while (k < width && left[i + k] === right[j + k]) k++
    if (k !== width) continue
    best = { a: i, b: j, endA: i + width, endB: j + width }
    distance = score
  }
  return best
}

type Tokens = ReturnType<typeof tokenize>

// Equivalent minimum paths arise in repeated digits, e.g. 12000 → 10000.
// Keep a substitution together instead of removing '2' and appending '0'.
function align(changes: Change[], left: Tokens, right: Tokens) {
  const blocks: Change[] = []
  for (const edit of changes) {
    const prev = blocks.at(-1)
    if (prev) {
      const gap = edit.a - prev.endA
      let back = 0, forward = 0
      while (back < gap && left.codes[edit.endA - back - 1] === right.codes[edit.endB - back - 1]) back++
      while (forward < gap - back && left.codes[prev.a + forward] === right.codes[prev.b + forward]) forward++
      if (back + forward === gap) {
        prev.a += forward
        prev.b += forward
        prev.endA = edit.endA - back
        prev.endB = edit.endB - back
        continue
      }
    }
    blocks.push(edit)
  }
  // When clauses share numbering prefixes or punctuation, prefer complete lines.
  blocks.forEach((edit, index) => {
    if (edit.a !== edit.endA && edit.b !== edit.endB) return
    const move = (shift: number) => {
      if (!left.startsLine(edit.a + shift) || !right.startsLine(edit.b + shift)) return false
      edit.a += shift
      edit.b += shift
      edit.endA += shift
      edit.endB += shift
      return true
    }
    if (move(0)) return
    const back = edit.a - (blocks[index - 1]?.endA ?? 0)
    const forward = (blocks[index + 1]?.a ?? left.codes.length) - edit.endA
    for (let k = 1; k <= back && left.codes[edit.endA - k] === right.codes[edit.endB - k]; k++) {
      if (move(-k)) return
    }
    for (let k = 0; k < forward && left.codes[edit.a + k] === right.codes[edit.b + k]; k++) {
      if (move(k + 1)) return
    }
  })
  return blocks
}

export function diffText(before: string, after: string, ignoreWhitespace: boolean): Change[] {
  if (before === after) return []
  const left = tokenize(before, ignoreWhitespace), right = tokenize(after, ignoreWhitespace)
  const path = new Int32Array((Math.min(maxDistance, left.codes.length + right.codes.length) + 1) ** 2)
  const result: Change[] = []
  function compare(a: number, b: number, endA: number, endB: number, depth: number) {
    while (a < endA && b < endB && left.codes[a] === right.codes[b]) { a++; b++ }
    while (a < endA && b < endB && left.codes[endA - 1] === right.codes[endB - 1]) { endA--; endB-- }
    if (a === endA && b === endB) return
    const range = { a, b, endA, endB }
    if (a < endA && b < endB && depth < 20) {
      const changes = edits(left.codes, right.codes, range, path)
      if (changes) {
        result.push(...changes)
        return
      }
      const match = anchor(left.codes, right.codes, range, 48) ??
        anchor(left.codes, right.codes, range, 12) ?? anchor(left.codes, right.codes, range, 3) ??
        (Math.min(endA - a, endB - b) < 12 && anchor(left.codes, right.codes, range, 1))
      if (match) {
        compare(a, b, match.a, match.b, depth + 1)
        compare(match.endA, match.endB, endA, endB, depth + 1)
        return
      }
    }
    // Unrelated or pathological blocks remain visible as one replacement.
    result.push(range)
  }
  compare(0, 0, left.codes.length, right.codes.length, 0)
  return align(result, left, right).map(({ a, b, endA, endB }) => ({
    a: left.start(a), b: right.start(b), endA: left.end(a, endA), endB: right.end(b, endB),
  }))
}
