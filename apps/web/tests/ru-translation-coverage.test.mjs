import { expect, test } from 'bun:test'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const readLocale = (name) => JSON.parse(fs.readFileSync(path.join(root, 'locales', `${name}.json`), 'utf8'))

const EXCLUDED_PREFIXES = [
  'billing.',
  'mfa.policy.',
  'user.settings.security.mfa.',
  'dashboard.organization.usage.upsell.',
  'dashboard.organization.settings.pages.seo.',
  'dashboard.organization.settings.email_sender_name',
  'dashboard.organization.danger_zone.delete_org_tooltip',
  'dashboard.organization.security.',
  'dashboard.courses.structure.',
  'dashboard.users.analytics.',
  'dashboard.users.active_users.beyond_',
  'dashboard.users.active_users.actions.',
  'dashboard.users.active_users.pagination.',
  'dashboard.users.security.two_factor_',
  'dashboard.users.settings.pages.analytics.',
  'dashboard.users.settings.pages.two_factor.',
  'dashboard.users.settings.tabs.analytics',
  'dashboard.users.settings.tabs.two_factor',
  'dashboard.users.settings.tabs.sign_in',
  'dashboard.users.settings.pages.sign_in.',
  'dashboard.users.signup_fields.',
  'dashboard.assignments.modals.edit.form.pass_threshold_',
  'dashboard.search.entries.users_analytics.',
  'dashboard.users.roles.modals.',
  'dashboard.users.roles.rights.resources.',
  'editor.blocks.h5p',
  'editor.blocks.quiz_block.',
  'editor.blocks.embed_block.remove_embed',
  'editor.blocks.library',
  'editor.blocks.flipcard_grid',
  'user.settings.general.signin_again',
  'user.settings.password.update_failed',
]

const flatten = (value, prefix = '') => Object.entries(value).flatMap(([key, child]) =>
  child && typeof child === 'object' && !Array.isArray(child)
    ? flatten(child, `${prefix}${key}.`)
    : [`${prefix}${key}`],
)

test('Russian resource covers all default Community UI keys', () => {
  const sourceKeys = flatten(readLocale('en'))
  const russianKeys = new Set(flatten(readLocale('ru')))
  const missing = sourceKeys.filter((key) => !russianKeys.has(key))
  const reachable = missing.filter((key) => !EXCLUDED_PREFIXES.some((prefix) => key.startsWith(prefix)))

  expect(reachable).toEqual([])
  expect(missing.length).toBeGreaterThan(0)
})
