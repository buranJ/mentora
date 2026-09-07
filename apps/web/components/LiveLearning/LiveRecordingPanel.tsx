'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleStop, LoaderCircle, Radio, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getMediaFileDirectory } from '@services/media/media-resource'
import {
  listLiveRecordings,
  startLiveRecording,
  stopLiveRecording,
  type LiveRecording,
} from '@services/live_learning/liveSessions'

function durationLabel(seconds: number, locale: string) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return new Intl.NumberFormat(locale).format(minutes)
}

export default function LiveRecordingPanel({
  sessionUuid,
  token,
  isInstructor,
  sessionIsLive,
  compact = false,
}: {
  sessionUuid: string
  token: string
  isInstructor: boolean
  sessionIsLive: boolean
  compact?: boolean
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const queryKey = ['live-recordings', sessionUuid]
  const query = useQuery({
    queryKey,
    queryFn: () => listLiveRecordings(sessionUuid, token),
    refetchInterval: (state) => state.state.data?.some((item) => ['starting', 'recording', 'processing'].includes(item.status)) ? 3000 : false,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey })
  const start = useMutation({ mutationFn: () => startLiveRecording(sessionUuid, token), onSuccess: refresh })
  const stop = useMutation({ mutationFn: () => stopLiveRecording(sessionUuid, token), onSuccess: refresh })
  const rows = query.data || []
  const active = rows.find((item) => item.status === 'starting' || item.status === 'recording')
  const processing = rows.find((item) => item.status === 'processing')
  const ready = rows.filter((item) => item.status === 'ready' && item.media_uuid)
  const failed = isInstructor ? rows.find((item) => item.status === 'failed') : undefined
  const mutationError = start.error || stop.error

  if (compact) return <div className="flex flex-wrap items-center gap-2">
    {active && <span role="status" aria-live="polite" className="inline-flex min-h-9 items-center gap-2 rounded-full bg-red-500/20 px-3 text-xs font-bold text-red-100"><span className="h-2.5 w-2.5 rounded-full bg-red-500" aria-hidden="true" />{active.status === 'starting' ? t('live.recording_starting') : t('live.recording_active')}</span>}
    {processing && !active && <span role="status" className="inline-flex min-h-9 items-center gap-2 rounded-full bg-amber-400/15 px-3 text-xs font-semibold text-amber-100"><LoaderCircle size={14} className="animate-spin" />{t('live.recording_processing')}</span>}
    {isInstructor && sessionIsLive && !active && <button type="button" disabled={start.isPending} onClick={() => start.mutate()} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-60" aria-label={t('live.recording_start')}>{start.isPending ? <LoaderCircle size={14} className="animate-spin" /> : <Radio size={14} />}{t('live.recording_start')}</button>}
    {isInstructor && active && active.status === 'recording' && <button type="button" disabled={stop.isPending} onClick={() => stop.mutate()} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60" aria-label={t('live.recording_stop')}>{stop.isPending ? <LoaderCircle size={14} className="animate-spin" /> : <CircleStop size={14} />}{t('live.recording_stop')}</button>}
    {mutationError && <span role="alert" className="text-xs text-red-200">{t('live.recording_action_failed')}</span>}
  </div>

  if (query.isLoading) return <div className="mt-5 flex items-center gap-2 text-sm text-neutral-500" role="status"><LoaderCircle className="animate-spin" size={16} />{t('live.recording_loading')}</div>
  if (query.isError) return <p className="mt-5 text-sm text-red-700" role="alert">{t('live.recording_load_failed')}</p>
  if (!processing && ready.length === 0 && !failed) return <p className="mt-5 text-sm text-neutral-500">{t('live.recording_empty')}</p>

  return <section className="mt-6 text-start" aria-labelledby="live-recordings-heading">
    <h2 id="live-recordings-heading" className="text-lg font-semibold text-neutral-900">{t('live.recording_title')}</h2>
    {processing && <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-800" role="status"><LoaderCircle size={17} className="animate-spin" />{t('live.recording_processing')}</div>}
    {failed && <div className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert"><p className="font-semibold">{t('live.recording_failed')}</p>{failed.failure_reason && <p className="mt-1 text-xs">{failed.failure_reason}</p>}</div>}
    <div className="mt-3 space-y-4">{ready.map((recording: LiveRecording) => <article key={recording.recording_uuid} className="rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="inline-flex items-center gap-2 font-semibold text-neutral-900"><Video size={17} />{t('live.recording_ready')}</p>{recording.duration_seconds && <span className="text-xs text-neutral-500">{t('live.recording_duration_minutes', { count: durationLabel(recording.duration_seconds, i18n.language) })}</span>}</div>
      <video className="aspect-video w-full rounded-xl bg-black" controls preload="metadata" src={getMediaFileDirectory(undefined, recording.media_uuid || undefined)}>{t('live.recording_video_unsupported')}</video>
      <a className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--mentora-brand)] underline underline-offset-4" href={getMediaFileDirectory(undefined, recording.media_uuid || undefined, undefined, { download: true })}>{t('live.recording_download')}</a>
    </article>)}</div>
  </section>
}
