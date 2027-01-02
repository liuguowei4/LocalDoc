import { describe, expect, it } from 'vitest'
import { detect, mergeMasks, scanRuns } from '../src/features/redact/detection'

describe('redaction', () => {
  it.each([
    ['phone', '联系：', '１３８１２３４５６７８'],
    ['phone', '电话 ', '+86 139-1234-5678'],
    ['phone', 'Tel ', '186 1234 5678'],
    ['phone', '手机：', '135O0678999'],
    ['identity', '身份证 ', '11010519491231002X'],
    ['identity', '', '110105 19491231 0023'],
    ['email', '电邮 ', 'test.person+jobs@example.co.uk'],
    ['email', 'Email: ', 'local @ mail . example . com'],
    ['email', '邮箱 ', 'demo(@example.com'],
    ['card', '银行卡号：', '6222 8888 8888 8888 888'],
    ['card', '账号：', '622288888888888888'],
    ['card', 'IBAN ', 'DE89 3704 0044 0532 0130 00'],
    ['card', 'IBAN: ', 'DE89370400440532013000'],
    ['card', 'IBAN ', 'DE 89 3704 0044 0532 0130 00'],
    ['card', 'IBAN ', 'FR76 3000 6000 0112 3456 7890 189'],
    ['card', 'IBAN ', 'GB29 NWBK 6016 1331 9268 19'],
    ['card', 'IBAN ', 'NL91-ABNA-0417-1643-00'],
    ['card', 'IBAN ', 'IT60O0542811101000000123456'],
    ['card', 'IBAN ', 'BE68\u00a05390\u00a00754\u00a07034'],
    ['card', '', 'de89370400440532013000'],
    ['card', 'Straße · ', 'gB29 nWbk 6016 1331 9268 19'],
    ['card', '收款账户：', 'nl91-abna-0417-1643-00'],
    ['card', 'iban: ', 'gb 29 nwbk 6016 1331 9268 19'],
    ['card', '', 'ｎＯ８６　１５０３　１２３４　５６７'],
    ['card', '', 'NO86 1503 1234 567'],
    ['card', '', 'no8615031234567'],
    ['card', '', 'No86-1503-1234-567'],
    ['card', '', 'no 86 1503 1234 567'],
    ['card', 'Bank account: ', 'no 86 13800138000'],
    ['card', 'IBAN: ', 'No 86 13800138000'],
    ['phone', 'Mobile No', '8613800138000'],
    ['phone', 'TEL no', '86 138 0013 8000'],
    ['phone', '联系手机：NO', '86-138-0013-8000'],
    ['phone', 'Mobile no ', '86  138  0013  8000'],
    ['phone', '手机号码：No', '86  13800138000'],
    ['phone', 'no ', '86 13800138000'],
    ['money', '价格 ', '￥12,000.00'],
    ['money', 'OCR ', '12, 345. 67'],
    ['money', '', '金额： 37,128.55 元'],
    ['money', '', '人民 币 500'],
    ['money', '款项为', '100万元'],
    ['money', '总计', '壹仟陆佰元整'],
    ['money', '', 'USD 12.50'],
    ['money', '', 'USD 1,234,567.00'],
    ['money', '', '₹12,34,567.00'],
    ['money', '', '₹1,50,000'],
    ['money', 'Total ', '₹ 2,50,000.50'],
    ['money', 'Total ', '12,34,567.00'],
    ['money', 'Gesamt ', '1.234,56 €'],
    ['money', 'Total ', '1\u202f234,56\u00a0€'],
    ['money', 'Totaal ', '€ 1.234,56'],
    ['money', 'Summe ', '1.234.567,89 EUR'],
    ['money', 'Fee ', '200,000 €'],
    ['money', 'Einzelpreis ', '1.012,50'],
    ['money', 'Einzelpreis ', '12,50'],
    ['money', '', '2024 EUR -500'],
    ['money', '', '2024 EUR: 500'],
    ['money', '', '2024 EUR 500,5'],
    ['money', '', '₹12,34, 567.00'],
    ['money', 'Total ', '12,34, 567.00'],
    ['money', '', '$1,00'],
    ['money', 'Fee ', '$.50'],
    ['money', 'Fee ', '$ .50'],
    ['money', '', '£.99'],
    ['money', '', 'USD .50'],
    ['money', '', '.50 USD'],
    ['money', 'Refund ', '-.50 USD'],
    ['money', '', '€.50'],
    ['money', 'Gebühr ', '.50 €'],
    ['money', '', '金额：.50元'],
  ])('classifies %s and preserves source offsets for %s%s', (kind, label, token) => {
    expect(detect(label + token + '。')).toEqual([{kind, start: label.length, end: label.length + token.length}])
  })

  it('keeps neighbouring euro amounts apart and leaves percentages and lists alone', () => {
    const row = '19,00 % 100,00 € 19,00 €'
    expect(detect(row).map(({ start, end }) => row.slice(start, end))).toEqual(['100,00 €', '19,00 €'])
    expect(detect('100,00 € 19,00 %')).toEqual([{ kind: 'money', start: 0, end: 8 }])
    expect(detect('2024 EUR 500')).toEqual([{ kind: 'money', start: 0, end: 12 }])
    expect(detect('金额100，15天')).toEqual([{ kind: 'money', start: 0, end: 5 }])
  })

  it('needs a currency or an amount label next to an amount without a leading zero', () => {
    const found = (line: string) => detect(line).map(({ start, end }) => line.slice(start, end))
    expect(found('ratio .50, version 1.2.50')).toEqual([])
    expect(found('Paid in USD. 50 people came')).toEqual([])
    expect(found('Tea $.50 Milk $1.50 Bag .05 USD')).toEqual(['$.50', '$1.50', '.05 USD'])
  })

  it.each([
    ['USD .50 USD 500', ['USD .50', 'USD 500']],
    ['$.50 USD: 1,234', ['$.50', 'USD: 1,234']],
    ['USD .50 USD .80', ['USD .50', 'USD .80']],
    ['HKD .50 HKD .80 HKD 9', ['HKD .50', 'HKD .80', 'HKD 9']],
    ['USD 5 USD 500', ['USD 5', 'USD 500']],
    ['$.50 USD', ['$.50 USD']],
    ['$5 USD 19%', ['$5 USD']],
    ['$5 USD 19 %', ['$5 USD']],
    ['$25 USD 7.5%', ['$25 USD']],
    ['100 USD .50%', ['100 USD']],
    ['USD 100, 200%', ['USD 100']],
  ])('masks every amount in %s', (line, amounts) => {
    expect(detect(line).map(({ start, end }) => line.slice(start, end))).toEqual(amounts)
  })

  it('masks an IBAN on its own and keeps its neighbours', () => {
    const found = (line: string) => detect(line).map(({ kind, start, end }) => [kind, line.slice(start, end)])
    expect(found('IBAN DE89 3704 0044 0532 0130 00 500,00 € BIC COBADEFFXXX'))
      .toEqual([['card', 'DE89 3704 0044 0532 0130 00'], ['money', '500,00 €']])
    expect(found('BE68 5390 0754 7034 13812345678')).toEqual([['card', 'BE68 5390 0754 7034'], ['phone', '13812345678']])
    expect(found('SHOULD BE 110105 19491231 0023')).toEqual([['identity', '110105 19491231 0023']])
    expect(found('DE 12345 MUSTERSTADT 030 1234567, DE0001346484600000000000000100038')).toEqual([])
  })

  it('recognizes unlabeled accounts without swallowing labels, email or amounts', () => {
    const found = (line: string) => detect(line).map(({kind, start, end}) => [kind, line.slice(start, end)])
    expect(found('no86 1503 1234 567 500,00 € · PHONE NO86 13800138000')).toEqual([
      ['card', 'no86 1503 1234 567'], ['money', '500,00 €'], ['phone', '86 13800138000'],
    ])
    expect(found('de89370400440532013000@example.org')).toEqual([['email', 'de89370400440532013000@example.org']])
    expect(found('send it 1234567890123 this is a label')).toEqual([['card', '1234567890123']])
    expect(found('codeXde89370400440532013000')).toEqual([])
  })

  it('covers the country code across split OCR words without masking the previous label', () => {
    const words = ['Pay', 'nO86', '1503', '1234', '567']
    const runs = words.map((text, i) => ({ text, x: i * 45, y: 10, w: text.length * 10, h: 12 }))
    expect(scanRuns(runs)).toEqual([{ kind: 'card', x: 43, y: 8, w: 169, h: 16 }])
  })

  it('keeps a card, an ID or a phone number whole and in its category after a word that looks like a country code', () => {
    const found = (line: string) => detect(line).map(({ kind, start, end }) => [kind, line.slice(start, end)])
    expect(found('Card NO1 1234 5678 9012 3456')).toEqual([['card', 'NO1 1234 5678 9012 3456']])
    expect(found('DK01 991234 20000101 111X')).toEqual([['identity', '991234 20000101 111X']])
    expect(found('SEE AT 110105 19491231 0023')).toEqual([['identity', '110105 19491231 0023']])
    for (const label of ['PHONE NO ', 'MOBILE NO. ', 'TEL NO: ', 'CONTACT NO ']) {
      for (const phone of ['86 13800138000', '86-138-0013-8000', '8613800138000', '+86 13800138000']) {
        expect(found(label + phone)).toEqual([['phone', phone]])
      }
    }
  })

  it('keeps an IBAN a card number beside an amount, a phone number or more digits', () => {
    const found = (line: string) => detect(line).map(({ kind, start, end }) => [kind, line.slice(start, end)])
    expect(found('IBAN NO93 8601 1117 947')).toEqual([['card', 'NO93 8601 1117 947']])
    expect(found('IBAN: NO86 1503 1234 567')).toEqual([['card', 'NO86 1503 1234 567']])
    expect(found('AT61 1904 3002 3457 3201')).toEqual([['card', 'AT61 1904 3002 3457 3201']])
    expect(found('NO93 8601 1117 947 500,00 €')).toEqual([['card', 'NO93 8601 1117 947'], ['money', '500,00 €']])
    expect(found('NO93 8601 1117 947 138 1234 5678')).toEqual([['card', 'NO93 8601 1117 947'], ['phone', '138 1234 5678']])
  })

  it('retains each independent match without matching dates and short numbers', () => {
    expect(detect('13812345678，a@b.cn，￥125，123456，2026-07-01').map((m) => m.kind))
      .toEqual(['phone', 'email', 'money'])
    expect(detect('12812345678 仅限 2026.01.01')).toEqual([])
  })

  it('joins split runs in a row, limits partial selections and pads the result', () => {
    const runs = [
      { text: '电话:138', x: 0, y: 10, w: 60, h: 10, advances: [0, 15, 30, 36, 44, 52, 60] },
      { text: '12345678', x: 61, y: 9, w: 64, h: 10 },
      { text: '12345678', x: 61, y: 24, w: 64, h: 10 },
    ]
    expect(scanRuns(runs)).toEqual([{kind: 'phone', x: 34, y: 7, w: 93, h: 15}])
    expect(scanRuns([runs[0], runs[2]])).toHaveLength(0)
  })

  it('projects rotated text and takes the union of the OCR and PDF masks', () => {
    const boxes = scanRuns([{ text: '13912345678', angle: Math.PI / 2, x: 50, y: -100, w: 90, h: 20 }])
    expect(boxes[0].x).toBeCloseTo(77)
    expect(boxes[0].y).toBeLessThanOrEqual(47)
    const merged = mergeMasks(boxes, [{kind: 'phone', x: 74, y: 45, w: 32, h: 101}])
    expect(merged).toEqual([{ kind:'phone', x: 74, y: 45, w: 32, h: 101 }])
  })
})
