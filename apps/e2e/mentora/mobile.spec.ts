import { expect } from '@playwright/test'
import { test } from '../core/fixtures'
import { COURSES } from './helpers'

test.describe('mobile shell', () => {
  test('menu toggle is labelled and reveals the navigation', async ({ page }) => {
    await page.goto('/')

    const toggle = page.getByRole('button', { name: /Открыть меню|Open menu/ })
    await expect(toggle).toBeVisible()
    const box = await toggle.boundingBox()
    expect(box?.width).toBeGreaterThanOrEqual(44)
    expect(box?.height).toBeGreaterThanOrEqual(44)

    await toggle.click()
    await expect(page.getByRole('button', { name: /Закрыть меню|Close menu/ })).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('link', { name: /Курсы|Courses/ }).first()).toBeVisible()
  })

  test('pages do not scroll sideways', async ({ page }) => {
    for (const path of ['/', '/courses', `/course/${COURSES.ai}`, '/login']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
})
