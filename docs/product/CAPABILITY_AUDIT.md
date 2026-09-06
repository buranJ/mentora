# Mentora Community capability audit

**Audit baseline:** `45be57c3e27b3f0c9faa885cf641df831400f626`
**Deployment boundary:** one LearnHouse Community/OSS organization. This is a
source-code audit, not a product implementation.

## Method and OSS boundary

Every row below was traced through a persisted model and migration where one
exists, the FastAPI service/router, the React surface, permissions and focused
tests. A model alone is not treated as a feature. Community features marked
`pro` or `standard` in the SaaS plan table remain available in OSS: the plan
resolver permits every non-Enterprise requirement in `oss` mode. The only
features blocked in OSS are `sso`, `audit_logs`, `payments`,
`analytics_advanced` and `scorm` (`apps/api/src/core/deployment_mode.py`).

| Capability | Existing backend | Existing frontend | Community | Classification | Missing pieces / evidence | Recommended phase |
| --- | --- | --- | --- | --- | --- | --- |
| Courses, modules and lessons | `Course`, `Chapter`, `Activity`, order relations; CRUD and publication | Course catalogue, learner player and dashboard editor | Yes | **KEEP** | Published state, ordering, dynamic/video/document/assignment activities and course RBAC are already real. See `db/courses/*`, `services/courses/*`, `routers/courses/*`, `components/Pages/Courses/*`, `tests/courses/*`. | Keep |
| Enrollment and access | `UserOrganization`, `UserGroupUser`, `UserGroupResource`; `TrailRun` records a learner's course run | Member and User Group management; course access dialogs | Yes, but split | **EXTEND** | A `TrailRun` is progress/enrollment telemetry, not a durable manual access grant. Group-to-course access is the existing Community mechanism and is suitable for a 10-student MVP. There is no first-class admin course-enrollment workflow or access expiry. Do not add a parallel enrollment system before confirming that groups cannot meet the use case. | 5E |
| Progress and completion | `Trail`, `TrailRun`, `TrailStep`; course completion/certification service and analytics events | Trail, activity indicators, course end and progress UI | Yes | **EXTEND** | Completion percentage and per-activity state work. The current learner flow has no durable, product-owned “resume from last activity” API; analytics has a derived last-activity query but is not a transactional resume source. See `services/trail/trail.py`, `services/courses/certifications.py`, `components/Pages/Courses/ActivityIndicators.tsx`. | 5B / 5E only if UX evidence requires it |
| Assignments / homework | `Assignment` and `AssignmentTask`, due date, publish, retry, file/quiz/form/code/short/number/custom task types | Instructor assignment editor and student assignment activity | Yes | **KEEP** | Full authoring path exists: model → router → service → dashboard editor. Assignment is already attached to an Activity and course. Tests cover lifecycle, grading and deadlines. | Keep; polish in 5B |
| Student submissions | Per-task `AssignmentTaskSubmission` and per-assignment `AssignmentUserSubmission`, uniqueness constraints, timestamps, attempts | Student task controls, autosave and submit/retry views | Yes | **KEEP** | Text-like JSON answers and secure file uploads are implemented; `PENDING`, `SUBMITTED`, `GRADED`, `LATE` and `NOT_SUBMITTED` exist. Student answers are server-authorized and frozen after submit. See `db/courses/assignments.py`, `services/courses/activities/assignments.py`, `tests/services/test_submission_*`. | Keep |
| Teacher review and feedback | Per-task manual grade/feedback and assignment `overall_feedback`; server-side aggregate grading | Submission list, evaluation modal and manual grade controls | Yes | **KEEP** | Course `UPDATE` authority gates review. Feedback and final grade are persisted, shown to the learner and dispatched as an `assignment_graded` webhook. | Keep; Mentora entry points in 5B |
| Quizzes | Assignment `QUIZ` task with server scoring, attempts and answer-key protection; ungraded inline quiz blocks | Quiz task editor and learner task UI | Yes | **KEEP** | There is no need for a second Mentora quiz engine. Use assignment quizzes for graded work and Dynamic Page quiz blocks for lightweight checks. See `services/courses/activities/quiz_modes.py` and `tests/services/test_quiz_grading_edge.py`. | Keep |
| Certificates | `Certifications` template + `CertificateUser`; completion trigger, revoke and verification APIs | Certificate editor, learner trail and verification page | Yes | **KEEP** | Awarding is idempotent and tied to actual course/assignment completion. Certificate templates are not an Enterprise feature in OSS. | Keep |
| Discussions | Community discussion, comment, vote/reaction and moderation models/services | Community and discussion pages | Yes | **IGNORE** | This is community-scoped, not course/lesson-scoped. It is a valid later reuse candidate, but is outside the first complete teaching flow. Do not build a second comments system now. | Later, only if demanded |
| Notifications | Transactional mail, organization-join emails, outbound webhooks; nudge email ledger/scheduler | No in-app notification centre | Partial | **BUILD** | Nudge scheduler is deliberately SaaS-only and is unsuitable for learner event delivery. There is no Community in-app notification model, inbox, read state or event queue for live/homework/recording events. Reuse email utilities and webhooks, not nudges. | 5D |
| Scheduling | `LiveSession.scheduled_start_at` / `scheduled_end_at`, scheduled/live/ended lifecycle | Course-level LiveSession panel | Yes, minimal | **EXTEND** | A course-scoped scheduled live lesson exists, but listing is only per course and ordered by creation date. No organization-wide upcoming query, teacher/student agenda, calendar or IANA timezone policy exists; web client currently only sends a start time. | 5A |
| Calendar | None | None | No | **BUILD** | Repository search found no Calendar/Event model, migration, API or calendar route. A calendar view should be a projection of scheduled LiveSessions first, not a new general event platform. | 5A |
| Groups / cohorts | `UserGroup`, `UserGroupUser`, `UserGroupResource` with course/chapter/activity access | User Group management and course access dialogs | Yes | **EXTEND** | Existing groups are the right access-control cohort primitive. They do not contain cohort dates, instructor ownership, roster history or LiveSession linkage. Reuse them rather than create `MentoraCohort`. | 5E if a real cohort workflow is needed |
| Files and media | Secure `Media`, local/S3 abstraction, range serving, document/video uploads, assignment upload paths | Library, activity video/document/player and assignment file UI | Yes | **KEEP** | File validation, randomized storage keys, course RBAC and S3/local storage are already implemented. Optional HLS/caption jobs use Redis. Recordings must reuse this pipeline. | Keep |
| Analytics | Learning events, audit events, course analytics queries/components | Course and dashboard analytics views | Yes, basic | **EXTEND** | Existing course/progress data is useful, but attendance and schedule metrics do not exist. `analytics_advanced` is EE-only and must not become a dependency. | 5A onward |
| Live learning | Mentora `LiveSession`, LiveKit token service, start/end/join and course RBAC | Session panel and LiveKit classroom | Mentora existing, OSS-compatible | **EXTEND** | The live classroom is production-shaped for token/RBAC/lifecycle, but has no org agenda, attendance, recording or persistent classroom chat. Do not alter WebRTC/token code for Phase 5A. | 5A / 5C |
| Attendance | None | None | No | **BUILD** | Browser callbacks are explicitly non-authoritative. No LiveKit webhook receiver, event ledger or attendance aggregate exists. The future source of truth is a verified provider webhook, not client state. | 5A |
| Recordings | Existing Media and hosted-video Activity pipeline; no LiveKit Egress integration | Existing video activity playback | Partial | **EXTEND** | No Egress, recording state or LiveSession-to-recording link exists. Reuse `Media` for secure storage and a hosted-video `Activity` for learner playback; only a thin live-recording lifecycle link is new. | 5C |

