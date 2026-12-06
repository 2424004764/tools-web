import { computed } from 'vue'
import { createI18n } from 'vue-i18n'
import zhCN from './locales/zh-CN'

export type SupportedLocale = 'zh-CN' | 'en-US'

const LOCALE_STORAGE_KEY = 'tools_web_locale'

export function isSupportedLocale(val: unknown): val is SupportedLocale {
  return val === 'zh-CN' || val === 'en-US'
}

export function detectInitialLocale(): SupportedLocale {
  // Puppeteer prerender must always render default zh-CN snapshot for SEO stability
  if (typeof navigator !== 'undefined' && navigator.webdriver) {
    return 'zh-CN'
  }
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (isSupportedLocale(saved)) return saved
  } catch {
    // ignore storage access errors
  }
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase()
    if (lang.startsWith('en')) return 'en-US'
  }
  return 'zh-CN'
}

const initialLocale = detectInitialLocale()

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
  },
})

let enLoaded = false
let enLoading: Promise<void> | null = null

export function ensureLocaleLoaded(locale: SupportedLocale): Promise<void> {
  if (locale !== 'en-US' || enLoaded) return Promise.resolve()
  if (!enLoading) {
    enLoading = import('./locales/en-US')
      .then((mod) => {
        i18n.global.setLocaleMessage('en-US', mod.default)
        enLoaded = true
      })
      .finally(() => {
        enLoading = null
      })
  }
  return enLoading
}

if (initialLocale === 'en-US') {
  void ensureLocaleLoaded('en-US')
}

function syncDocumentLang(locale: SupportedLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

syncDocumentLang(initialLocale)

export function getLocale(): SupportedLocale {
  return (i18n.global.locale.value as SupportedLocale) || 'zh-CN'
}

export function isEnglish(): boolean {
  return getLocale() === 'en-US'
}

export function setLocale(locale: SupportedLocale) {
  if (!isSupportedLocale(locale)) return
  void ensureLocaleLoaded(locale).then(() => {
    i18n.global.locale.value = locale
    syncDocumentLang(locale)
  })
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // ignore
  }
}

export function toggleLocale(): SupportedLocale {
  const next: SupportedLocale = getLocale() === 'zh-CN' ? 'en-US' : 'zh-CN'
  setLocale(next)
  return next
}

/**
 * Reactive locale helper for Vue components
 */
export function useLocale() {
  const locale = computed<SupportedLocale>({
    get: () => getLocale(),
    set: (val) => setLocale(val),
  })
  const isEn = computed(() => locale.value === 'en-US')
  const isZh = computed(() => locale.value === 'zh-CN')
  return {
    locale,
    isEn,
    isZh,
    setLocale,
    toggleLocale,
  }
}

export default i18n
