import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const source = (path) => readFile(resolve(root, path), 'utf8')

describe('Mentora superadmin home', () => {
  test('renders the Admin Home instead of redirecting to the organizations list', async () => {
    const page = await source('app/admin/(dashboard)/page.tsx')
    expect(page).toContain("@components/Admin/AdminHome")
    expect(page).not.toContain("redirect('/admin/organizations')")
  })

  test('maps only existing superadmin organization and user totals', async () => {
    const home = await source('components/Admin/AdminHome.tsx')
    expect(home).toContain('ee/superadmin/organizations?page=1&limit=5&sort=id')
    expect(home).toContain('ee/superadmin/users?page=1&limit=1&sort=id')
    expect(home).toContain('superadmin=yes')
    expect(home).toContain('organization.course_count')
    expect(home).toContain('organization.user_count')
    expect(home).not.toContain('revenue')
    expect(home).not.toContain('MRR')
  })

  test('provides loading, empty, error, and real action states', async () => {
    const home = await source('components/Admin/AdminHome.tsx')
    expect(home).toContain('LoadingState')
    expect(home).toContain('hasError')
    expect(home).toContain('organizations_empty_title')
    expect(home).toContain('role="alert"')
    expect(home).toContain('href="/admin/organizations"')
    expect(home).toContain('href="/admin/users"')
  })

  test('keeps the home behind the existing superadmin authorization boundary', async () => {
    const layout = await source('app/admin/(dashboard)/layout.tsx')
    const home = await source('components/Admin/AdminHome.tsx')
    expect(layout).toContain('<SuperadminAuthorization>')
    expect(home).not.toContain('live-sessions')
    expect(home).not.toContain('createLiveSession')
  })

  test('includes Russian, English, and Arabic home translations', async () => {
    const [ru, en, ar] = await Promise.all([
      source('locales/ru.json'),
      source('locales/en.json'),
      source('locales/ar.json'),
    ])
    for (const locale of [ru, en, ar]) {
      expect(locale).toContain('"admin_home"')
      expect(locale).toContain('"organizations_empty_title"')
      expect(locale).toContain('"error_title"')
    }
  })
})
