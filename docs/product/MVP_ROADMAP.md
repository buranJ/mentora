# Mentora MVP roadmap from Community evidence

This roadmap is intentionally ordered by the real learner journey and the
existing Community foundations documented in
[`CAPABILITY_AUDIT.md`](CAPABILITY_AUDIT.md). It does not introduce a second
LMS, Enterprise dependency or a new RBAC system.

## MVP outcome

An Organization Admin manages a course and its members. An Instructor conducts
a scheduled online lesson, can see verified attendance, creates and reviews
homework, and gives feedback. A Student completes activities, joins the lesson,
submits work, receives feedback and later watches the recording.

## 5A — Scheduled LiveSessions and verified attendance — implemented

**Why first:** `LiveSession` already exists and is the only currently missing
piece that blocks the instructor's scheduled lesson and attendance flow.
Assignments already work; recording and reminders both need a reliable
scheduled session lifecycle first.

### Delivered scope

1. Extend the existing `LiveSession` aggregate rather than introduce a generic
   calendar service. Make `scheduled_start_at` and `scheduled_end_at` the
   canonical schedule; record the IANA timezone selected by the instructor so
   wall-clock intent survives future display changes.
2. Add course- and organization-scoped upcoming/past session queries that
   filter every result by existing course `READ`/`UPDATE` access. No
   cross-organization query exists or is needed.
3. Add a small teacher/student agenda and calendar projection. The calendar is
   a view of LiveSessions, not a new Event domain.
4. Add a verified **inbound** LiveKit webhook endpoint. Persist each accepted
   provider event with a unique provider event id before deriving attendance.
5. Derive one attendance summary per `(live_session, user)` from joined/left
   events. Map LiveKit's existing `user_<user_uuid>` participant identity back
   to the Mentora user server-side. Show instructors a roster and students only
   their own result.

### Expected data changes

- Extend `live_session` only for schedule display policy if necessary (for
  example `scheduled_timezone`); it already has start/end/lifecycle times.
- Add `live_attendance_event`: immutable provider event ledger, with unique
  `provider_event_id`, session, user when resolved, event type, occurred time
  and minimal verified payload metadata.
- Add `live_attendance`: derived per-session/per-user summary, unique on
  `(live_session_id, user_id)`, with first join, last leave, accumulated
  duration and status.

The event ledger is the idempotency boundary. The summary is a projection, not
a competing source of truth. No Kafka, RabbitMQ, event store or attendance
microservice is warranted.

### Expected API and UI changes

- Existing `live-sessions` create/list/read/start/end/join routes are extended;
  no WebRTC client contract or token grants are changed.
- Add narrowly scoped upcoming agenda and attendance read endpoints.
- Instructor: schedule form with both start/end, session list and attendance
  roster. Student: upcoming session cards and own attendance state. Admin:
  organization schedule visibility only where existing member/course rights
  allow it.

### External integration

Configure LiveKit to deliver signed server webhooks to FastAPI. Verify the
provider signature before parsing it, reject unknown room/session mappings and
test duplicate/out-of-order deliveries. This is distinct from LearnHouse's
outbound webhooks. Media remains on the existing LiveKit client path.

### Acceptance evidence

- schedule dates are stored as UTC instants and rendered with the selected IANA
  timezone;
- an unauthorized learner cannot list or join an inaccessible session;
- duplicate join/leave delivery cannot duplicate attendance;
- instructor roster and student self-view agree with the derived summary;
- LiveKit token/RBAC/classroom regression tests remain green;
- no EE import, license, Superadmin route or Multi-tenancy is introduced.

## 5B — Homework journey using existing assignments — implemented

The backend and UI already have task authoring, files, text-like responses,
statuses, retries, grading and per-task/overall feedback. This phase is a
small Mentora workflow extension:

- show assignment activities clearly in the learner course and home journey;
- offer instructors a focused “awaiting review” entry point that reuses the
  existing submissions page and `overall_feedback`;
- normalize due-date display to the Phase 5A timezone policy without changing
  the assignment data model until evidence requires it;
- add regression tests for teacher review and student result visibility.

Do **not** add `MentoraHomework`, `Submission`, `Grade` or a separate file
pipeline.

Delivered: a scoped learner projection powers Student Home and `/assignments`;
one frontend mapping derives lifecycle labels; Instructor Home links real
pending submissions into the existing review dialog; task renderers, grading,
feedback, retries, secure files, progress and certificates stay on Community
code. The idempotent demo seed covers to-do, submitted and reviewed states.

## 5C — Recording delivery on the existing media pipeline

When a session ends, request LiveKit Egress outside the request path and track
its provider job state. On success, put the asset in existing secure `Media`
storage and expose it through an existing hosted-video `Activity` in the same
course. A small `LiveRecording` link may keep Egress/job state and connect
`LiveSession`, `Media` and `Activity`; it must not duplicate storage or video
access control.

Recording visibility follows course `READ`/`UPDATE` exactly. Retention, failed
Egress retries and storage cost must be explicit before enabling it.

## 5D — Product notifications

Build a minimal OSS in-app notification domain (recipient, type, resource
reference, read timestamp, dedupe key), then extend the existing transactional
email layer for opt-in email delivery. Events are: session scheduled/starting,
assignment published/reviewed and recording ready.

Do not use the SaaS-only nudge scheduler for learner notifications. Existing
signed outbound webhooks remain optional external integration, not the product
inbox.

## 5E — Manual enrollment and cohort operations

For the first 10 students, Organization Admin uses existing Members + User
Groups + Course access links. Add a guided, auditable Admin workflow only when
the current User Group UI creates measurable operational friction. If expiry,
roster history or cohort-specific dates become a validated need, extend this
foundation deliberately rather than treating `TrailRun` as access control.

Payments are not in scope. Payments, Platform Superadmin and multi-tenancy
remain Enterprise-only/non-MVP concerns.

## 6 — Production readiness

Run real-device LiveKit media checks, backup/restore drills, observability,
rate/retention policies, data-export decisions, webhook retry operations and
accessibility/security regression gates. Promote only the already validated
single-organization Community architecture.

## Deliberately deferred

- generic calendar and general event service;
- enterprise SSO, audit logs, SCORM, payments and advanced analytics;
- a new progress, enrollment, homework, submission, quiz, file or media system;
- cohorts with speculative fields before the group-based manual workflow proves
  insufficient;
- microservices, GraphQL, CQRS, Kafka and RabbitMQ.
