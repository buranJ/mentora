'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'
import { Radio, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getUriWithOrg } from '@services/config/config'
import { getCourseRights } from '@services/courses/courses'
import { createLiveSession, listLiveSessions, type LiveSession } from '@services/live_learning/liveSessions'
import { formatLiveSessionSchedule } from '@services/live_learning/liveSessionTime'

function sessionLabel(session: LiveSession, t: (key: string) => string) {
  if (session.status === 'live') return t('live.status_live')
  if (session.status === 'ended') return t('live.status_ended')
  return t('live.status_scheduled')
}

export default function LiveSessionsPanel({ courseUuid, courseName, orgslug }: { courseUuid: string; courseName: string; orgslug: string }) {
  const { t, i18n } = useTranslation()
  const session = useLHSession() as any
  const accessToken = session?.data?.tokens?.access_token as string | undefined
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(() => `${t('live.session')}: ${courseName}`)
  const [scheduledAt, setScheduledAt] = useState('')
  const [scheduledEndAt, setScheduledEndAt] = useState('')
  const [scheduledTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const sessionsQuery = useQuery({ queryKey: ['live-sessions', courseUuid], queryFn: () => listLiveSessions(courseUuid, accessToken!), enabled: !!accessToken && !!courseUuid })
  const rightsQuery = useQuery({ queryKey: ['course-rights', courseUuid], queryFn: () => getCourseRights(courseUuid, accessToken!), enabled: !!accessToken && !!courseUuid })
  const canManage = rightsQuery.data?.permissions?.update === true
  const createMutation = useMutation({
    mutationFn: () => createLiveSession(courseUuid, {
      title: title.trim(),
      scheduled_start_at: new Date(scheduledAt).toISOString(),
      scheduled_end_at: scheduledEndAt ? new Date(scheduledEndAt).toISOString() : null,
      scheduled_timezone: scheduledTimezone,
    }, accessToken!),
    onSuccess: () => { setOpen(false); queryClient.invalidateQueries({ queryKey: ['live-sessions', courseUuid] }) },
  })
  const submit = (event: FormEvent) => { event.preventDefault(); if (title.trim()) createMutation.mutate() }

  return <section className="mentora-surface p-5 space-y-3" aria-label={t('live.sessions')}>
    <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 font-semibold text-[var(--mentora-ink)]"><Radio size={18} className="text-[var(--mentora-brand)]" /> {t('live.sessions')}</div>{canManage && <button type="button" onClick={() => setOpen((value) => !value)} className="rounded-lg bg-[var(--mentora-ink)] px-3 py-1.5 text-sm font-medium text-white hover:bg-[var(--mentora-brand-strong)]">{t('live.create')}</button>}</div>
    {open && canManage && <form onSubmit={submit} className="space-y-3 rounded-[var(--mentora-radius-md)] bg-[var(--mentora-surface-muted)] p-4"><label className="block text-sm font-medium">{t('live.title')}<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} required className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1.5" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">{t('live.scheduled_at')}<input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1.5" /></label><label className="block text-sm font-medium">{t('live.scheduled_end_at')}<input type="datetime-local" value={scheduledEndAt} min={scheduledAt || undefined} onChange={(event) => setScheduledEndAt(event.target.value)} className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1.5" /></label></div><p className="text-xs text-neutral-500">{t('live.schedule_timezone', { timezone: scheduledTimezone })}</p>{createMutation.error && <p className="text-sm text-red-700">{t('live.create_failed')}</p>}<button disabled={createMutation.isPending} className="mentora-btn mentora-btn--primary !min-h-9 !px-4 !py-1.5 text-sm disabled:opacity-60">{createMutation.isPending ? t('live.creating') : t('live.save')}</button></form>}
    {sessionsQuery.isLoading && <p className="text-sm text-neutral-500">{t('live.loading')}</p>}
    {sessionsQuery.isError && <p className="text-sm text-red-700">{t('live.load_failed')}</p>}
    {!sessionsQuery.isLoading && !sessionsQuery.data?.length && <p className="text-sm text-neutral-500">{t('live.empty')}</p>}
    <div className="space-y-2">{sessionsQuery.data?.map((liveSession) => <Link key={liveSession.session_uuid} href={getUriWithOrg(orgslug, `/live/${liveSession.session_uuid}`)} className="block rounded-xl border border-[var(--mentora-line)] p-3 hover:border-[var(--mentora-brand)] hover:bg-[var(--mentora-brand-soft)]"><div className="flex items-start gap-2"><Video size={16} className="mt-0.5 text-[var(--mentora-brand)]" /><div className="min-w-0"><p className="font-medium text-[var(--mentora-ink)] truncate">{liveSession.title}</p><p className="text-xs text-[var(--mentora-ink-soft)]">{sessionLabel(liveSession, t)} · {t('live.instructor', { name: liveSession.instructor_name })}</p>{liveSession.scheduled_start_at && <p className="mt-1 text-xs text-[var(--mentora-ink-soft)]">{formatLiveSessionSchedule(liveSession, i18n.language)}</p>}</div></div></Link>)}</div>
  </section>
}
