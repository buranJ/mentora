'use client'

import React from 'react'
import GeneralWrapperStyled from '@components/Objects/StyledElements/Wrappers/GeneralWrapper'
import CourseThumbnail from '@components/Objects/Thumbnails/CourseThumbnail'
import AuthenticatedClientElement from '@components/Security/AuthenticatedClientElement'
import NewCourseButton from '@components/Objects/StyledElements/Buttons/NewCourseButton'
import ContentPlaceHolderIfUserIsNotAdmin from '@components/Objects/ContentPlaceHolder'
import Link from 'next/link'
import { getUriWithOrg } from '@services/config/config'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookCopy, LogIn } from 'lucide-react'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import LiveAgendaPanel from '@components/LiveLearning/LiveAgendaPanel'
import HomeworkPanel from '@components/Homework/HomeworkPanel'
import ContinueLearningPanel from '@components/Landings/ContinueLearningPanel'
import MentoraHero from '@components/Landings/MentoraHero'
import MentoraFeatures from '@components/Landings/MentoraFeatures'

interface LandingClassicProps {
  courses: any[]
  orgslug: string
  org_id: string | number
}

function LandingClassic({ courses, orgslug, org_id }: LandingClassicProps) {
  const { t } = useTranslation()
  const session = useLHSession() as any
  const isAuthenticated = session?.status === 'authenticated'
  const sessionUser = session?.data?.user
  const greetingName = sessionUser?.first_name || sessionUser?.username || ''

  // Limit to 12 courses (4x3 grid) for the home page
  const displayedCourses = courses.slice(0, 12)

  return (
    <div className="w-full">
      <GeneralWrapperStyled>
        {!isAuthenticated && <div className="mb-14"><MentoraHero courses={courses} orgslug={orgslug} /></div>}
        {isAuthenticated && <header className="mb-8">
          <h1 className="mentora-display text-3xl text-[var(--mentora-ink)] sm:text-4xl" dir="auto">
            {greetingName ? t('mentora_home.greeting', { name: greetingName }) : t('mentora_home.greeting_anonymous')}
          </h1>
          <p className="mt-2 text-[var(--mentora-ink-soft)]">{t('mentora_home.greeting_subtitle')}</p>
        </header>}
        {isAuthenticated && <div className="mb-12 space-y-4">
          <ContinueLearningPanel orgslug={orgslug} orgId={Number(org_id)} />
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <LiveAgendaPanel orgslug={orgslug} />
            <HomeworkPanel orgslug={orgslug} />
          </div>
        </div>}
        {/* Courses */}
        <section id="courses" className="flex scroll-mt-24 flex-col" aria-labelledby="mentora-courses-title">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="mentora-pill">{t('mentora_home.courses_eyebrow')}</span>
              <h2 id="mentora-courses-title" className="mentora-display mt-3 text-3xl text-[var(--mentora-ink)] sm:text-4xl">
                {t('courses.courses')}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <AuthenticatedClientElement
                ressourceType="courses"
                action="create"
                checkMethod="roles"
                orgId={org_id}
              >
                <Link href={getUriWithOrg(orgslug, '/courses?new=true')}>
                  <NewCourseButton />
                </Link>
              </AuthenticatedClientElement>
              {courses.length > 0 && (
                <Link href={getUriWithOrg(orgslug, '/courses')} className="mentora-btn mentora-btn--primary">
                  {t('courses.view_all_courses')}{courses.length > 12 ? ` (${courses.length})` : ''}
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
          <div className="mentora-course-grid">
            {displayedCourses.map((course: any) => (
              <div key={course.course_uuid} className="flex">
                <CourseThumbnail course={course} orgslug={orgslug} />
              </div>
            ))}
            {courses.length === 0 && (
              <div className="col-span-full flex flex-col justify-center items-center py-12 px-4 border-2 border-dashed border-[var(--mentora-line)] rounded-[var(--mentora-radius-lg)] bg-[var(--mentora-surface)]/60">
                <div className="p-4 bg-white rounded-full nice-shadow mb-4">
                  {isAuthenticated ? (
                    <BookCopy className="w-8 h-8 text-gray-300" strokeWidth={1.5} />
                  ) : (
                    <LogIn className="w-8 h-8 text-gray-300" strokeWidth={1.5} />
                  )}
                </div>
                <h1 className="text-xl font-bold text-gray-600 mb-2">
                  {isAuthenticated
                    ? t('courses.no_courses')
                    : t('courses.sign_in_to_see_courses', 'Log in to see your courses')}
                </h1>
                {/* Anonymous visitors only ever receive PUBLIC courses from the API,
                    so an empty list here usually means "sign in", not "empty academy". */}
                <p className="text-md text-gray-400 mb-6 text-center max-w-xs">
                  {isAuthenticated ? (
                    <ContentPlaceHolderIfUserIsNotAdmin text={t('courses.create_courses_placeholder')} />
                  ) : (
                    t(
                      'courses.sign_in_to_see_courses_description',
                      'Courses in this academy may only be visible once you are signed in.',
                    )
                  )}
                </p>
                {!isAuthenticated && (
                  <Link
                    href={getUriWithOrg(orgslug, '/login')}
                    className="mentora-btn mentora-btn--primary"
                  >
                    <LogIn size={16} />
                    {t('auth.sign_in', 'Sign in')}
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
        {!isAuthenticated && <MentoraFeatures />}
      </GeneralWrapperStyled>
    </div>
  )
}

export default LandingClassic