## Evidence highlights

### Course, access and progress

- `Course`, `Chapter` and `Activity` contain the persisted content hierarchy;
  `ChapterActivity` supplies ordered activity membership. Publication and locks
  are enforced through `check_resource_access` and the course services.
- Organization membership is `UserOrganization`; course authoring is
  `ResourceAuthor`; restricted delivery is `UserGroup` + `UserGroupUser` +
  `UserGroupResource`. The React course access dialog already links a course
  to a User Group.
- `TrailRun` is one row per learner/course run and `TrailStep` is one completion
  per learner/activity. Database uniqueness, `COURSE_ENROLLED`,
  `ACTIVITY_COMPLETED` and `COURSE_COMPLETED` events make it the existing
  progress foundation. It must not be mistaken for a paid/manual access grant.

### Homework is already a Community capability

`Assignment` belongs to an activity, chapter, course and organization.
`AssignmentTaskSubmission` has a unique `(user_id, assignment_task_id)` key;
`AssignmentUserSubmission` has a unique `(user_id, assignment_id)` key and
supports status, grade, feedback and retry count. The service authorizes
learners with course read access, instructors with course update access,
enforces deadlines, strips answer keys, handles secure submission files and
marks completion only at the right lifecycle point. The dashboard's
`AssignmentSubmissionsSubPage` and `EvaluateAssignment` are real review UI.

