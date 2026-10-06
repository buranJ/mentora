import { expect, test } from 'bun:test'
import { countCompletedSteps, findCourseRun, findNextIncompleteActivity, isActivityCompleted } from '../services/courses/courseProgress.ts'

test('progress counts only completed steps', () => {
  const steps = [
    { activity_id: 1, complete: true },
    { activity_id: 2, complete: false },
    { activity_id: 3, complete: true },
  ]

  expect(countCompletedSteps(steps)).toBe(2)
  expect(isActivityCompleted(steps, 1)).toBe(true)
  expect(isActivityCompleted(steps, 2)).toBe(false)
  expect(isActivityCompleted(steps, 4)).toBe(false)
})

test('progress handles a course without steps', () => {
  expect(countCompletedSteps(undefined)).toBe(0)
  expect(isActivityCompleted(undefined, 1)).toBe(false)
})

test('finds a trail run by its nested course UUID', () => {
  const run = { course: { course_uuid: 'course_example' }, steps: [] }
  expect(findCourseRun([run], 'course_example')).toBe(run)
  expect(findCourseRun([run], 'course_other')).toBeUndefined()
})

test('continues at the first unfinished activity in chapter order', () => {
  const course = { chapters: [
    { activities: [{ id: 1, activity_uuid: 'activity_1', name: 'First' }] },
    { activities: [{ id: 2, activity_uuid: 'activity_2', name: 'Second' }] },
  ] }
  expect(findNextIncompleteActivity(course, [{ activity_id: 1, complete: true }])?.id).toBe(2)
  expect(findNextIncompleteActivity(course, [{ activity_id: 1, complete: false }])?.id).toBe(1)
  expect(findNextIncompleteActivity(course, [
    { activity_id: 1, complete: true }, { activity_id: 2, complete: true },
  ])).toBeUndefined()
})
