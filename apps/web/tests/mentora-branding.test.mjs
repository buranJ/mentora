import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = (path) => readFileSync(join(root, path), 'utf8')

describe('Mentora product branding', () => {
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
