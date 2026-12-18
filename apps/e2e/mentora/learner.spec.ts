import { expect } from '@playwright/test'
import { test } from '../core/fixtures'
import { ACCOUNTS, COURSES, login } from './helpers'

test.describe('learner', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, ACCOUNTS.student)
  })

  test('home greets the learner and lists homework', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Привет|Hi/)
    await expect(page.getByRole('heading', { name: /Домашние задания|Homework/ })).toBeVisible()
  })

  test('a lesson renders its page content', async ({ page }) => {
    await page.goto(`/course/${COURSES.ai}/activity/mentora_ai-business_1_1`)

    await expect(page.locator('h1.mentora-display')).toContainText('Как работают языковые модели')
    // Inline page lesson from the seed, not the old "No markdown URL" error.
    await expect(page.getByText('Что разберём').first()).toBeVisible()
    await expect(page.getByText('No markdown URL configured')).toHaveCount(0)
  })

  test('an unknown lesson shows a way back to the course', async ({ page }) => {
    await page.goto(`/course/${COURSES.capcut}/activity/does_not_exist`)

    await expect(page.getByRole('alert').filter({ hasText: /Урок не найден|Lesson not found/ })).toBeVisible()
    await page.getByRole('link', { name: /Вернуться к курсу|Back to the course/ }).click()
    await expect(page).toHaveURL(new RegExp(`/course/${COURSES.capcut}$`))
  })

  test('homework page lists the learner assignments', async ({ page }) => {
    await page.goto('/assignments')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Домашние задания|Homework/)
    await expect(page.getByRole('link', { name: /Открыть|Open/ }).first()).toBeVisible()
  })
})

test.describe('teacher', () => {
  test('dashboard shows the review queue', async ({ page }) => {
    await login(page, ACCOUNTS.admin)
    await page.goto('/dash')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/С возвращением|Welcome back/)
    await expect(page.getByText(/Требуют проверки|Needs review/)).toBeVisible()
  })
})
