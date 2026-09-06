import type { LiveSession } from './liveSessions'

export function resolvedTimeZone(session?: Pick<LiveSession, 'scheduled_timezone'>): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || session?.scheduled_timezone || 'UTC'
}

export function localDayKey(value: string | Date, timeZone: string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value || ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function formatLiveSessionSchedule(session: LiveSession, locale: string): string {
  if (!session.scheduled_start_at) return ''
  const timeZone = resolvedTimeZone(session)
  const start = new Date(session.scheduled_start_at)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(start)
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone }).format(start)
  if (!session.scheduled_end_at) return `${date}, ${time}`
  const end = new Date(session.scheduled_end_at)
  const endTime = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone }).format(end)
  if (localDayKey(start, timeZone) === localDayKey(end, timeZone)) return `${date}, ${time}–${endTime}`
  const endDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(end)
  return `${date}, ${time} — ${endDate}, ${endTime}`
}

export function formatAttendanceDuration(totalSeconds: number, locale: string): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60))
  return new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(minutes)
}
