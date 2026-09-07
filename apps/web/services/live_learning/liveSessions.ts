import { getAPIUrl } from '@services/config/config'
import { RequestBodyWithAuthHeader } from '@services/utils/ts/requests'

export type LiveSessionStatus = 'scheduled' | 'live' | 'ended'

export type LiveSession = {
  id: number
  session_uuid: string
  course_uuid: string
  course_name: string
  instructor_id: number
  instructor_name: string
  title: string
  description?: string | null
  scheduled_start_at?: string | null
  scheduled_end_at?: string | null
  scheduled_timezone?: string | null
  status: LiveSessionStatus
  started_at?: string | null
  ended_at?: string | null
  created_at: string
  updated_at: string
}

export type LiveAttendance = {
  user: {
    id: number
    user_uuid: string
    username: string
    first_name: string
    last_name: string
    avatar_image?: string | null
  }
  joined: boolean
  first_joined_at?: string | null
  last_left_at?: string | null
  total_duration_seconds: number
  join_count: number
  is_present: boolean
}

export type LiveAttendanceSelf = Omit<LiveAttendance, 'user'> & { session_uuid: string }

export type LiveJoinConfig = {
  server_url: string
  token: string
  session: LiveSession
  is_instructor: boolean
}

export type LiveRecordingStatus = 'starting' | 'recording' | 'processing' | 'ready' | 'failed'

export type LiveRecording = {
  recording_uuid: string
  session_uuid: string
  status: LiveRecordingStatus
  started_at?: string | null
  ended_at?: string | null
  duration_seconds?: number | null
  failure_reason?: string | null
  media_uuid?: string | null
  file_size?: number | null
  created_at: string
  updated_at: string
}

async function liveFetch<T>(path: string, method: string, token: string, body: unknown = null): Promise<T> {
  const response = await fetch(
    `${getAPIUrl()}live-sessions${path}`,
    RequestBodyWithAuthHeader(method, body, null, token),
  )
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw Object.assign(new Error(payload?.detail || 'Не удалось выполнить действие с онлайн-уроком.'), {
      status: response.status,
    })
  }
  return response.json() as Promise<T>
}

export function listLiveSessions(courseUuid: string, token: string) {
  return liveFetch<LiveSession[]>(`/course/${courseUuid}`, 'GET', token)
}

export function createLiveSession(courseUuid: string, payload: { title: string; scheduled_start_at?: string | null; scheduled_end_at?: string | null; scheduled_timezone?: string | null }, token: string) {
  return liveFetch<LiveSession>(`/course/${courseUuid}`, 'POST', token, payload)
}

export function listLiveSessionAgenda(
  orgslug: string,
  timing: 'upcoming' | 'past' | 'all',
  token: string,
  options: { fromAt?: string; toAt?: string; courseUuid?: string } = {},
) {
  const params = new URLSearchParams({ timing })
  if (options.fromAt) params.set('from_at', options.fromAt)
  if (options.toAt) params.set('to_at', options.toAt)
  if (options.courseUuid) params.set('course_uuid', options.courseUuid)
  return liveFetch<LiveSession[]>(`/agenda/${encodeURIComponent(orgslug)}?${params.toString()}`, 'GET', token)
}

export function getLiveAttendanceRoster(sessionUuid: string, token: string) {
  return liveFetch<LiveAttendance[]>(`/${sessionUuid}/attendance`, 'GET', token)
}

export function getOwnLiveAttendance(sessionUuid: string, token: string) {
  return liveFetch<LiveAttendanceSelf>(`/${sessionUuid}/attendance/me`, 'GET', token)
}

export function getLiveSession(sessionUuid: string, token: string) {
  return liveFetch<LiveSession>(`/${sessionUuid}`, 'GET', token)
}

export function startLiveSession(sessionUuid: string, token: string) {
  return liveFetch<LiveSession>(`/${sessionUuid}/start`, 'POST', token)
}

export function endLiveSession(sessionUuid: string, token: string) {
  return liveFetch<LiveSession>(`/${sessionUuid}/end`, 'POST', token)
}

export function joinLiveSession(sessionUuid: string, token: string) {
  return liveFetch<LiveJoinConfig>(`/${sessionUuid}/join`, 'POST', token)
}

export function listLiveRecordings(sessionUuid: string, token: string) {
  return liveFetch<LiveRecording[]>(`/${sessionUuid}/recordings`, 'GET', token)
}

export function startLiveRecording(sessionUuid: string, token: string) {
  return liveFetch<LiveRecording>(`/${sessionUuid}/recordings`, 'POST', token)
}

export function stopLiveRecording(sessionUuid: string, token: string) {
  return liveFetch<LiveRecording>(`/${sessionUuid}/recordings/stop`, 'POST', token)
}
