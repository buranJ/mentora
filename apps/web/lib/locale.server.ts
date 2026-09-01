import 'server-only'

import { cookies, headers } from 'next/headers'
import { getOrganizationContextInfoWithoutCredentials } from '@services/organizations/orgs'
import { normalizeLocale, resolveMentoraLocale } from './locales'

const SERVER_LOCALE_LOADERS: Record<string, () => Promise<{ default: Record<string, unknown> }>> = {
  fr: () => import('../locales/fr.json'), de: () => import('../locales/de.json'),
  es: () => import('../locales/es.json'), ar: () => import('../locales/ar.json'),
  ja: () => import('../locales/ja.json'), pt: () => import('../locales/pt.json'),
  zh: () => import('../locales/zh.json'), hi: () => import('../locales/hi.json'),
  ko: () => import('../locales/ko.json'), it: () => import('../locales/it.json'),
  tr: () => import('../locales/tr.json'), vi: () => import('../locales/vi.json'),
  id: () => import('../locales/id.json'), pl: () => import('../locales/pl.json'),
  uk: () => import('../locales/uk.json'), nl: () => import('../locales/nl.json'),
  th: () => import('../locales/th.json'), bn: () => import('../locales/bn.json'),
  fa: () => import('../locales/fa.json'), sk: () => import('../locales/sk.json'),
}

function orgDefaultLanguage(org: any): string | undefined {
  return org?.config?.config?.customization?.general?.default_language
    || org?.config?.config?.general?.default_language
}

/**
 * Locale precedence is explicit user preference, organization language, then
 * the Mentora Russian default. Browser navigator settings are intentionally
 * excluded: they are unavailable during SSR and must not reverse an org's UI.
 */
export async function resolveInitialLocale() {
  const cookieStore = await cookies()
  const preferred = cookieStore.get('mentora_locale')?.value

  if (preferred) return normalizeLocale(preferred)

  const requestHeaders = await headers()
  const orgSlug = requestHeaders.get('x-lh-org') || cookieStore.get('LH_org')?.value
  let organizationLocale: string | undefined
  if (orgSlug) {
    try {
      const org = await getOrganizationContextInfoWithoutCredentials(orgSlug)
      organizationLocale = orgDefaultLanguage(org)
    } catch {
      // A locale lookup cannot make a page unavailable; Russian remains safe.
    }
  }
  return resolveMentoraLocale({ organizationLocale })
}

export async function loadInitialLocaleResource(locale: string) {
  const normalized = normalizeLocale(locale)
  if (normalized === 'ru' || normalized === 'en') return undefined
  return (await SERVER_LOCALE_LOADERS[normalized]()).default
}
