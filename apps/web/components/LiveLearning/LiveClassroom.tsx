'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LiveKitRoom, RoomAudioRenderer, VideoConference, useConnectionState, useParticipants } from '@livekit/components-react'
import { AlertTriangle, LoaderCircle, Radio, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getUriWithOrg } from '@services/config/config'
import { endLiveSession, getLiveSession, joinLiveSession, startLiveSession, type LiveJoinConfig, type LiveSession } from '@services/live_learning/liveSessions'
import ConfirmationModal from '@components/Objects/StyledElements/ConfirmationModal/ConfirmationModal'
import LiveRecordingPanel from '@components/LiveLearning/LiveRecordingPanel'

function ParticipantsCount() {
  const participants = useParticipants()
  const { t } = useTranslation()
  return <span className="inline-flex items-center gap-1"><Users size={16} /> {t('live.participants', { count: participants.length })}</span>
}

function ConnectionStatus() {
  const connectionState = String(useConnectionState()).toLowerCase()
  const { t } = useTranslation()
  const label = connectionState.includes('reconnecting')
    ? t('live.reconnecting')
    : connectionState.includes('connecting')
      ? t('live.connecting')
      : connectionState.includes('disconnected')
        ? t('live.disconnected')
        : t('live.status_live')
  const isLive = label === t('live.status_live')

  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${isLive ? 'bg-emerald-400/15 text-emerald-200' : 'bg-amber-300/15 text-amber-100'}`}><Radio size={12} className={isLive ? 'text-emerald-300' : 'text-amber-200'} />{label}</span>
}

function ErrorState({ message }: { message: string }) {
  const { t } = useTranslation()
  return <div className="mx-auto mt-16 max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-900"><AlertTriangle className="mx-auto mb-3" /><h1 className="font-semibold">{t('live.open_failed')}</h1><p className="mt-2 text-sm">{message}</p></div>
}

function EndedState({ liveSession, token, isInstructor }: { liveSession: LiveSession; token: string; isInstructor: boolean }) {
  const { t } = useTranslation()
  return <div className="mentora-surface mx-auto my-8 max-w-3xl p-5 text-center sm:my-16 sm:p-7"><Radio className="mx-auto mb-3 text-[var(--mentora-brand)]" /><h1 className="text-xl font-semibold">{liveSession.title}</h1><p className="mt-2 text-neutral-600">{t('live.already_ended')}</p><LiveRecordingPanel sessionUuid={liveSession.session_uuid} token={token} isInstructor={isInstructor} sessionIsLive={false} /></div>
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
  const [mediaNotice, setMediaNotice] = useState<string | null>(null)
  const [disconnected, setDisconnected] = useState(false)

  const load = useCallback(async () => {
    if (!accessToken) return
    setLoading(true)
    setError(null)
    setDisconnected(false)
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
  if (!liveSession) return <ErrorState message={t('live.not_found')} />
  // LiveKit can emit a late disconnect while the instructor ends the room.
  // The authoritative API status takes precedence over that transport event.
  if (liveSession.status === 'ended') return <EndedState liveSession={liveSession} token={accessToken} isInstructor={liveSession.instructor_id === currentUserId} />
  if (error) return <ErrorState message={error} />
  if (disconnected) return <ErrorState message={t('live.disconnected')} />
  if (liveSession.status === 'scheduled' && liveSession.instructor_id !== currentUserId) return <ErrorState message={t('live.not_started')} />
  if (liveSession.status === 'scheduled') return <div className="mentora-surface mx-auto mt-16 max-w-lg p-7 text-center"><h1 className="text-xl font-semibold">{liveSession.title}</h1><p className="mt-2 text-neutral-600">{t('live.scheduled_hint')}</p><button onClick={start} className="mt-5 rounded-lg bg-[var(--mentora-brand)] px-4 py-2 font-medium text-white hover:bg-[var(--mentora-brand-strong)]">{t('live.start')}</button></div>
  if (!joinConfig) return <ErrorState message={t('live.join_permission_failed')} />

  return <div className="mentora-student mx-auto max-w-7xl p-3 md:p-6" data-lk-theme="default">
    <LiveKitRoom serverUrl={joinConfig.server_url} token={joinConfig.token} connect audio={false} video={false} onConnected={() => setDisconnected(false)} onError={() => setError(t('live.connection_failed'))} onMediaDeviceFailure={() => setMediaNotice(t('live.media_permission_denied'))} onDisconnected={() => { setDisconnected(true); setJoinConfig(null) }} className="mentora-live-shell min-h-[78vh] overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[var(--mentora-night-surface)] px-4 py-4 text-white sm:px-5"><div><p className="text-xs font-semibold uppercase tracking-[.08em] text-white/65">{t('live.session')}</p><h1 className="font-semibold">{liveSession.title}</h1><p className="text-sm text-white/70">{t('live.instructor', { name: liveSession.instructor_name })}</p></div><div className="flex flex-wrap items-center gap-2"><LiveRecordingPanel sessionUuid={sessionUuid} token={accessToken} isInstructor={joinConfig.is_instructor} sessionIsLive compact /><ConnectionStatus /><ParticipantsCount /></div></header>
      {mediaNotice && <div className="mentora-live-notice" role="status"><AlertTriangle size={18} className="mt-0.5 shrink-0" /><span>{mediaNotice}</span><button type="button" onClick={() => setMediaNotice(null)} className="ms-auto text-xs font-semibold underline underline-offset-2">{t('common.close')}</button></div>}
      <div className="p-2 md:p-3"><VideoConference /></div>
      <RoomAudioRenderer />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 bg-[var(--mentora-night-surface)] px-5 py-4 text-sm text-white"><span className="text-white/70">{t('live.controls')}</span><div className="flex gap-2"><button onClick={leave} className="rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25">{t('live.leave')}</button>{joinConfig.is_instructor && <ConfirmationModal confirmationButtonText={t('live.end')} pendingButtonText={t('live.ending')} confirmationMessage={t('live.end_confirmation')} dialogTitle={t('live.end_confirmation_title')} functionToExecute={end} status="warning" dialogTrigger={<button disabled={ending} className="rounded-full bg-red-600 px-4 py-1.5 disabled:opacity-60">{ending ? t('live.ending') : t('live.end')}</button>} />}</div></div>
    </LiveKitRoom>
  </div>
}
