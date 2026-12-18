'use client'

import { ShoppingBag } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Shown on /store when the organization has payments turned off. */
export default function StoreUnavailable() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--mentora-accent-soft)] text-[var(--mentora-accent-strong)]">
        <ShoppingBag size={28} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h2 className="mentora-display mb-2 text-xl text-[var(--mentora-ink)]">{t('store_page.unavailable_title')}</h2>
      <p className="max-w-sm text-sm text-[var(--mentora-ink-soft)]">{t('store_page.unavailable_text')}</p>
    </div>
  )
}
