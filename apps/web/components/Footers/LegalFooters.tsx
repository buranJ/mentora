'use client'
import React from 'react'
import { useTranslation } from 'react-i18next'

export function AuthFooter({ className = '' }: { className?: string }) {
  void className
  return null
}

export function CopyrightFooter({
  year,
  className = '',
  tone = 'light',
}: {
  year: number
  className?: string
  // `light` → dark text on light bg; `dark` → light text on dark bg.
  tone?: 'light' | 'dark'
}) {
  const { t } = useTranslation()
  const base = tone === 'dark' ? 'text-white/40' : 'text-black/35'
  return (
    <footer className={`w-full py-6 px-6 ${className}`}>
      <div className="flex items-center justify-center text-[13px] font-medium">
        <p className={base}>
          {t('common.copyright', { defaultValue: '© {{year}} Mentora', year })}
        </p>
      </div>
    </footer>
  )
}
