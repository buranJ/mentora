import { defineConfig, devices } from '@playwright/test'

/**
 * Mentora smoke suite.
 *
 * Unlike playwright.config.ts (which boots a published LearnHouse self-host),
 * this runs against an already running Mentora dev stack — `scripts/dev.sh`
 * plus `apps/api/scripts/seed_mentora_dev.py --confirm-development` — and the
 * seeded demo accounts. It covers the learner and teacher paths Mentora
 * changed: home, catalog, course, lesson, homework and the mobile shell.
 *
 *   MENTORA_E2E_BASE_URL   default http://localhost:3000
 *   MENTORA_E2E_PASSWORD   default: the dev seed password
 */
export default defineConfig({
  testDir: './mentora',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-mentora' }]],
  use: {
    baseURL: process.env.MENTORA_E2E_BASE_URL || 'http://localhost:3000',
    locale: 'ru-RU',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
})
