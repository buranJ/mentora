import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const source = (path) => readFile(resolve(root, path), 'utf8')

describe('Phase 4B management and classroom presentation', () => {
  test('dashboard shell and management routes use the shared Mentora layer', async () => {
    const [shell, menu, courses, members, editor] = await Promise.all([
      source('app/orgs/[orgslug]/dash/ClientAdminLayout.tsx'),
      source('components/Dashboard/Menus/DashLeftMenu.tsx'),
      source('app/orgs/[orgslug]/dash/courses/client.tsx'),
      source('components/Dashboard/Pages/Users/OrgUsers/OrgUsers.tsx'),
      source('components/Dashboard/Pages/Course/EditCourseStructure/EditCourseStructure.tsx'),
    ])

    expect(shell).toContain('mentora-dashboard-shell')
    expect(menu).toContain('data-mentora-sidebar="true"')
    expect(menu).not.toContain('/lrn-dash.svg')
    expect(courses).toContain('mentora-management-page')
    expect(members).toContain('mentora-management-card')
    expect(editor).toContain('mentora-management-card')
  })

  test('classroom keeps official LiveKit composition while adding safe role UI', async () => {
    const classroom = await source('components/LiveLearning/LiveClassroom.tsx')

    expect(classroom).toContain('LiveKitRoom')
    expect(classroom).toContain('VideoConference')
    expect(classroom).toContain('onMediaDeviceFailure')
    expect(classroom).toContain('ConnectionStatus')
    expect(classroom).toContain('ConfirmationModal')
    expect(classroom).toContain('joinConfig.is_instructor && <ConfirmationModal')
    expect(classroom).not.toContain('LIVEKIT_API_SECRET')
  })

  test('Mentora administration stays on the organization dashboard', async () => {
    const [home, menu, route] = await Promise.all([
      source('components/Dashboard/Home/DashboardHome.tsx'),
      source('components/Dashboard/Menus/DashLeftMenu.tsx'),
      source('app/orgs/[orgslug]/dash/page.tsx'),
    ])

    expect(route).toContain('DashboardHome')
    expect(home).toContain("t('dashboard.home.welcome_back')")
    expect(home).toContain('ContentOverview')
    expect(home).toContain('canManageOrg')
    expect(menu).not.toContain('href="/admin')
  })
})
