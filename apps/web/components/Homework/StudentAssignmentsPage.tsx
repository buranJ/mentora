'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, Backpack, Inbox, LoaderCircle } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import GeneralWrapperStyled from '@components/Objects/StyledElements/Wrappers/GeneralWrapper'
import { getAPIUrl, getUriWithOrg } from '@services/config/config'
import { apiFetch } from '@services/utils/ts/requests'
import { formatDate } from '@/lib/format'
import { AssignmentSummary, HomeworkStatus, assignmentLearningPath, assignmentStatus, parseAssignmentDueDate, sortAssignments } from '@services/courses/assignmentPresentation'

const filters: Array<'all' | HomeworkStatus> = ['all', 'todo', 'draft', 'submitted', 'reviewed', 'overdue']
const styles: Record<HomeworkStatus, string> = { todo: 'bg-blue-50 text-blue-700', draft: 'bg-slate-100 text-slate-700', submitted: 'bg-amber-50 text-amber-700', reviewed: 'bg-emerald-50 text-emerald-700', overdue: 'bg-rose-50 text-rose-700' }

export default function StudentAssignmentsPage({ orgslug }: { orgslug: string }) {
  const { t, i18n } = useTranslation()
  const session = useLHSession() as any
  const token = session?.data?.tokens?.access_token
  const [filter, setFilter] = useState<'all' | HomeworkStatus>('all')
  const query = useQuery({ queryKey: ['assignments', orgslug], queryFn: () => apiFetch(`${getAPIUrl()}assignments/org_slug/${orgslug}`, token), enabled: !!token && !!orgslug, staleTime: 30_000 })
  const all = useMemo(() => sortAssignments((query.data as AssignmentSummary[] | undefined) || []), [query.data])
  const visible = filter === 'all' ? all : all.filter((item) => assignmentStatus(item) === filter)

  return <GeneralWrapperStyled><main className="mx-auto w-full max-w-6xl py-6 sm:py-10" aria-labelledby="homework-page-title">
    <p className="mentora-eyebrow">{t('homework.student_eyebrow')}</p>
    <h1 id="homework-page-title" className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">{t('homework.title')}</h1>
    <p className="mt-2 text-sm text-gray-500">{t('homework.description')}</p>
    <div className="mt-6 flex gap-2 overflow-x-auto pb-2" role="group" aria-label={t('homework.filters_label')}>
      {filters.map((value) => <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`min-h-10 whitespace-nowrap rounded-full px-4 text-sm font-semibold ${filter === value ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 nice-shadow'}`}>{t(`homework.filter.${value}`)}</button>)}
    </div>
    {query.isLoading && <div className="mt-8 flex items-center gap-2 text-sm text-gray-500" role="status"><LoaderCircle className="animate-spin" size={17}/>{t('homework.loading')}</div>}
    {query.isError && <div className="mt-8 flex items-center gap-2 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert"><AlertCircle size={17}/>{t('homework.load_error')}</div>}
    {!query.isLoading && !query.isError && visible.length === 0 && <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-gray-200 bg-white p-10 text-center text-gray-500"><Inbox size={28}/><p className="mt-3 text-sm font-semibold">{filter === 'all' ? t('homework.empty') : t('homework.empty_filter')}</p></div>}
    <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
      {visible.map((item) => { const status = assignmentStatus(item); const due = parseAssignmentDueDate(item.due_date); return <article key={item.assignment_uuid} className="flex min-w-0 flex-col rounded-2xl bg-white p-5 nice-shadow">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles[status]}`}>{t(`homework.status.${status}`)}</span><span className="text-xs text-gray-400">{item.course_name}</span></div>
        <h2 className="mt-4 break-words text-lg font-bold text-gray-900">{item.title}</h2>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-gray-500">{item.description}</p>
        <dl className="mt-4 space-y-1 text-xs text-gray-500"><div><dt className="inline font-semibold">{t('homework.context')}:</dt> <dd className="inline">{item.chapter_name} · {item.activity_name}</dd></div>{due && <div><dt className="inline font-semibold">{t('homework.due')}:</dt> <dd className="inline">{formatDate(due.at, i18n.language, { dateStyle: due.hasTime ? 'medium' : 'long', timeStyle: due.hasTime ? 'short' : undefined })}</dd></div>}{Number(item.submission?.attempt_number || 0) > 1 && <div><dt className="inline font-semibold">{t('homework.attempt')}:</dt> <dd className="inline">{item.submission?.attempt_number}</dd></div>}{status === 'reviewed' && <><div><dt className="inline font-semibold">{t('homework.grade')}:</dt> <dd className="inline">{item.submission?.grade_display?.display_grade ?? item.submission?.grade}</dd></div>{item.submission?.overall_feedback && <div><dt className="inline font-semibold">{t('homework.feedback')}:</dt> <dd className="inline whitespace-pre-wrap">{item.submission.overall_feedback}</dd></div>}</>}</dl>
        <Link href={getUriWithOrg(orgslug, assignmentLearningPath(item))} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-800"><Backpack size={16}/>{t('homework.open')}</Link>
      </article> })}
    </div>
  </main></GeneralWrapperStyled>
}
