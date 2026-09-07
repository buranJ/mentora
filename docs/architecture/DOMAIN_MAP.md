# Mentora domain map

**Legend:** **EXISTING** is LearnHouse Community data and behaviour already in
use. **MENTORA EXISTING** is the course-scoped live learning module added to
Mentora. **PHASE 5A** is the implemented verified-attendance extension.
**PHASE 5B** is the implemented presentation integration over existing
assignments. **PROPOSED** is documentation-only future scope.

```text
Organization (EXISTING)
├── UserOrganization ── Role (EXISTING)
│   └── Mentora presentation roles: Администратор / Преподаватель / Студент
├── UserGroup ── UserGroupUser (EXISTING)
│   └── UserGroupResource ── Course / Chapter / Activity access
├── Course ── ResourceAuthor (EXISTING)
│   ├── Chapter ── ChapterActivity ── Activity (EXISTING)
│   │   ├── dynamic / video / document content
│   │   └── Assignment (EXISTING)
│   │       ├── AssignmentTask ── AssignmentTaskSubmission
│   │       └── AssignmentUserSubmission (EXISTING; exposed in PHASE 5B)
│   ├── Trail ── TrailRun ── TrailStep (EXISTING progress)
│   ├── Certifications ── CertificateUser (EXISTING)
│   └── LiveSession (MENTORA EXISTING)
│       ├── scheduled/live/ended lifecycle
│       └── opaque LiveKit room and instructor
│       ├── LiveAttendanceEvent (PHASE 5A)
│       └── LiveAttendance (PHASE 5A)
│       └── LiveRecording → Media + hosted-video Activity (PROPOSED 5C)
├── Media / Folder / secure content storage (EXISTING)
├── Community ── Discussion ── DiscussionComment (EXISTING, later use)
└── WebhookEndpoint / WebhookDeliveryLog (EXISTING outbound integration)
```

## Existing bounded responsibilities

| Bounded area | Entities and source of truth | Current responsibility |
| --- | --- | --- |
| Organization and identity | `Organization`, `User`, `UserOrganization`, `Role` | Organization membership and role rights. Mentora Organization Admin is an ordinary Community Admin, never Platform Superadmin. |
| Course authoring | `Course`, `Chapter`, `ChapterActivity`, `Activity`, `ResourceAuthor` | Published course content, order, author/contributor rights and content locks. |
| Access cohorts | `UserGroup`, `UserGroupUser`, `UserGroupResource` | Group membership and restricted resource access. This is the current reusable manual-cohort/access primitive. |
| Learning progress | `Trail`, `TrailRun`, `TrailStep` | Learner course runs, activity completion and course completion status. It is not a separate paid-access system. |
| Assessments | `Assignment`, `AssignmentTask`, task/user submissions | Homework task definition, answers/files, status, attempts, grades and feedback. |
| Certification | `Certifications`, `CertificateUser` | Template configuration, completion-triggered issuance, verification and revocation. |
| Files and video | `Media`, activity `content`, secure file storage | Upload validation, local/S3 delivery, range streaming, optional HLS and captions. |
| Community discussion | `Community`, `Discussion`, comments/votes/reactions | Moderated community conversation, not lesson comments. |
| Live teaching | `LiveSession` and backend `LiveKitService` | Course session lifecycle plus short-lived, room-scoped LiveKit tokens. LiveKit is media transport, not LMS state. |

## Thin extensions

### 5B: homework presentation — implemented without schema changes

Student Home, the learner assignment list and Instructor Home read bounded
projections over `Assignment`, task submissions and user submissions. Statuses
are derived in the web application; review continues through the Community
grading endpoints. There is no new table, migration, upload path or progress
engine. See [`../product/HOMEWORK_WORKFLOW.md`](../product/HOMEWORK_WORKFLOW.md).

### 5A: schedule and attendance — implemented

`LiveSession` remains the scheduling aggregate for the initial online-school
MVP. The target only needs scheduled online lessons, so a generic `Event` or
`Calendar` bounded context would be premature.

| Entity | Purpose | Constraints |
| --- | --- | --- |
| `LiveAttendanceEvent` | Immutable verified provider event receipt | Unique provider event id; session association; resolved user when possible; UTC occurrence time; no browser-authored attendance. |
| `LiveAttendance` | Query-friendly participant summary | Unique `(live_session_id, user_id)`; derived from the ledger; instructor/admin reads stay course scoped; student sees own row only. |
| `LiveSession.scheduled_timezone` (only if needed) | Preserve IANA wall-clock intent alongside existing UTC times | Do not replace `timestamptz` schedule fields with naive strings. |

The trusted flow is:

```text
LiveKit signed webhook
  → FastAPI signature verification
  → LiveAttendanceEvent idempotent insert
  → LiveAttendance transactional projection
  → instructor roster / student self-view
```

### 5C: recording metadata, not a media subsystem — implemented

`LiveRecording` is the lifecycle link for provider Egress state
(`live_session_id`, unique provider job id, status and `media_id`). A dedicated
event receipt table provides webhook idempotency without changing attendance.
The actual bytes remain in **existing** private `Media`, and direct playback is
course-RBAC scoped. Automatic lesson mutation/Activity creation is deliberately
deferred; the finished LiveSession is the MVP playback surface.

### 5D: notification delivery

A minimal in-app notification entity may reference an existing resource UUID,
recipient, type, read timestamp and unique dedupe key. It must not duplicate
assignment, attendance or recording state. Email is an optional delivery
channel through existing transaction-mail utilities.

## Permission model for extensions

The existing role JSON rights and `check_resource_access(course_uuid, action)`
remain the authority. A future LiveSession/attendance/recording route resolves
its parent course first, then authorizes it.

| Actor | Schedule / attendance | Homework | Recording |
| --- | --- | --- | --- |
| Organization Admin | Course `UPDATE` for managed courses; organization view only through existing member rights | Existing create/review rights | Publish/manage in managed course |
| Instructor | Course `UPDATE` plus session-instructor ownership for start/end and roster | Existing create/review rights | Attach/publish only in permitted course |
| Student | Course `READ`; join and see own attendance only | Existing submit/read-own-result rights | Course `READ` playback only |

No route should infer authority from a display role label. The backend remains
the security boundary; navigation only reflects resolved capabilities.

## Duplicate systems deliberately avoided

| Need | Reuse | Do not create |
| --- | --- | --- |
| Course access / first cohort | User Groups + resource links | `MentoraEnrollment` or a parallel access table |
| Learning progress | Trails and Trail Steps | Another completion engine |
| Homework/review | Assignments and submission tables | `MentoraHomework`, `Submission`, `Grade` |
| Quizzes | Assignment quiz task / inline quiz block | A new quiz engine |
| Recording bytes and playback | Media + hosted-video Activity | A second file/video storage service |
| External integration | FastAPI provider boundary, signed outbound webhooks and existing Redis job pattern | Browser webhook processing or a new message broker |
