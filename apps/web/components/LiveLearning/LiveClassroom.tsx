'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LiveKitRoom, RoomAudioRenderer, VideoConference, useParticipants } from '@livekit/components-react'
import { AlertTriangle, LoaderCircle, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getUriWithOrg } from '@services/config/config'
import { endLiveSession, getLiveSession, joinLiveSession, startLiveSession, type LiveJoinConfig, type LiveSession } from '@services/live_learning/liveSessions'

function ParticipantsCount() {
  const participants = useParticipants()
  const { t } = useTranslation()
  return <span className="inline-flex items-center gap-1"><Users size={16} /> {t('live.participants', { count: participants.length })}</span>
}

function ErrorState({ message }: { message: string }) {
  const { t } = useTranslation()
  return <div className="mx-auto mt-16 max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-900"><AlertTriangle className="mx-auto mb-3" /><h1 className="font-semibold">{t('live.open_failed')}</h1><p className="mt-2 text-sm">{message}</p></div>
}

export default function LiveClassroom({ orgslug, sessionUuid }: { orgslug: string; sessionUuid: string }) {
  const { t } = useTranslation()
  const router = useRouter()
  const appSession = useLHSession() as any
  const accessToken = appSession?.data?.tokens?.access_token as string | undefined
  const currentUserId = appSession?.data?.user?.id as number | undefined
  const [liveSession, setLiveSession] = useState<LiveSession | null>(null)
  const [joinConfig, setJoinConfig] = useState<LiveJoinConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [ending, setEnding] = useState(false)

  const load = useCallback(async () => {
    if (!accessToken) return
    setLoading(true)
    setError(null)
    try {
      const result = await getLiveSession(sessionUuid, accessToken)
      setLiveSession(result)
      if (result.status === 'live' || result.instructor_id === currentUserId) setJoinConfig(await joinLiveSession(sessionUuid, accessToken))
    } catch (cause: any) {
      setError(cause?.message || t('live.open_failed'))
    } finally {
      setLoading(false)
    }
  }, [accessToken, currentUserId, sessionUuid, t])

  useEffect(() => { void load() }, [load])

  const start = async () => {
    if (!accessToken) return
    setLoading(true)
    try { await startLiveSession(sessionUuid, accessToken); await load() }
    catch (cause: any) { setError(cause?.message || t('live.open_failed')); setLoading(false) }
  }
  const end = async () => {
    if (!accessToken) return
    setEnding(true)
    try { setLiveSession(await endLiveSession(sessionUuid, accessToken)); setJoinConfig(null) }
    catch (cause: any) { setError(cause?.message || t('live.open_failed')) }
    finally { setEnding(false) }
  }
  const leave = () => {
    setJoinConfig(null)
    if (liveSession?.course_uuid) router.push(getUriWithOrg(orgslug, `/course/${liveSession.course_uuid.replace(/^course_/, '')}`))
    else router.back()
  }

  if (appSession?.status === 'loading' || loading) return <div className="mentora-student flex min-h-[50vh] items-center justify-center gap-2"><LoaderCircle className="animate-spin text-[var(--mentora-brand)]" /> {t('live.connection_loading')}</div>
  if (!accessToken) return <ErrorState message={t('live.sign_in_required')} />
  if (error) return <ErrorState message={error} />
  if (!liveSession) return <ErrorState message={t('live.not_found')} />
  if (liveSession.status === 'ended') return <ErrorState message={t('live.already_ended')} />
  if (liveSession.status === 'scheduled' && liveSession.instructor_id !== currentUserId) return <ErrorState message={t('live.not_started')} />
  if (liveSession.status === 'scheduled') return <div className="mentora-surface mx-auto mt-16 max-w-lg p-7 text-center"><h1 className="text-xl font-semibold">{liveSession.title}</h1><p className="mt-2 text-neutral-600">{t('live.scheduled_hint')}</p><button onClick={start} className="mt-5 rounded-lg bg-[var(--mentora-brand)] px-4 py-2 font-medium text-white hover:bg-[var(--mentora-brand-strong)]">{t('live.start')}</button></div>
  if (!joinConfig) return <ErrorState message={t('live.join_permission_failed')} />

  return <div className="mentora-student mx-auto max-w-7xl p-3 md:p-6" data-lk-theme="default">
    <LiveKitRoom serverUrl={joinConfig.server_url} token={joinConfig.token} connect audio={false} video={false} onError={() => setError(t('live.connection_failed'))} onDisconnected={() => setJoinConfig(null)} className="mentora-live-shell min-h-[78vh] overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[#171d30] px-5 py-4 text-white"><div><p className="text-xs font-semibold uppercase tracking-[.08em] text-white/65">{t('live.session')}</p><h1 className="font-semibold">{liveSession.title}</h1><p className="text-sm text-white/70">{t('live.instructor', { name: liveSession.instructor_name })}</p></div><ParticipantsCount /></header>
      <div className="p-2"><VideoConference /></div>
      <RoomAudioRenderer />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 bg-[#171d30] px-5 py-4 text-sm text-white"><span className="text-white/70">{t('live.controls')}</span><div className="flex gap-2"><button onClick={leave} className="rounded-lg bg-white/15 px-3 py-1.5 hover:bg-white/25">{t('live.leave')}</button>{joinConfig.is_instructor && <button disabled={ending} onClick={end} className="rounded-lg bg-red-600 px-3 py-1.5 disabled:opacity-60">{ending ? t('live.ending') : t('live.end')}</button>}</div></div>
    </LiveKitRoom>
  </div>
}
