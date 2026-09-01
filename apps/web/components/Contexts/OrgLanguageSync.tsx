'use client'

import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from './OrgContext'
import { changeLanguage, hasExplicitLanguagePreference, normalizeLocale } from '@/lib/i18n'

export default function OrgLanguageSync() {
  const org = useOrg() as any
  const { i18n } = useTranslation()

  const orgDefault: string | undefined =
    org?.config?.config?.customization?.general?.default_language ||
    org?.config?.config?.general?.default_language

  useEffect(() => {
    if (!orgDefault) return

    if (hasExplicitLanguagePreference()) return

    const locale = normalizeLocale(orgDefault)
    if (i18n.language.split('-')[0] !== locale) {
      void changeLanguage(locale, { persist: false })
    }
  }, [orgDefault])

  return null
}
