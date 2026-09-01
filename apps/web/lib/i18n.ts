'use client'

import { createInstance, type i18n as I18n } from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import ru from '../locales/ru.json'
import { loadDateLocale } from './format'
import { MENTORA_DEFAULT_LOCALE, normalizeLocale, SUPPORTED_LOCALES } from './locales'

export { MENTORA_DEFAULT_LOCALE, normalizeLocale } from './locales'

const LOCALE_LOADERS: Record<string, () => Promise<{ default: Record<string, unknown> }>> = {
  fr: () => import('../locales/fr.json'),
  de: () => import('../locales/de.json'),
  es: () => import('../locales/es.json'),
  ar: () => import('../locales/ar.json'),
  ja: () => import('../locales/ja.json'),
  pt: () => import('../locales/pt.json'),
  ru: () => import('../locales/ru.json'),
  zh: () => import('../locales/zh.json'),
  hi: () => import('../locales/hi.json'),
  ko: () => import('../locales/ko.json'),
  it: () => import('../locales/it.json'),
  tr: () => import('../locales/tr.json'),
  vi: () => import('../locales/vi.json'),
  id: () => import('../locales/id.json'),
  pl: () => import('../locales/pl.json'),
  uk: () => import('../locales/uk.json'),
  nl: () => import('../locales/nl.json'),
  th: () => import('../locales/th.json'),
  bn: () => import('../locales/bn.json'),
  fa: () => import('../locales/fa.json'),
  sk: () => import('../locales/sk.json'),
}

type LocaleResource = Record<string, unknown>

/**
 * Create a request-local i18next instance. The provider creates this instance
 * with the locale resolved by the server, before any translated child renders.
 * That keeps SSR HTML and the first browser render on the same resource.
 */
export function createMentoraI18n(initialLocale: string, initialResource?: LocaleResource): I18n {
  const locale = normalizeLocale(initialLocale)
  const resources: Record<string, { common: LocaleResource }> = {
    en: { common: en },
    ru: { common: ru },
  }
  if (initialResource && !resources[locale]) resources[locale] = { common: initialResource }

  const instance = createInstance()
  instance.use(initReactI18next).init({
    lng: locale,
    fallbackLng: MENTORA_DEFAULT_LOCALE,
    supportedLngs: SUPPORTED_LOCALES,
    resources,
    ns: ['common'],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    initAsync: false,
  })
  return instance
}

async function loadLocale(instance: I18n, lng: string) {
  const locale = normalizeLocale(lng)
  if (instance.hasResourceBundle(locale, 'common')) return locale
  const loader = LOCALE_LOADERS[locale]
  if (!loader) return MENTORA_DEFAULT_LOCALE

  const mod = await loader()
  instance.addResourceBundle(locale, 'common', mod.default, true, true)
  return locale
}

let activeI18n = createMentoraI18n(MENTORA_DEFAULT_LOCALE)

export function setActiveI18n(instance: I18n) {
  activeI18n = instance
}

export function getActiveI18n() {
  return activeI18n
}

function persistLanguagePreference(locale: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem('i18nextLng', locale)
    window.localStorage.setItem('i18nextLng_userPicked', locale)
  } catch {
    // Local storage can be unavailable in a sandboxed browser context.
  }
  document.cookie = `mentora_locale=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; SameSite=Lax`
}

export function hasExplicitLanguagePreference() {
  if (typeof window === 'undefined') return false
  return /(?:^|;\s*)mentora_locale=/.test(document.cookie)
}

/** Switch language after its resource is ready, avoiding a fallback-language flash. */
export async function changeLanguage(lng: string, options: { persist?: boolean } = {}) {
  const locale = await loadLocale(activeI18n, lng)
  await loadDateLocale(locale)
  await activeI18n.changeLanguage(locale)
  if (options.persist !== false) persistLanguagePreference(locale)
  return locale
}

export default activeI18n