Phase 5B should therefore be an integration/presentation pass: surface the
existing task activity in Mentora's learner and instructor journeys, define a
small “needs review” view and use the existing feedback fields. It must not
create homework, submission or grade tables.

### Scheduling, attendance and recording gaps

`LiveSession` is already course-scoped and stores UTC-aware scheduled/start/end
timestamps. Its service performs normal course `READ`/`UPDATE` checks and the
LiveKit service only issues room-bound participant tokens. There is no Event or
Calendar model, organization-wide upcoming query, IANA timezone field, inbound
provider webhook handler, `Attendance` table, Egress request or recording
entity. This agrees with `docs/architecture/live-learning.md`, which explicitly
defers attendance, Egress and persistent recording.

Existing safe patterns for the future implementation are:

- provider-boundary validation in the backend, never in the browser;
- a database unique idempotency key, as used by Trail steps, submissions,
  certificates and `NudgeSend`;
- short background work only after the inbound event is durably committed;
- Redis-backed workers only where the existing HLS/caption queue pattern is
  genuinely required. Attendance writes themselves are small transactional
  database operations and do not need a new service or broker.

### Notifications and integrations

There are three distinct existing mechanisms:

1. Transactional email utilities send auth/invite/organization messages.
2. Outbound organization webhooks are signed, retried and logged by
   `services/webhooks/*`; assignments already emit submission and grading
   events.
3. The `NudgeSend` ledger is a SaaS-only administrator lifecycle-email system.

Only the first two are reusable for Mentora OSS notifications. A future
in-app inbox must be a minimal Community-owned domain and should consume
explicit application events; do not repurpose SaaS nudges as learner notices.

## Permission reuse for future work

No new authorization framework is needed. New resources stay subordinate to a
course and use the existing `check_resource_access` boundary.

| Future capability | Administrator | Instructor | Student |
| --- | --- | --- | --- |
| Scheduled LiveSession | Course `UPDATE`: create/edit/cancel/list; organization admin may see all organization sessions | Course `UPDATE`: create/edit own permitted course sessions | Course `READ`: see/join only accessible sessions |
| Attendance | View/correct within courses they manage | View the roster for their session/course; no cross-course access | View only own attendance summary |
| Assignment | Existing course `UPDATE` author/review flow | Existing course `UPDATE` author/review flow | Existing course `READ` submit/view-own-result flow |
| Recording | Manage visibility for managed course | Attach/publish recording only for permitted course | Read/play only after course access check |

The session instructor identity must remain an extra ownership guard for start,
end and attendance management; it complements course RBAC and does not replace
it. API-token assignment rights are an existing headless integration surface,
not a reason to expose tokens to browsers.

## Enterprise capability explicitly avoided

- Platform Superadmin and multi-organization `/admin` flow;
- Payments and paid-enrollment access;
- SSO, audit logs and SCORM;
- `analytics_advanced` queries.

Manual Organization Admin membership, User Groups and course access are enough
for the initial 10-student course. Commerce is not an MVP dependency.
