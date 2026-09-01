import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { createMentoraI18n } from '../lib/i18n.ts'
import { MENTORA_DEFAULT_LOCALE, resolveMentoraLocale } from '../lib/locales.ts'

describe('Mentora locale bootstrap', () => {
  test('defaults to Russian and initializes the same resource synchronously', () => {
    const i18n = createMentoraI18n(MENTORA_DEFAULT_LOCALE)
    expect(i18n.language).toBe('ru')
    expect(i18n.t('common.home')).toBe('Главная')
  })

  test('uses explicit preference before organization language and keeps English valid', () => {
    expect(resolveMentoraLocale({ organizationLocale: 'en' })).toBe('en')
    expect(resolveMentoraLocale({ userPreference: 'en', organizationLocale: 'ru' })).toBe('en')
    expect(resolveMentoraLocale({ organizationLocale: 'not-a-locale' })).toBe('ru')
  })

  test('does not reintroduce browser language detection after SSR', async () => {
    const [i18n, layout, provider] = await Promise.all([
      readFile(new URL('../lib/i18n.ts', import.meta.url), 'utf8'),
      readFile(new URL('../app/layout.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../components/Contexts/I18nContext.tsx', import.meta.url), 'utf8'),
    ])
    expect(i18n).not.toContain('i18next-browser-languagedetector')
    expect(layout).toContain('resolveInitialLocale()')
    expect(layout).toContain('initialLocale={initialLocale}')
    expect(provider).toContain('createMentoraI18n(initialLocale, initialResource)')
  })
})
