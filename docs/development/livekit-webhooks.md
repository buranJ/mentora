# LiveKit webhooks and verified attendance

Mentora receives LiveKit server webhooks directly in FastAPI:

```text
POST /api/v1/live-sessions/webhooks/livekit
Content-Type: application/webhook+json
Authorization: <LiveKit signed JWT>
```

## Security boundary

The router reads the raw request body once and passes those exact UTF-8 bytes,
together with the Authorization value, to the installed official
`livekit.api.WebhookReceiver` and `TokenVerifier`. The receiver verifies both
the JWT signature and its SHA-256 payload hash. JSON is not parsed and
reserialized before verification. Missing authorization, payload tampering and
invalid signatures are rejected without exposing keys or token contents.

The verified room name is resolved against `LiveSession.livekit_room_name`.
The endpoint does not accept a caller-supplied session id. Participant identity
must match the backend-generated `user_<user_uuid>` format and resolve to an
existing user; display names, metadata, email and roles are never trusted.

## Attendance semantics

- `participant_joined` opens a connected interval and increments join count.
- `participant_left` closes the current interval.
- `participant_connection_aborted` is retained but never counted.
- `room_finished` closes remaining open intervals at the finish time.

Camera, microphone and track events are not attendance. Reconnects create
multiple intervals; total duration is the sum of closed intervals. The
projection is rebuilt from immutable events ordered by UTC occurrence time,
event semantic order and LiveKit event id, so out-of-order delivery converges
to the same result.

`livekit_event_id` has a PostgreSQL UNIQUE constraint. Duplicate verified
deliveries return success without changing join count or duration. The event
insert and attendance projection commit in one database transaction.

Only minimal identifiers and timestamps are retained. Authorization headers,
JWTs, API secrets and raw webhook payloads are not stored or logged.

## Local configuration

`docker/livekit.mentora-dev.yaml` configures the pinned container to send to:

```text
http://host.docker.internal:1338/api/v1/live-sessions/webhooks/livekit
```

FastAPI runs on the development host while LiveKit runs in Docker, so
`localhost` inside the LiveKit container would be incorrect. `./scripts/dev.sh`
mounts this local-only configuration through the existing Compose service.
The file uses the documented development key; production secrets remain
deployment configuration and never enter the frontend.

Check delivery with:

```bash
docker compose -f docker/docker-compose.mentora-dev.yml -p learnhouse-dev ps
docker logs mentora-livekit-dev
curl http://localhost:1338/api/v1/health
```

An unsigned request must return `401`. A signed event from LiveKit returns
`{"status":"processed"}` or, on retry, `{"status":"duplicate"}`. An
unknown verified room is ignored and creates no attendance.

## Timezone policy

Session and attendance timestamps are timezone-aware UTC instants.
`LiveSession.scheduled_timezone` is an optional IANA identifier such as
`Asia/Bishkek`, never a fixed offset such as `GMT+6`. The frontend sends UTC
ISO timestamps and renders agenda days and times in the resolved browser/user
timezone. Date-boundary behavior has a focused test.

## Troubleshooting and production

If no events arrive, check the LiveKit log for webhook response status, then
confirm port 1338 is reachable from `host.docker.internal`. A `401` indicates a
key mismatch or verification failure. A successful `ignored` response usually
means an unsupported event, unknown room or missing trusted identity.

Production requires HTTPS, production LiveKit keys, restricted ingress, rate
limits and normal database backup/retention policy. Do not disable verification,
forward webhooks through the browser or alter WebRTC networking to force a
smoke result. Recording/Egress and notifications remain later phases.
