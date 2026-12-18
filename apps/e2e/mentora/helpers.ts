import { expect, type Page } from '@playwright/test'

/** Demo accounts created by apps/api/scripts/seed_mentora_dev.py. */
export const ACCOUNTS = {
  admin: 'admin@school.dev',
  student: 'anna.student@school.dev',
  teacher: 'irina.instructor@school.dev',
} as const

const PASSWORD = process.env.MENTORA_E2E_PASSWORD || 'MentoraDevOnly!2026'

/** Seeded course ids (without the course_ prefix). */
export const COURSES = {
  ai: 'mentora_ai-business',
  capcut: 'mentora_capcut-mobile-editing',
} as const

/** Sign in through the real login form and wait to leave /login. */
export async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(PASSWORD)
  await page.locator('form button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 })
}
