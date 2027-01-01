import { useSyncExternalStore } from 'react'

export type Locale = 'zh' | 'en'
const key = 'localdoc.locale'
const subscribers = new Set<() => void>()

function initialLocale(): Locale {
  // Non-browser callers (tests and workers) have no preference store.
  if (typeof document === 'undefined') return 'zh'
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'zh' || saved === 'en') return saved
  } catch { /* Storage may be blocked on file URLs. */ }
  return /^zh(?:-|$)/i.test(navigator.language) ? 'zh' : 'en'
}

let current = initialLocale()
export const getLocale = () => current
export const t = (zh: string, en: string) => current === 'zh' ? zh : en

function syncLanguage() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = t('zh-CN', 'en')
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (description) description.content = t(
    'LocalDoc 免费开源的离线 PDF 和图片工具箱。解压即用，文件不上传。逐字对比合同，批量遮盖手机号和大小写混排的国际银行账号（IBAN），合并、拆分、翻转或压缩 PDF，转换图片和添加水印。内置中英文 OCR，可选本地日语模型。',
    'Free, offline PDF and image tools in one HTML file. Compare contracts, redact mixed-case IBANs and phone numbers in batches, merge, split and flip PDFs, compress, convert and watermark. English and Chinese OCR with optional Japanese. No uploads.',
  )
}
syncLanguage()

export function setLocale(next: Locale) {
  if (typeof document !== 'undefined') {
    try { localStorage.setItem(key, next) } catch { /* Keep the in-memory preference. */ }
  }
  if (next === current) return
  current = next
  syncLanguage()
  subscribers.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}

export function useI18n() {
  const locale = useSyncExternalStore(subscribe, getLocale)
  return { locale, setLocale, t }
}
