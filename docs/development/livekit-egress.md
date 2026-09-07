# LiveKit Egress development

Mentora records live lessons with the self-hosted LiveKit Egress worker. Egress
produces the MP4; the existing LearnHouse `Media` model, S3-compatible storage
configuration and authenticated Range endpoint remain the storage and playback
boundary.

## Versions and topology

Development pins `livekit/egress:v1.14.1` with `livekit/livekit-server:v1.13.5`.
Egress 1.14.1 is the current stable release and implements the unified
`StartEgress` API supported by LiveKit room server 1.13.5. Both services use
the existing Redis service at
`redis:6379` for worker discovery. One worker is intentionally sized for one
simultaneous recorded lesson.

```text
FastAPI -> LiveKit StartEgress/StopEgress
             |                 |
             v                 v
        Egress worker ----> private S3-compatible bucket
             |
             v signed webhook
        LiveRecording -> existing Media -> authenticated playback
```

## Local storage

The development compose file adds MinIO as the local implementation of the
same S3-compatible contract already supported by LearnHouse. It is not a
second product storage abstraction. Only its S3 API is bound to localhost;
the administration console is not exposed. `minio-init` idempotently creates
the private `learnhouse-media` bucket.

Copy `apps/api/.env.example` to `apps/api/.env` (the normal dev bootstrap does
this automatically), then run `./scripts/dev.sh`. The API uses
`http://localhost:9001`; Egress receives the server-only
`LIVEKIT_EGRESS_S3_ENDPOINT=http://minio:9000`. Replace every
development credential and endpoint in non-local deployments.

## Recording contract

Recording is explicit, never automatic. An authorized instructor starts a
RoomComposite recording with the official `speaker` layout, H.264 720p/30
preset and one MP4 output. The backend generates the opaque object key under
`content/orgs/<org>/recordings/<session>/<recording>.mp4`; the browser cannot
provide a room name, bucket, key or credential.

`LiveRecording` moves monotonically through `starting`, `recording`,
`processing`, then `ready` or `failed`. A partial unique database index prevents
two active jobs for one session. Ending a lesson requests `StopEgress`, while
the recording remains processing until a verified `egress_ended` webhook.

The existing signed LiveKit webhook endpoint routes `egress_started`,
`egress_updated` and `egress_ended` into a dedicated idempotency ledger. A
successful final event must reference the exact server-generated MP4 key and
the object must exist in configured storage before a private `Media` row is
created. Failed, unknown, duplicate, stale or out-of-order events cannot create
ready media or regress a terminal state.

## Access and failure behavior

Recording controls require the parent course's existing `UPDATE` permission.
Playback and direct Media byte requests require the parent course's `READ`
permission. Recording Media stays out of the generic library and cannot be
deleted through generic Media mutation routes, preventing broken ready links.

Egress/storage failures are exposed as sanitized product states. There is no
fake retry after a room has ended because the source media may no longer exist.
Attaching a recording to a lesson and destructive deletion/retention policy are
deferred until their product semantics are explicit.

RoomComposite uses headless Chromium plus encoding and is materially heavier
than normal API traffic. Production should isolate workers, provide CPU/memory
monitoring, private object storage, retention/backup policy and non-development
secrets. Autoscaling and production deployment are intentionally Phase 6 work.
