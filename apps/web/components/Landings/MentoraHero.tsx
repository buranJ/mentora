'use client'

import Link from 'next/link'
import { ArrowRight, LogIn, Radio, ClipboardCheck, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@components/Contexts/OrgContext'
import { getUriWithOrg } from '@services/config/config'
import { getCourseThumbnailMediaDirectory } from '@services/media/media'
import GeneratedCourseCover from '@components/Objects/Thumbnails/GeneratedCourseCover'

interface MentoraHeroProps {
  courses: any[]
  orgslug: string
}

/** Dark editorial hero for visitors who are not signed in. */
export default function MentoraHero({ courses, orgslug }: MentoraHeroProps) {
  const { t } = useTranslation()
  const org = useOrg() as any

  // The first three courses make the visual: uploaded covers where they
  // exist, generated covers otherwise.
  const covers = courses.slice(0, 3).map((course) => ({
    key: course.course_uuid as string,
    name: course.name as string,
    url: course.thumbnail_image
      ? getCourseThumbnailMediaDirectory(org?.org_uuid, course.course_uuid, course.thumbnail_image)
      : null,
  }))

  return (
    <section className="mentora-hero px-6 py-12 sm:px-10 sm:py-16 lg:px-16 lg:py-20" aria-labelledby="mentora-hero-title">
      <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col items-start">
          <span className="mentora-pill mentora-pill--accent">
            <Sparkles size={14} aria-hidden="true" />
            {t('mentora_home.hero_eyebrow')}
          </span>
          <h1 id="mentora-hero-title" className="mentora-display mentora-hero-title mt-6 max-w-[17ch]">
            {t('mentora_home.hero_title')}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--mentora-night-ink-soft)] sm:text-lg">
            {t('mentora_home.hero_subtitle')}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#courses" className="mentora-btn mentora-btn--light">
              {t('mentora_home.hero_cta_courses')}
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <Link href={getUriWithOrg(orgslug, '/login')} className="mentora-btn mentora-btn--ghost-night">
              <LogIn size={18} aria-hidden="true" />
              {t('auth.sign_in')}
            </Link>
          </div>
          <ul className="mt-10 flex flex-wrap gap-2" aria-label={t('mentora_home.hero_facts_label')}>
            {courses.length > 0 && (
              <li className="mentora-pill mentora-pill--night">
                {t('mentora_home.hero_courses_count', { count: courses.length })}
              </li>
            )}
            <li className="mentora-pill mentora-pill--night">
              <Radio size={14} aria-hidden="true" />
              {t('mentora_home.hero_fact_live')}
            </li>
            <li className="mentora-pill mentora-pill--night">
              <ClipboardCheck size={14} aria-hidden="true" />
              {t('mentora_home.hero_fact_homework')}
            </li>
          </ul>
        </div>

        {covers.length > 0 && (
          <div className="mentora-hero-stack mx-auto hidden w-full max-w-lg lg:block" aria-hidden="true">
            {covers.map((cover) => (
              <div key={cover.key} style={cover.url ? { backgroundImage: `url(${cover.url})` } : undefined}>
                {!cover.url && <GeneratedCourseCover seed={cover.key} title={cover.name} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
