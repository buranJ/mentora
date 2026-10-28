import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = (path) => readFileSync(join(root, path), 'utf8')

describe('Mentora product branding', () => {
  test('the chosen book mark is shared across primary product surfaces', () => {
    const mark = read('public/mentora-mark.svg')
    expect(mark).toContain('viewBox="0 0 176 140"')
    expect(mark).toContain('#172033')
    expect(mark).toContain('#6D5DFC')

    const surfaces = [
      'components/Brand/MentoraLogo.tsx',
      'components/Auth/AuthBrandingPanel.tsx',
      'components/Dashboard/Menus/DashLeftMenu.tsx',
      'components/Dashboard/Menus/DashMobileMenu.tsx',
      'app/admin/login/page.tsx',
      'app/layout.tsx',
    ].map(read).join('\n')

    expect(surfaces).toContain('/mentora-mark.svg')
    expect(surfaces).not.toContain('/lrn.svg')
    expect(surfaces).not.toContain('/lrn-dash.svg')
  })

  test('student and auth shells do not render upstream branding links', () => {
    const surfaces = [
      'app/orgs/[orgslug]/(withmenu)/layout.tsx',
      'components/Auth/AuthBrandingPanel.tsx',
      'components/Footers/LegalFooters.tsx',
      'app/home/home.tsx',
      'components/Objects/Menus/OrgMenu.tsx',
      'components/Dashboard/Menus/DashLeftMenu.tsx',
      'components/Dashboard/Menus/DashMobileMenu.tsx',
    ].map(read).join('\n')

    expect(surfaces).not.toContain('learnhouse.app')
    expect(surfaces).not.toContain('learnhouse.io')
    expect(surfaces).not.toContain('discord.gg/learnhouse')
    expect(surfaces).not.toContain('<Watermark')
    expect(surfaces).not.toContain('Powered by LearnHouse')
  })

  test('translations present Mentora as the product name', () => {
    const localeDir = join(root, 'locales')
    const resources = readdirSync(localeDir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => readFileSync(join(localeDir, name), 'utf8'))
      .join('\n')

    expect(resources).not.toContain('LearnHouse')
    expect(resources).not.toContain('learnhouse.io')
    expect(JSON.parse(read('locales/ru.json')).common.copyright).toContain('Mentora')
  })
})
