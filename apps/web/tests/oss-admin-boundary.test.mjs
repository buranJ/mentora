import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const source = (path) => readFile(resolve(root, path), 'utf8')

describe('Mentora OSS organization administration boundary', () => {
  test('normal admin home uses organization data and never the EE API', async () => {
    const [route, home, overview] = await Promise.all([
      source('app/orgs/[orgslug]/dash/page.tsx'),
      source('components/Dashboard/Home/DashboardHome.tsx'),
      source('components/Dashboard/Home/ContentOverview.tsx'),
    ])

    expect(route).toContain('DashboardHome')
    expect(home).toContain('useAdminStatus')
    expect(home).toContain('canManageOrg')
    expect(overview).toContain('getOrgCourses')
    expect(overview).toContain('orgs/${orgId}/users')
    expect(overview).toContain('enabled: showMembers && !!token && !!orgId')
    expect(overview).toMatch(/label: t\('dashboard\.home\.members'\),[\s\S]*?show: showMembers/)
    expect(`${home}\n${overview}`).not.toContain('ee/superadmin')
    expect(`${home}\n${overview}`).not.toContain('queryKeys.superadmin')
  })

  test('desktop and mobile navigation hide organization-admin links by rights', async () => {
    const [desktop, mobile] = await Promise.all([
      source('components/Dashboard/Menus/DashLeftMenu.tsx'),
      source('components/Dashboard/Menus/DashMobileMenu.tsx'),
    ])

    for (const menu of [desktop, mobile]) {
      expect(menu).toContain('rights?.users?.action_read')
      expect(menu).toContain('canManageOrg')
      expect(menu).not.toContain('href="/admin')
    }
  })

  test('member and organization settings routes enforce their existing capabilities', async () => {
    const [membersPage, organizationPage, developersPage] = await Promise.all([
      source('app/orgs/[orgslug]/dash/users/settings/[subpage]/page.tsx'),
      source('app/orgs/[orgslug]/dash/org/settings/[subpage]/page.tsx'),
      source('app/orgs/[orgslug]/dash/developers/[subpage]/page.tsx'),
    ])

    expect(membersPage).toContain('rights?.users?.action_read !== true')
    expect(membersPage).toContain('dashboard.permission_denied_title')
    expect(organizationPage).toContain('if (!canManageOrg)')
    expect(organizationPage).toContain('dashboard.permission_denied_title')
    expect(developersPage).toContain('if (!canManageOrg)')
    expect(developersPage).toContain('dashboard.permission_denied_title')
  })

  test('upstream platform admin remains EE-gated and outside product flow', async () => {
    const [gate, layout, platformHome] = await Promise.all([
      source('lib/eeGate.ts'),
      source('app/admin/layout.tsx'),
      source('app/admin/(dashboard)/page.tsx'),
    ])

    expect(gate).toContain("mode === 'oss'")
    expect(layout).toContain('isSuperadminSurfaceBlocked')
    expect(platformHome).toContain("redirect('/admin/organizations')")
  })

  test('single-tenancy login enters the only school without a create-organization flow', async () => {
    const home = await source('app/home/home.tsx')

    expect(home).toContain("getTenancy() === 'single'")
    expect(home).toContain("router.replace(canAccessDashboard ? '/dash' : '/')")
    expect(home).toContain('!singleTenancy &&')
  })

  test('Russian admin heading and existing empty states resolve', async () => {
    const [ruText, home, courses, members] = await Promise.all([
      source('locales/ru.json'),
      source('components/Dashboard/Home/DashboardHome.tsx'),
      source('components/Dashboard/Home/RecentCourses.tsx'),
      source('components/Dashboard/Home/RecentMembers.tsx'),
    ])
    const ru = JSON.parse(ruText)

    expect(ru.dashboard.home.welcome_back).toBe('С возвращением')
    expect(home).toContain("t('dashboard.home.welcome_back')")
    expect(home).not.toContain("t('dashboard.home.school_admin_description')")
    expect(courses).toContain("t('dashboard.home.no_courses_yet')")
    expect(members).toContain("t('dashboard.home.no_members_yet')")
  })
})
