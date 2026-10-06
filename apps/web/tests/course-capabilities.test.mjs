import { expect, test } from 'bun:test'
import { canManageCourse } from '../services/courses/courseCapabilities.ts'

const course = {
  authors: [
    { user: { id: 7 }, authorship: 'CREATOR', authorship_status: 'ACTIVE' },
    { user: { id: 8 }, authorship: 'REPORTER', authorship_status: 'ACTIVE' },
    { user: { id: 9 }, authorship: 'CONTRIBUTOR', authorship_status: 'INACTIVE' },
  ],
}

test('organization-wide course update can manage any course', () => {
  expect(canManageCourse(course, 99, { action_update: true })).toBe(true)
})

test('own-course update needs active editing authorship', () => {
  const rights = { action_update_own: true }
  expect(canManageCourse(course, 7, rights)).toBe(true)
  expect(canManageCourse(course, 8, rights)).toBe(false)
  expect(canManageCourse(course, 9, rights)).toBe(false)
  expect(canManageCourse(course, 99, rights)).toBe(false)
  expect(canManageCourse(course, 7, null)).toBe(false)
})
