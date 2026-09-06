import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { localDayKey } from '../services/live_learning/liveSessionTime'

const root = new URL('..', import.meta.url)

describe('Phase 5A live agenda and attendance UI', () => {
  test('groups UTC instants under the correct Bishkek local day', () => {
    expect(localDayKey('2026-09-09T20:30:00Z', 'Asia/Bishkek')).toBe('2026-09-10')
    expect(localDayKey('2026-09-09T17:30:00Z', 'Europe/Berlin')).toBe('2026-09-09')
  })

  test('student and management homes reuse the same scoped agenda', async () => {
    const [agenda, studentHome, managementHome] = await Promise.all([
      readFile(new URL('./components/LiveLearning/LiveAgendaPanel.tsx', root), 'utf8'),
      readFile(new URL('./components/Landings/LandingClassic.tsx', root), 'utf8'),
      readFile(new URL('./components/Dashboard/Home/DashboardHome.tsx', root), 'utf8'),
    ])
    expect(studentHome).toContain('<LiveAgendaPanel orgslug={orgslug} />')
    expect(managementHome).toContain('<LiveAgendaPanel orgslug={org.slug} management manageAll={canManageOrg} />')
    expect(agenda).toContain('listLiveSessionAgenda')
    expect(agenda).toContain("t('live.today')")
    expect(agenda).toContain("t('live.upcoming')")
    expect(agenda).toContain("t('live.past')")
  })

  test('schedule form sends start, optional end and IANA timezone', async () => {
    const source = await readFile(new URL('./components/LiveLearning/LiveSessionsPanel.tsx', root), 'utf8')
    expect(source).toContain('scheduled_start_at: new Date(scheduledAt).toISOString()')
    expect(source).toContain('scheduled_end_at:')
    expect(source).toContain('scheduled_timezone: scheduledTimezone')
    expect(source).toContain('type="datetime-local"')
  })

  test('renders instructor roster, absent state, reconnect count and own attendance only', async () => {
    const source = await readFile(new URL('./components/LiveLearning/LiveAgendaPanel.tsx', root), 'utf8')
    expect(source).toContain('getLiveAttendanceRoster')
    expect(source).toContain('getOwnLiveAttendance')
    expect(source).toContain("t('live.attendance_absent')")
    expect(source).toContain("t('live.attendance_duration_joins'")
    expect(source).toContain('entry.join_count')
    expect(source).toContain('manageAll || auth?.data?.user?.id === liveSession.instructor_id')
    expect(source).not.toContain('entry.user.email')
  })
})
