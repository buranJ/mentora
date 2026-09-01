'use client'

import { useTranslation } from 'react-i18next'

export default function AdminPageHeader({ section }: { section: 'users' | 'organizations' }) {
  const { t } = useTranslation()
  const titleKey = `admin_navigation.${section}`
  const descriptionKey = `admin_navigation.${section}_description`

  return (
    <div className="mb-8">
      <p className="mentora-eyebrow text-violet-300">Mentora · Superadmin</p>
      <h1 className="mt-1 text-2xl font-bold text-white">{t(titleKey)}</h1>
      <p className="mt-1 text-white/40">{t(descriptionKey)}</p>
    </div>
  )
}
