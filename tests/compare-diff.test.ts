import { describe, expect, it } from 'vitest'
import { diffText } from '@/features/compare/diff'

function slices(before: string, after: string, ignoreWhitespace = false) {
  const edits = diffText(before, after, ignoreWhitespace)
  const normalize = (value: string) => ignoreWhitespace ? value.replace(/\s/gu, '') : value
  let left = 0, right = 0
  const parts = edits.map(({ a, b, endA, endB }) => {
    expect(a >= left && endA >= a && endA <= before.length).toBe(true)
    expect(b >= right && endB >= b && endB <= after.length).toBe(true)
    expect(normalize(before.slice(left, a))).toBe(normalize(after.slice(right, b)))
    left = endA
    right = endB
    return [before.slice(a, endA), after.slice(b, endB)]
  })
  expect(normalize(before.slice(left))).toBe(normalize(after.slice(right)))
  return parts
}

describe('contract text changes', () => {
  it('highlights only changed digits, punctuation, case and CJK characters', () => {
    const before = '甲方应支付 ￥12,500.00；期限为30天。\nCode: abc'
    const after = '甲方须支付 ￥12,800.00，期限为60天。\nCode: Abc'
    expect(slices(before, after)).toEqual([['应', '须'], ['5', '8'], ['；', '，'], ['3', '6'], ['a', 'A']])
  })

  it('distinguishes additions, removals and unmodified text', () => {
    expect(slices('乙方应签字。', '乙方应亲自签字。')).toEqual([['', '亲自']])
    expect(slices('乙方不得转让。', '乙方得转让。')).toEqual([['不', '']])
    expect(slices('X', '')).toEqual([['X', '']])
    expect(slices('', 'X')).toEqual([['', 'X']])
    expect(slices('原文', '原文')).toEqual([])
    expect(slices('1 2', '12')).toEqual([[' ', '']])
  })

  it('keeps substitutions within repeated digits and moved clauses together', () => {
    const old = '支付 12000 元，补偿 300 元。'
    const revised = '支付 10000 元，补偿 330 元。'
    expect(slices(old, revised)).toEqual([['2', '0'], ['0', '3']])
    expect(slices(revised, old)).toEqual([['0', '2'], ['3', '0']])
    const before = '前言\n第一条 xxx\n第二条 yyy\n第三条 zzz'
    const after = '前言\n第一条 xxx\n第三条 zzz\n第二条 yyy'
    expect(slices(before, after, true)).toEqual([['第二条 yyy', ''], ['', '第二条 yyy']])
  })

  it('maps ignore-whitespace edits back to UTF-16 ranges without splitting surrogate pairs', () => {
    expect(slices('合同\n  金额：\t8 0 0', '合 同 金额：800', true)).toEqual([])
    expect(slices('甲\n👤 𠀀 付 8 0元', '甲👥𠀁付90 元', true)).toEqual([['👤 𠀀', '👥𠀁'], ['8', '9']])
    expect(diffText('😀\n 甲 乙 ', '😀\t丙 乙', true)).toEqual([{ a: 4, endA: 5, b: 3, endB: 4 }])
    expect(slices('', '\n \t', true)).toEqual([])
  })

  it('keeps later clauses aligned after a full page was inserted and dates changed', () => {
    const added = '附录：使用条款\n' + '另行签署附件。\n'.repeat(300)
    const common = Array.from({ length: 1200 }, (_, i) => '协议第' + i + '条：按期履行。\n').join('')
    const before = '签约日：01日。\n' + common + '结束日：08日。'
    const after = '签约日：03日。\n' + added + common + '结束日：09日。'
    expect(slices(before, after)).toEqual([['1', '3'], ['', added], ['8', '9']])
  })

  it('handles long repetitive texts, unrelated drafts and many separate changes', () => {
    const repeated = '乙方按月支付租金。\n'.repeat(30000)
    expect(slices(repeated + '应当', repeated + '可以')).toEqual([['应当', '可以']])
    const left = 'A'.repeat(100000), right = 'B'.repeat(100000)
    expect(slices(left, right)).toEqual([[left, right]])
    const old = '第1期付款，支付金额100元整。\n'.repeat(600)
    expect(slices(old, old.replaceAll('100', '200'))).toEqual(Array.from({ length: 600 }, () => ['1', '2']))
    expect(diffText('100元'.repeat(4096), '200元'.repeat(4096), true)).toHaveLength(4096)
  })
})
