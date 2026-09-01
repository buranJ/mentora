'use client'

import React, { useEffect, useRef } from 'react'
import { I18nextProvider } from 'react-i18next'
import { createMentoraI18n, setActiveI18n } from '../../lib/i18n'
import { applyDocumentDirection } from '../../lib/direction'

export default function I18nProvider({
  children,
  initialLocale,
  initialResource,
}: {
  children: React.ReactNode
  initialLocale: string
  initialResource?: Record<string, unknown>
}) {
  const i18nRef = useRef<ReturnType<typeof createMentoraI18n> | null>(null)
  if (!i18nRef.current) i18nRef.current = createMentoraI18n(initialLocale, initialResource)
  const i18n = i18nRef.current

  // This assignment happens before descendant components render on both SSR
  // and hydration. Imperative callers (toasts and language menus) therefore
  // use the same instance as useTranslation().
  setActiveI18n(i18n)

  // React-i18next updates consumers itself. This listener only keeps the
  // document language and direction current after an explicit switch.
  useEffect(() => {
    applyDocumentDirection(i18n.language)

    const handleLanguageChanged = (lng: string) => {
      applyDocumentDirection(lng)
    }
    i18n.on('languageChanged', handleLanguageChanged)
    return () => {
      i18n.off('languageChanged', handleLanguageChanged)
    }
  }, [])

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
}
