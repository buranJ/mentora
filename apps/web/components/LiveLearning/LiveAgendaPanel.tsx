'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, Radio, Users, Video } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getUriWithOrg } from '@services/config/config'
import {
  endLiveSession,
  getLiveAttendanceRoster,
  getOwnLiveAttendance,
  listLiveSessionAgenda,
  startLiveSession,
  type LiveSession,
} from '@services/live_learning/liveSessions'
import {
  formatAttendanceDuration,
  formatLiveSessionSchedule,
  localDayKey,
  resolvedTimeZone,
} from '@services/live_learning/liveSessionTime'

function statusLabel(session: LiveSession, t: (key: string) => string) {
  if (session.status === 'live') return t('live.status_live')
  if (session.status === 'ended') return t('live.status_ended')
  return t('live.status_scheduled')
}

function AttendanceDetails({ liveSession, management }: { liveSession: LiveSession; management: boolean }) {
  const { t, i18n } = useTranslation()
  const auth = useLHSession() as any
  const token = auth?.data?.tokens?.access_token as string | undefined
  const [open, setOpen] = useState(false)
  const roster = useQuery({
    queryKey: ['live-attendance', liveSession.session_uuid],
    queryFn: () => getLiveAttendanceRoster(liveSession.session_uuid, token!),
    enabled: management && open && !!token,
  })
  const own = useQuery({
    queryKey: ['live-attendance-own', liveSession.session_uuid],
    queryFn: () => getOwnLiveAttendance(liveSession.session_uuid, token!),
    enabled: !management && liveSession.status === 'ended' && !!token,
  })

  if (!management) {
    if (liveSession.status !== 'ended' || own.isLoading) return null
    if (own.isError) return <p className="mt-2 text-xs text-red-700">{t('live.attendance_load_failed')}</p>
    return <div className="mt-2 flex items-center gap-2 text-xs text-[var(--mentora-ink-soft)]">
      <CheckCircle2 size={14} className={own.data?.joined ? 'text-emerald-600' : 'text-neutral-400'} />
      {own.data?.joined
        ? t('live.attendance_you_joined', { duration: formatAttendanceDuration(own.data.total_duration_seconds, i18n.language) })
        : t('live.attendance_you_absent')}
    </div>
  }

  if (liveSession.status !== 'ended') return null
  return <div className="mt-3 border-t border-[var(--mentora-line)] pt-3">
    <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mentora-brand-strong)]">
      <Users size={14} /> {open ? t('live.attendance_hide') : t('live.attendance_show')}
    </button>
    {open && <div className="mt-3 space-y-2">
      {roster.isLoading && <p className="text-xs text-neutral-500">{t('live.attendance_loading')}</p>}
      {roster.isError && <p className="text-xs text-red-700">{t('live.attendance_load_failed')}</p>}
      {roster.data?.map((entry) => <div key={entry.user.user_uuid} className="flex flex-col gap-1 rounded-lg bg-neutral-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-medium text-[var(--mentora-ink)]">{`${entry.user.first_name} ${entry.user.last_name}`.trim() || entry.user.username}</span>
        <span className="text-xs text-[var(--mentora-ink-soft)]">
          {entry.joined
            ? t('live.attendance_duration_joins', { duration: formatAttendanceDuration(entry.total_duration_seconds, i18n.language), count: entry.join_count })
            : t('live.attendance_absent')}
        </span>
      </div>)}
      {roster.data?.length === 0 && <p className="text-xs text-neutral-500">{t('live.attendance_no_eligible')}</p>}
    </div>}
  </div>
}

