import { expect } from '@playwright/test'
import { test } from '../core/fixtures'
import { COURSES } from './helpers'

test.describe('guest', () => {
  test('home shows the hero and opens a course from its card', async ({ page }) => {
    await page.goto('/')

    await expect(page.locator('#mentora-hero-title')).toBeVisible()
    await expect(page.locator('#courses')).toBeVisible()

    const card = page.locator('.mentora-course-card').filter({ hasText: 'Искусственный интеллект' })
    await expect(card).toBeVisible()
    await card.locator('.mentora-course-title').click()

    await expect(page).toHaveURL(new RegExp(`/course/${COURSES.ai}$`))
    await expect(page.locator('h1.mentora-title')).toContainText('Искусственный интеллект')
  })

  test('course page lists outcomes as separate items and the lessons', async ({ page }) => {
    await page.goto(`/course/${COURSES.ai}`)

    // The seed stores outcomes as a JSON list; the final project is its own item.
    await expect(page.getByText('Итоговый проект с разбором наставника')).toBeVisible()
    await expect(page.getByText('Как работают языковые модели').first()).toBeVisible()
  })

  test('an unknown page renders the branded 404', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist')
    expect(response?.status()).toBe(404)
    await expect(page.getByText('404', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: /На главную|Back to home/ })).toBeVisible()
  })
})
