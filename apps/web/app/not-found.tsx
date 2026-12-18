'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import MentoraLogo from '@components/Brand/MentoraLogo'

export default function NotFound() {
  const { t } = useTranslation()

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[var(--mentora-canvas)] p-4 sm:p-8">
      <section className="mentora-hero flex w-full max-w-4xl flex-col items-center px-6 py-16 text-center sm:px-12 sm:py-20">
        <MentoraLogo className="text-white" iconClassName="h-9 w-12 rounded bg-white p-1" wordmarkClassName="text-2xl" />
        <p className="mentora-display mt-12 bg-[image:var(--mentora-accent-gradient)] bg-clip-text text-[clamp(5rem,16vw,10rem)] leading-none text-transparent">
          404
        </p>
        <h1 className="mentora-display mt-6 text-2xl sm:text-3xl">{t('not_found.title')}</h1>
        <p className="mt-4 max-w-md text-[var(--mentora-night-ink-soft)]">{t('not_found.text')}</p>
        <Link href="/" className="mentora-btn mentora-btn--light mt-10">
          {t('not_found.cta')}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    </main>
  )
}