function AgendaCard({ liveSession, orgslug, management, manageAll }: { liveSession: LiveSession; orgslug: string; management: boolean; manageAll: boolean }) {
  const { t, i18n } = useTranslation()
  const auth = useLHSession() as any
  const token = auth?.data?.tokens?.access_token as string | undefined
  const canManageSession = management && (manageAll || auth?.data?.user?.id === liveSession.instructor_id)
  const queryClient = useQueryClient()
  const statusMutation = useMutation({
    mutationFn: (action: 'start' | 'end') => action === 'start'
      ? startLiveSession(liveSession.session_uuid, token!)
      : endLiveSession(liveSession.session_uuid, token!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['live-agenda'] })
      queryClient.invalidateQueries({ queryKey: ['live-sessions', liveSession.course_uuid] })
    },
  })
  const roomHref = getUriWithOrg(orgslug, `/live/${liveSession.session_uuid}`)

  return <article className="rounded-xl border border-[var(--mentora-line)] bg-white p-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Video size={17} className="shrink-0 text-[var(--mentora-brand)]" />
          <h3 className="font-semibold text-[var(--mentora-ink)]">{liveSession.title}</h3>
        </div>
        <p className="mt-1 text-sm text-[var(--mentora-ink-soft)]">{liveSession.course_name}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--mentora-ink)]">
          <Clock3 size={14} /> {formatLiveSessionSchedule(liveSession, i18n.language)}
        </p>
        <p className="mt-1 text-xs text-[var(--mentora-ink-soft)]">
          {statusLabel(liveSession, t)} · {t('live.instructor', { name: liveSession.instructor_name })} · {resolvedTimeZone()}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {canManageSession && liveSession.status === 'scheduled' && <button type="button" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate('start')} className="rounded-lg bg-[var(--mentora-ink)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{t('live.start')}</button>}
        {canManageSession && liveSession.status === 'live' && <button type="button" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate('end')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-60">{t('live.end')}</button>}
        {liveSession.status === 'live' && <Link href={roomHref} className="rounded-lg bg-[var(--mentora-brand)] px-3 py-2 text-xs font-semibold text-white">{t('live.join')}</Link>}
        {canManageSession && <Link href={roomHref} className="rounded-lg border border-[var(--mentora-line)] px-3 py-2 text-xs font-semibold text-[var(--mentora-ink)]">{t('live.open')}</Link>}
      </div>
    </div>
    {statusMutation.isError && <p className="mt-2 text-xs text-red-700">{t('live.action_failed')}</p>}
    <AttendanceDetails liveSession={liveSession} management={canManageSession} />
  </article>
}

export default function LiveAgendaPanel({ orgslug, management = false, manageAll = false }: { orgslug: string; management?: boolean; manageAll?: boolean }) {
  const { t } = useTranslation()
  const auth = useLHSession() as any
  const token = auth?.data?.tokens?.access_token as string | undefined
  const [timing, setTiming] = useState<'upcoming' | 'past'>('upcoming')
  const agenda = useQuery({
    queryKey: ['live-agenda', orgslug, timing],
    queryFn: () => listLiveSessionAgenda(orgslug, timing, token!),
    enabled: !!token && !!orgslug,
  })
  const timeZone = resolvedTimeZone()
  const todayKey = localDayKey(new Date(), timeZone)
  const today = timing === 'upcoming' ? agenda.data?.filter((item) => item.scheduled_start_at && localDayKey(item.scheduled_start_at, timeZone) === todayKey) || [] : []
  const remaining = timing === 'upcoming' ? agenda.data?.filter((item) => !today.includes(item)) || [] : agenda.data || []

  return <section className="mentora-surface p-4 sm:p-5" aria-label={t('live.agenda')}>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2 font-semibold text-[var(--mentora-ink)]"><CalendarDays size={18} className="text-[var(--mentora-brand)]" /> {t('live.upcoming_lessons')}</div>
        <p className="mt-1 text-xs text-[var(--mentora-ink-soft)]">{t('live.agenda_timezone', { timezone: timeZone })}</p>
      </div>
      <div className="flex rounded-lg bg-neutral-100 p-1" role="tablist" aria-label={t('live.agenda_filter')}>
        {(['upcoming', 'past'] as const).map((value) => <button key={value} type="button" role="tab" aria-selected={timing === value} onClick={() => setTiming(value)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${timing === value ? 'bg-white text-[var(--mentora-ink)] shadow-sm' : 'text-neutral-500'}`}>{t(`live.${value}`)}</button>)}
      </div>
    </div>
    {agenda.isLoading && <p className="mt-4 text-sm text-neutral-500">{t('live.loading')}</p>}
    {agenda.isError && <p className="mt-4 text-sm text-red-700">{t('live.load_failed')}</p>}
    {!agenda.isLoading && agenda.data?.length === 0 && <div className="mt-4 rounded-xl border border-dashed border-[var(--mentora-line)] px-4 py-8 text-center"><Radio size={24} className="mx-auto text-neutral-300" /><p className="mt-2 text-sm text-neutral-500">{timing === 'past' ? t('live.empty_past') : t('live.empty_upcoming')}</p></div>}
    {today.length > 0 && <div className="mt-5 space-y-3"><h3 className="text-xs font-bold uppercase tracking-wide text-[var(--mentora-ink-soft)]">{t('live.today')}</h3>{today.map((item) => <AgendaCard key={item.session_uuid} liveSession={item} orgslug={orgslug} management={management} manageAll={manageAll} />)}</div>}
    {remaining.length > 0 && <div className="mt-5 space-y-3"><h3 className="text-xs font-bold uppercase tracking-wide text-[var(--mentora-ink-soft)]">{timing === 'past' ? t('live.past') : t('live.upcoming')}</h3>{remaining.map((item) => <AgendaCard key={item.session_uuid} liveSession={item} orgslug={orgslug} management={management} manageAll={manageAll} />)}</div>}
  </section>
}
