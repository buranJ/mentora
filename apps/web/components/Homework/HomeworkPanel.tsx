'use client'

import Link from 'next/link'
import { AlertCircle, Backpack, CheckCircle2, Clock3, Inbox, LoaderCircle } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getAPIUrl, getUriWithOrg } from '@services/config/config'
import { apiFetch } from '@services/utils/ts/requests'
import { formatDate } from '@/lib/format'
import {
  AssignmentSummary,
  assignmentLearningPath,
  assignmentStatus,
  parseAssignmentDueDate,
  sortAssignments,
} from '@services/courses/assignmentPresentation'

type ReviewRow = {
  assignment_uuid: string
  assignment_title: string
  course_name: string
  submission_status: string
  submitted_at: string
  attempt_number: number
  student: { username: string; first_name?: string; last_name?: string }
}

const STATUS_STYLES = {
  todo: 'bg-blue-50 text-blue-700',
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-amber-50 text-amber-700',
  reviewed: 'bg-emerald-50 text-emerald-700',
  overdue: 'bg-rose-50 text-rose-700',
}

export default function HomeworkPanel({ orgslug, management = false }: { orgslug: string; management?: boolean }) {
  const { t, i18n } = useTranslation()
  const session = useLHSession() as any
  const token = session?.data?.tokens?.access_token
  const query = useQuery({
    queryKey: management ? ['assignment-review-queue', orgslug] : ['assignments', orgslug],
    queryFn: () => apiFetch(
      `${getAPIUrl()}assignments/${management ? 'review/org_slug' : 'org_slug'}/${orgslug}`,
      token,
    ),
    enabled: !!orgslug && !!token,
    staleTime: 30_000,
  })

  const reviewRows = management
    ? ((query.data as ReviewRow[] | undefined) || []).filter((row) => ['SUBMITTED', 'LATE'].includes(row.submission_status))
    : []
  const assignments = management ? [] : sortAssignments((query.data as AssignmentSummary[] | undefined) || [])
  const rows = management ? reviewRows.slice(0, 5) : assignments.slice(0, 5)

  return (
    <section className="rounded-2xl bg-white nice-shadow p-4 sm:p-5" aria-labelledby={management ? 'review-heading' : 'homework-heading'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mentora-eyebrow">{t(management ? 'homework.teacher_eyebrow' : 'homework.student_eyebrow')}</p>
          <h2 id={management ? 'review-heading' : 'homework-heading'} className="mt-1 text-lg font-bold text-gray-900">
            {t(management ? 'homework.review_required' : 'homework.title')}
            {management && !query.isLoading ? ` — ${reviewRows.length}` : ''}
          </h2>
        </div>
        {!management && !query.isLoading && assignments.length > 0 && (
          <Link href={getUriWithOrg(orgslug, '/assignments')} className="text-sm font-semibold text-gray-700 hover:text-black">
            {t('homework.view_all')}
          </Link>
        )}
        {management && (
          <Link href={getUriWithOrg(orgslug, '/dash/assignments')} className="text-sm font-semibold text-gray-700 hover:text-black">
            {t('homework.manage_assignments')}
          </Link>
        )}
      </div>

      {query.isLoading && (
        <div className="mt-5 flex items-center gap-2 text-sm text-gray-500" role="status">
          <LoaderCircle className="animate-spin" size={16} />{t('homework.loading')}
        </div>
      )}
      {query.isError && (
        <div className="mt-5 flex items-center gap-2 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          <AlertCircle size={16} />{t('homework.load_error')}
        </div>
      )}
      {!query.isLoading && !query.isError && rows.length === 0 && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed border-gray-200 p-5 text-sm text-gray-500">
          <Inbox size={19} aria-hidden="true" />
          {t(management ? 'homework.no_reviews' : 'homework.empty')}
        </div>
      )}

      <div className="mt-4 divide-y divide-gray-100">
        {management ? reviewRows.slice(0, 5).map((row) => {
          const name = [row.student.first_name, row.student.last_name].filter(Boolean).join(' ') || row.student.username
          return (
            <div key={`${row.assignment_uuid}-${row.student.username}`} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900">{row.assignment_title}</p>
                <p className="mt-1 text-xs text-gray-500">{name} · {row.course_name} · {formatDate(new Date(row.submitted_at), i18n.language)}</p>
              </div>
              <Link href={getUriWithOrg(orgslug, `/dash/assignments/${row.assignment_uuid.replace(/^assignment_/, '')}?subpage=submissions`)} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800">
                {t('homework.review')}
              </Link>
            </div>
          )
        }) : assignments.slice(0, 5).map((item) => {
          const status = assignmentStatus(item)
          const due = parseAssignmentDueDate(item.due_date)
          return (
            <div key={item.assignment_uuid} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-gray-900">{item.title}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLES[status]}`}>{t(`homework.status.${status}`)}</span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {item.course_name}
                  {due ? ` · ${t('homework.due')}: ${formatDate(due.at, i18n.language, { dateStyle: due.hasTime ? 'medium' : 'long', timeStyle: due.hasTime ? 'short' : undefined })}` : ''}
                  {status === 'reviewed' && item.submission?.grade_display?.display_grade ? ` · ${t('homework.grade')}: ${item.submission.grade_display.display_grade}` : ''}
                </p>
              </div>
              <Link href={getUriWithOrg(orgslug, assignmentLearningPath(item))} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800">
                {status === 'reviewed' ? <CheckCircle2 size={14} /> : status === 'overdue' ? <Clock3 size={14} /> : <Backpack size={14} />}
                {t('homework.open')}
              </Link>
            </div>
          )
        })}
      </div>
    </section>
  )
}
