# Live learning — scheduling and verified attendance

Mentora uses a small, course-scoped live classroom module. LearnHouse remains
the system of record for course access and user authorization; LiveKit is the
external self-hosted media transport only.

```text
LearnHouse
├── Course
├── Lesson / Chapter / Activity
├── User and organization RBAC
└── live-learning module
    └── LiveSession (belongs to one Course)
        ├── LiveAttendanceEvent (verified provider ledger)
        ├── LiveAttendance (rebuildable per-user projection)
        └── LiveRecording (Egress lifecycle)
            ├── LiveRecordingEvent (idempotency ledger)
            └── Media (private MP4)

LiveKit Server
└── accessed only through a backend token/provider boundary
```

## Implemented boundary

`src/services/live_learning/livekit.py` is the sole LiveKit SDK boundary. It
reads `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` server-side and
issues ten-minute participant tokens. Route handlers do not sign JWTs and the
frontend never receives the API secret.

`LiveSession` contains only the necessary application state: course,
organization, instructor, title, optional schedule, lifecycle timestamps and
status (`scheduled`, `live`, `ended`). It has a random `session_uuid` and an
opaque `mentora_live_<random>` room name. Neither room names nor participant
identities contain email, phone numbers or course names.

The join flow is:

```text
browser -> authenticated FastAPI /live-sessions/{id}/join
        -> load LiveSession + Course
        -> existing course RBAC READ check
        -> LiveKitService signs a short-lived, room-bound token
        -> browser connects directly to self-hosted LiveKit
```

Creating, starting and ending a session require existing course `UPDATE` RBAC.
Students receive room-join, subscribe, camera, microphone and data/chat grants;
instructors additionally receive screen-sharing. No client receives room admin,
room creation, recording or ingress permissions.

`LiveSession` remains the sole scheduling source of truth. Its planned start
and optional end are UTC instants; `scheduled_timezone` preserves the IANA
timezone in which the instructor entered the schedule. Agenda endpoints are
permission-scoped projections over LiveSession, not a separate Event domain.

Attendance is sourced only from signed LiveKit server webhooks. FastAPI passes
the unmodified request body and Authorization JWT to the official
`WebhookReceiver`, maps `room.name` to the opaque `livekit_room_name`, and maps
the server-generated `user_<user_uuid>` participant identity to a local user.
Unknown rooms and identities never create phantom sessions or users.

Verified supported events are written to `LiveAttendanceEvent`, protected by a
database-unique LiveKit event id. `LiveAttendance` is deterministically rebuilt
for the affected session/user in chronological order. This makes retries and
out-of-order delivery safe and counts reconnect intervals without counting the
disconnected gaps. `participant_connection_aborted` remains evidence but does
not count attendance; `room_finished` defensively closes an open interval.

Recording is an explicit instructor action. The backend calls unified LiveKit
`StartEgress`/`StopEgress`; the signed webhook endpoint advances the separate
recording lifecycle and registers a private existing `Media` row only after the
server-generated MP4 exists in storage. Attendance event semantics remain
unchanged. Ingress, notifications and persistent chat are not part of this
module. See [`../development/livekit-egress.md`](../development/livekit-egress.md).

## Classroom presentation architecture

The LiveKit backend contract remains unchanged: `LiveClassroom` obtains its backend-owned server URL and token through the existing API client, then mounts the official `LiveKitRoom`. No token generation, grants, room names, participant identities or WebRTC transport settings are handled by the presentation layer.

- `LiveClassroom` owns product-level session loading, scheduled/ended/error states and instructor-only end-session confirmation.
- `LiveKitRoom` remains the official context provider for connection and device failures.
- `VideoConference` remains the official composition for video, participant tiles, chat, controls and screen-share-aware layout.
- `ConnectionStatus` turns official connection state into localized product copy.
- `RoomAudioRenderer` remains responsible for remote audio playback.

Device failures show browser-permission guidance instead of raw browser exceptions. Browser runners that cannot establish Docker ICE validate token/signaling/UI only; actual media transport remains a manual check in a browser that can reach the configured LiveKit network.
