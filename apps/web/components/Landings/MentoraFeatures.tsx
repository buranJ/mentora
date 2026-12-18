'use client'

import { Award, ClipboardCheck, Hammer, Radio } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const FEATURES = [
  { key: 'practice', Icon: Hammer },
  { key: 'live', Icon: Radio },
  { key: 'homework', Icon: ClipboardCheck },
  { key: 'certificate', Icon: Award },
] as const

/** "How it works" band shown to visitors below the course grid. */
export default function MentoraFeatures() {
  const { t } = useTranslation()

  return (
    <section
      className="mentora-hero mt-16 px-6 py-12 sm:px-10 sm:py-16 lg:px-16"
      aria-labelledby="mentora-features-title"
    >
      <span className="mentora-pill mentora-pill--night">{t('mentora_home.features_eyebrow')}</span>
      <h2 id="mentora-features-title" className="mentora-display mt-5 max-w-[18ch] text-3xl sm:text-4xl lg:text-5xl">
        {t('mentora_home.features_title')}
      </h2>
      <p className="mt-4 max-w-xl text-[var(--mentora-night-ink-soft)]">{t('mentora_home.features_subtitle')}</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {FEATURES.map(({ key, Icon }) => (
          <li key={key} className="mentora-feature-card">
            <span className="mentora-feature-icon">
              <Icon size={22} aria-hidden="true" />
            </span>
            <div>
              <h3 className="mentora-display text-lg">{t(`mentora_home.feature_${key}_title`)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--mentora-night-ink-soft)]">
                {t(`mentora_home.feature_${key}_text`)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
