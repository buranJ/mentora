import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { assignmentStatus, isAssignmentPastDue, sortAssignments } from '../services/courses/assignmentPresentation.ts'

const root = new URL('..', import.meta.url)
const summary = (overrides = {}) => ({
  assignment_uuid: 'assignment_1', title: 'REST API', description: '',
  grading_type: 'PERCENTAGE', allow_retries: true, max_retries: 2,
  course_uuid: 'course_1', course_name: 'Python', chapter_uuid: 'chapter_1',
  chapter_name: 'API', activity_uuid: 'activity_1', activity_name: 'Homework',
  task_types: ['SHORT_ANSWER'], has_draft: false, submission: null, ...overrides,
})

describe('Phase 5B homework integration', () => {
  test('derives product status without persisting a parallel enum', () => {
    const now = new Date(2026, 8, 10, 12).getTime()
    expect(assignmentStatus(summary({ due_date: '2026-09-11T18:00:00' }), now)).toBe('todo')
    expect(assignmentStatus(summary({ has_draft: true }), now)).toBe('draft')
    expect(assignmentStatus(summary({ submission: { submission_status: 'SUBMITTED' } }), now)).toBe('submitted')
    expect(assignmentStatus(summary({ submission: { submission_status: 'GRADED' } }), now)).toBe('reviewed')
    expect(assignmentStatus(summary({ due_date: '2026-09-09T18:00:00' }), now)).toBe('overdue')
  })

  test('date-only deadline remains open through its local calendar day', () => {
    expect(isAssignmentPastDue('2026-09-10', new Date(2026, 8, 10, 23, 59).getTime())).toBe(false)
    expect(isAssignmentPastDue('2026-09-10', new Date(2026, 8, 11, 0, 1).getTime())).toBe(true)
  })

  test('prioritizes overdue and actionable assignments deterministically', () => {
    const now = new Date(2026, 8, 10, 12).getTime()
    const ordered = sortAssignments([
      summary({ assignment_uuid: 'reviewed', submission: { submission_status: 'GRADED' } }),
      summary({ assignment_uuid: 'todo', due_date: '2026-09-12' }),
      summary({ assignment_uuid: 'overdue', due_date: '2026-09-09' }),
    ], now)
    expect(ordered.map((item) => item.assignment_uuid)).toEqual(['overdue', 'todo', 'reviewed'])
  })

  test('student and teacher homes reuse scoped workflow panels', async () => {
    const [panel, studentHome, teacherHome, list, detail, review] = await Promise.all([
      readFile(new URL('./components/Homework/HomeworkPanel.tsx', root), 'utf8'),
      readFile(new URL('./components/Landings/LandingClassic.tsx', root), 'utf8'),
      readFile(new URL('./components/Dashboard/Home/DashboardHome.tsx', root), 'utf8'),
      readFile(new URL('./components/Homework/StudentAssignmentsPage.tsx', root), 'utf8'),
      readFile(new URL('./components/Objects/Activities/Assignment/AssignmentStudentActivity.tsx', root), 'utf8'),
      readFile(new URL('./app/orgs/[orgslug]/dash/assignments/[assignmentuuid]/subpages/AssignmentSubmissionsSubPage.tsx', root), 'utf8'),
    ])
    expect(studentHome).toContain('<HomeworkPanel orgslug={orgslug} />')
    expect(teacherHome).toContain('<HomeworkPanel orgslug={org.slug} management />')
    expect(panel).toContain("'review/org_slug'")
    expect(list).toContain('assignmentStatus(item)')
    expect(list).toContain('overall_feedback')
    expect(detail).toContain('TaskFileObject')
    expect(detail).toContain('TaskQuizObject')
    expect(review).toContain('EvaluateAssignment')
    expect(review).not.toContain('student grading controls')
  })
})
