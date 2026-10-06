'use client'

import Link from 'next/link'
import { ArrowRight, BookOpen } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { useTrail } from '@/hooks/queries/useTrail'
import { queryKeys } from '@/lib/query/keys'
import { getCourseMetadata } from '@services/courses/courses'
import { countCompletedSteps, findNextIncompleteActivity } from '@services/courses/courseProgress'
import { getUriWithOrg } from '@services/config/config'

export default function ContinueLearningPanel({ orgslug, orgId }: { orgslug: string; orgId: number }) {
  const { t } = useTranslation()
  const session = useLHSession() as any
  const token = session?.data?.tokens?.access_token
  const trail = useTrail(orgId)
  const run = (trail.data?.runs ?? [])
    .filter((item: any) => item.status === 'STATUS_IN_PROGRESS' &&
      item.course?.course_uuid && item.course_total_steps > countCompletedSteps(item.steps))
    .sort((a: any, b: any) => String(b.update_date ?? '').localeCompare(String(a.update_date ?? '')))[0]
  const courseUuid = run?.course?.course_uuid as string | undefined
  const courseId = courseUuid?.replace(/^course_/, '')
  const course = useQuery({
    queryKey: queryKeys.courses.meta(courseId ?? ''),
    queryFn: () => getCourseMetadata(courseId!, {}, token, { slim: true }),
    enabled: !!courseId && !!token,
    staleTime: 60_000,
  })
  const nextActivity = findNextIncompleteActivity(course.data, run?.steps)

  if (trail.isError) {
    return <div className="mentora-surface p-4 text-sm text-red-700" role="alert">
      {t('common.load_failed')}
      <button type="button" onClick={() => void trail.refetch()} className="ms-2 font-semibold underline">{t('common.retry')}</button>
    </div>
  }
  if (!run) return null
  if (course.isError) {
    return <div className="mentora-surface p-4 text-sm text-red-700" role="alert">
      {t('common.load_failed')}
      <button type="button" onClick={() => void course.refetch()} className="ms-2 font-semibold underline">{t('common.retry')}</button>
    </div>
  }
  if (!nextActivity || !courseId) return null

  return <section className="mentora-surface flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between" aria-label={t('courses.continue_learning')}>
    <div className="flex min-w-0 items-start gap-3">
      <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700"><BookOpen size={20} aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="mentora-eyebrow">{t('courses.continue_learning')}</p>
        <h2 className="mt-1 font-semibold text-gray-900" dir="auto">{run.course.name}</h2>
        <p className="mt-1 text-sm text-gray-600" dir="auto">{nextActivity.name}</p>
      </div>
    </div>
    <Link
      href={`${getUriWithOrg(orgslug, '')}/course/${courseId}/activity/${nextActivity.activity_uuid.replace(/^activity_/, '')}`}
      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
    >
      {t('activities.next_activity')}<ArrowRight size={16} aria-hidden="true" />
    </Link>
  </section>
}
