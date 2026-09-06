# Mentora homework workflow

Phase 5B exposes the existing LearnHouse Community assessment domain as one
Mentora journey. It does not add a Homework table, status column, grade model or
file pipeline.

## Reused source of truth

- `Assignment` connects a task to its existing Course, Chapter and Activity and
  stores publication, legacy due date and grading configuration.
- `AssignmentTask` keeps file, quiz, form, code, short-answer, number-answer and
  custom task definitions.
- `AssignmentTaskSubmission` stores the learner's current answer, file reference
  and per-task feedback.
- `AssignmentUserSubmission` stores current attempt, lifecycle status, aggregate
  grade and overall teacher feedback. Retry resets it in place; there is no
  attempt-history ledger.
- Existing `TrailStep` completion and certificate checks remain the only
  progress and certificate paths.

## Learner lifecycle

The organization projection includes published assignments from courses the
authenticated learner can read and joins only that learner's submission.
Student Home shows the five most relevant items; `/assignments` provides the
full filtered list. Both link to the existing Activity renderer, which continues
to own autosave, upload, quiz, final submission, result and retry behavior.

Presentation status is derived in one frontend module:

| Mentora label | Existing evidence |
| --- | --- |
| К выполнению | no final submission or saved answer; deadline open |
| Черновик | saved answer or retry row in `PENDING` |
| На проверке | `SUBMITTED` or historical `LATE` |
| Проверено | `GRADED` |
| Просрочено | deadline passed without a submitted/graded result |

No presentation status is persisted.

## Instructor lifecycle and grading

Instructor Home reads a bounded projection from active authored courses;
Organization Admin uses the same projection across organization courses. Only
`SUBMITTED` and `LATE` rows require review. The action opens the existing
submissions screen and evaluation dialog, which persists task grades,
`overall_feedback` and the final `GRADED` state.

The existing grading type remains authoritative: `ALPHABET`, `NUMERIC`,
`PERCENTAGE`, `PASS_FAIL` or `GPA_SCALE`. Mentora does not invent a universal
score.

## Deadlines, retries and progress

Phase 5B preserves the Community ISO-like wall-clock due-date string. Date-only
values close at the following local midnight; unparseable values do not lock a
submission. The backend rejects learner writes after the deadline and the UI
mirrors that rule. This legacy naive-time policy remains documented debt.

Retries remain opt-in and are bounded by `max_retries` when non-zero. Retry
deletes current task answers, resets the aggregate row to `PENDING` and
increments `attempt_number`. Submission still updates the existing Trail and
certificate eligibility; no second progress path exists.

## Files and authorization

Files continue through existing local/S3 upload and content delivery. Submission
downloads are private: only the owner of the exact stored reference or a teacher
with Course `UPDATE` can read them. Anonymous users, API tokens and other
learners are rejected.

Course RBAC is the backend boundary. Learners see accessible published
assignments and only their own submissions; teachers review active authored
courses; Organization Admin keeps existing organization scope. A direct UUID
request now returns 404 to a learner for a draft assignment.
