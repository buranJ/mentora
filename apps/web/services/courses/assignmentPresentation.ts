export type HomeworkStatus = 'todo' | 'draft' | 'submitted' | 'reviewed' | 'overdue'

export interface AssignmentSummary {
  assignment_uuid: string
  title: string
  description: string
  due_date?: string | null
  grading_type: string
  allow_retries: boolean
  max_retries: number
  course_uuid: string
  course_name: string
  chapter_uuid: string
  chapter_name: string
  activity_uuid: string
  activity_name: string
  task_types: string[]
  has_draft: boolean
  submission?: {
    submission_status: string
    creation_date: string
    update_date: string
    attempt_number: number
    grade: number
    overall_feedback?: string | null
    grade_display?: { display_grade: string; points_summary?: string } | null
  } | null
}

export type ParsedDueDate = { at: Date; hasTime: boolean }

// Mirrors the backend's legacy wall-clock parsing. Assignment due dates are
// intentionally not changed in Phase 5B.
export function parseAssignmentDueDate(raw?: string | null): ParsedDueDate | null {
  if (!raw || !String(raw).trim()) return null
  const match = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/)
  if (!match) return null
  const [, year, month, day, hours, minutes, seconds] = match
  const at = new Date(
    Number(year), Number(month) - 1, Number(day),
    Number(hours ?? 0), Number(minutes ?? 0), Number(seconds ?? 0),
  )
  if (Number.isNaN(at.getTime())) return null
  return { at, hasTime: hours !== undefined }
}

export function isAssignmentPastDue(raw?: string | null, now: number = Date.now()): boolean {
  const parsed = parseAssignmentDueDate(raw)
  if (!parsed) return false
  const cutoff = new Date(parsed.at)
  if (!parsed.hasTime) cutoff.setDate(cutoff.getDate() + 1)
  return cutoff.getTime() < now
}

export function assignmentStatus(item: AssignmentSummary, now: number = Date.now()): HomeworkStatus {
  const persisted = item.submission?.submission_status
  if (persisted === 'GRADED') return 'reviewed'
  if (persisted === 'SUBMITTED' || persisted === 'LATE') return 'submitted'
  if (isAssignmentPastDue(item.due_date, now)) return 'overdue'
  if (item.has_draft || persisted === 'PENDING') return 'draft'
  return 'todo'
}

const PRIORITY: Record<HomeworkStatus, number> = {
  overdue: 0,
  todo: 1,
  draft: 2,
  submitted: 3,
  reviewed: 4,
}

export function sortAssignments(items: AssignmentSummary[], now: number = Date.now()) {
  return [...items].sort((a, b) => {
    const state = PRIORITY[assignmentStatus(a, now)] - PRIORITY[assignmentStatus(b, now)]
    if (state) return state
    const aDue = parseAssignmentDueDate(a.due_date)?.at.getTime() ?? Number.MAX_SAFE_INTEGER
    const bDue = parseAssignmentDueDate(b.due_date)?.at.getTime() ?? Number.MAX_SAFE_INTEGER
    return aDue - bDue || a.title.localeCompare(b.title)
  })
}

export function assignmentLearningPath(item: AssignmentSummary): string {
  return `/course/${item.course_uuid.replace(/^course_/, '')}/activity/${item.activity_uuid.replace(/^activity_/, '')}`
}
