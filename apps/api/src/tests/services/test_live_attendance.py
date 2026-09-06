"""Focused Phase 5A scheduling, webhook and attendance tests."""

import base64
from datetime import datetime, timedelta, timezone
import hashlib
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI, HTTPException
from google.protobuf.json_format import MessageToJson
from httpx import ASGITransport, AsyncClient
from livekit import api as livekit_api
from livekit.protocol.models import ParticipantInfo, Room
from livekit.protocol.webhook import WebhookEvent
from pydantic import ValidationError
import pytest
from sqlmodel import func, select

from src.core.events.database import get_db_session
from src.db.live_learning import LiveAttendance, LiveAttendanceEvent, LiveSession, LiveSessionCreate, LiveSessionStatus
from src.db.roles import Role, RoleTypeEnum
from src.db.user_organizations import UserOrganization
from src.db.users import User
from src.routers.live_sessions import router
from src.services.live_learning.attendance import get_attendance_roster, get_own_attendance, process_livekit_event
from src.services.live_learning.live_sessions import create_live_session, list_live_session_agenda


WEBHOOK_SECRET = "local-test-secret-with-at-least-32-characters"


async def _session(db, course, admin_user, *, start=None, status=LiveSessionStatus.SCHEDULED):
    item = LiveSession(
        session_uuid=f"live_{int((start or datetime.now(timezone.utc)).timestamp())}_{status.value}",
        livekit_room_name=f"room_{int((start or datetime.now(timezone.utc)).timestamp())}_{status.value}",
        course_id=course.id,
        org_id=course.org_id,
        instructor_id=admin_user.id,
        title="Live lesson",
        scheduled_start_at=start,
        scheduled_timezone="Asia/Bishkek" if start else None,
        status=status,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


def _event(kind, event_id, room_name, occurred_at, identity=None):
    participant = ParticipantInfo(identity=identity or "", sid=f"sid_{event_id}") if identity is not None else None
    return WebhookEvent(
        event=kind,
        id=event_id,
        created_at=int(occurred_at.timestamp()),
        room=Room(name=room_name),
        participant=participant,
    )


def _signed_body(event):
    body = MessageToJson(event)
    payload_hash = base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()
    token = livekit_api.AccessToken("devkey", WEBHOOK_SECRET).with_sha256(payload_hash).to_jwt()
    return body, token


@pytest.mark.asyncio
async def test_schedule_validation_and_create_uses_utc(db, course, admin_user, mock_request):
    start = datetime(2026, 9, 10, 18, 0, tzinfo=timezone(timedelta(hours=6)))
    payload = LiveSessionCreate(
        title="FastAPI",
        scheduled_start_at=start,
        scheduled_end_at=start + timedelta(minutes=90),
        scheduled_timezone="Asia/Bishkek",
    )
    with patch("src.services.live_learning.live_sessions.check_resource_access", new_callable=AsyncMock):
        result = await create_live_session(mock_request, course.course_uuid, payload, admin_user, db)
    assert result.scheduled_start_at == datetime(2026, 9, 10, 12, 0, tzinfo=timezone.utc)
    assert result.scheduled_timezone == "Asia/Bishkek"

    with pytest.raises(ValidationError):
        LiveSessionCreate(title="Invalid", scheduled_start_at=start, scheduled_end_at=start - timedelta(minutes=1))
    with pytest.raises(ValidationError):
        LiveSessionCreate(title="Invalid", scheduled_start_at=start.replace(tzinfo=None))


@pytest.mark.asyncio
async def test_student_and_unauthorized_instructor_cannot_schedule(db, course, regular_user, mock_request):
    denied = HTTPException(status_code=403, detail="denied")
    with patch("src.services.live_learning.live_sessions.check_resource_access", new_callable=AsyncMock, side_effect=denied):
        with pytest.raises(HTTPException) as error:
            await create_live_session(mock_request, course.course_uuid, LiveSessionCreate(title="No"), regular_user, db)
    assert error.value.status_code == 403


@pytest.mark.asyncio
async def test_agenda_upcoming_past_and_range_are_scoped(db, course, admin_user, regular_user, mock_request):
    now = datetime.now(timezone.utc)
    upcoming = await _session(db, course, admin_user, start=now + timedelta(days=1))
    past = await _session(db, course, admin_user, start=now - timedelta(days=1), status=LiveSessionStatus.ENDED)
    result = await list_live_session_agenda(mock_request, "test-org", regular_user, db, timing="upcoming")
    assert [item.session_uuid for item in result] == [upcoming.session_uuid]
    result = await list_live_session_agenda(mock_request, "test-org", regular_user, db, timing="past")
    assert [item.session_uuid for item in result] == [past.session_uuid]
    result = await list_live_session_agenda(
        mock_request,
        "test-org",
        regular_user,
        db,
        timing="all",
        from_at=now,
        to_at=now + timedelta(days=2),
    )
    assert [item.session_uuid for item in result] == [upcoming.session_uuid]
    assert await list_live_session_agenda(mock_request, "other-org", regular_user, db) == []


@pytest.mark.asyncio
async def test_verified_webhook_signature_missing_invalid_and_tampered(db, monkeypatch):
    monkeypatch.setenv("LIVEKIT_URL", "ws://localhost:7880")
    monkeypatch.setenv("LIVEKIT_API_KEY", "devkey")
    monkeypatch.setenv("LIVEKIT_API_SECRET", WEBHOOK_SECRET)
    event = _event("track_published", "evt_signature", "unknown", datetime.now(timezone.utc))
    body, token = _signed_body(event)
    app = FastAPI()
    app.include_router(router, prefix="/api/v1/live-sessions")
    app.dependency_overrides[get_db_session] = lambda: db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        valid = await client.post(
            "/api/v1/live-sessions/webhooks/livekit",
            content=body,
            headers={"Authorization": token, "Content-Type": "application/webhook+json"},
        )
        invalid = await client.post(
            "/api/v1/live-sessions/webhooks/livekit",
            content=body,
            headers={"Authorization": "invalid", "Content-Type": "application/webhook+json"},
        )
        missing = await client.post(
            "/api/v1/live-sessions/webhooks/livekit",
            content=body,
            headers={"Content-Type": "application/webhook+json"},
        )
        tampered = await client.post(
            "/api/v1/live-sessions/webhooks/livekit",
            content=body + " ",
            headers={"Authorization": token, "Content-Type": "application/webhook+json"},
        )
    assert valid.status_code == 200
    assert invalid.status_code == 401
    assert missing.status_code == 401
    assert tampered.status_code == 401


@pytest.mark.asyncio
async def test_duplicate_join_is_idempotent_and_unknown_mapping_is_safe(db, course, admin_user, regular_user):
    live_session = await _session(db, course, admin_user)
    room_name = live_session.livekit_room_name
    at = datetime(2026, 9, 10, 12, 0, tzinfo=timezone.utc)
    joined = _event("participant_joined", "evt_join", room_name, at, "user_user_regular")
    assert await process_livekit_event(joined, db) == "processed"
    assert await process_livekit_event(joined, db) == "duplicate"
    summary = (await db.execute(select(LiveAttendance))).scalars().one()
    assert summary.join_count == 1
    assert (await db.execute(select(func.count()).select_from(LiveAttendanceEvent))).scalar_one() == 1

    unknown_room = _event("participant_joined", "evt_unknown_room", "not_a_room", at, "user_user_regular")
    assert await process_livekit_event(unknown_room, db) == "ignored"
    unknown_user = _event("participant_joined", "evt_unknown_user", room_name, at, "external_guest")
    assert await process_livekit_event(unknown_user, db) == "processed"
    assert (await db.execute(select(func.count()).select_from(LiveAttendance))).scalar_one() == 1


@pytest.mark.asyncio
async def test_reconnect_and_out_of_order_events_rebuild_exact_duration(db, course, admin_user):
    live_session = await _session(db, course, admin_user)
    base = datetime(2026, 9, 10, 12, 0, tzinfo=timezone.utc)
    identity = "user_user_admin"
    events = [
        _event("participant_left", "evt_leave_2", live_session.livekit_room_name, base + timedelta(minutes=60), identity),
        _event("participant_joined", "evt_join_2", live_session.livekit_room_name, base + timedelta(minutes=25), identity),
        _event("participant_left", "evt_leave_1", live_session.livekit_room_name, base + timedelta(minutes=20), identity),
        _event("participant_joined", "evt_join_1", live_session.livekit_room_name, base, identity),
    ]
    for event in events:
        await process_livekit_event(event, db)
    summary = (await db.execute(select(LiveAttendance))).scalars().one()
    assert summary.join_count == 2
    assert summary.total_duration_seconds == 55 * 60
    assert summary.first_joined_at.replace(tzinfo=timezone.utc) == base
    assert summary.last_left_at.replace(tzinfo=timezone.utc) == base + timedelta(minutes=60)
    assert summary.is_present is False


@pytest.mark.asyncio
async def test_abort_does_not_count_and_room_finish_closes_open_interval(db, course, admin_user):
    live_session = await _session(db, course, admin_user)
    base = datetime(2026, 9, 10, 12, 0, tzinfo=timezone.utc)
    identity = "user_user_admin"
    await process_livekit_event(
        _event("participant_connection_aborted", "evt_abort", live_session.livekit_room_name, base, identity), db
    )
    assert (await db.execute(select(LiveAttendance))).scalars().all() == []
    await process_livekit_event(
        _event("participant_joined", "evt_open", live_session.livekit_room_name, base + timedelta(minutes=5), identity), db
    )
    await process_livekit_event(
        _event("room_finished", "evt_finish", live_session.livekit_room_name, base + timedelta(minutes=50)), db
    )
    summary = (await db.execute(select(LiveAttendance))).scalars().one()
    assert summary.total_duration_seconds == 45 * 60
    assert summary.is_present is False


@pytest.mark.asyncio
async def test_roster_includes_absent_student_and_student_sees_only_self(db, course, admin_user, regular_user, mock_request):
    live_session = await _session(db, course, admin_user)
    instructor_role = Role(
        id=3,
        name="Instructor",
        org_id=course.org_id,
        role_type=RoleTypeEnum.TYPE_ORGANIZATION,
        role_uuid="role_instructor",
        rights={},
        creation_date=str(datetime.now()),
        update_date=str(datetime.now()),
    )
    instructor = User(
        id=3,
        username="instructor",
        first_name="Course",
        last_name="Instructor",
        email="instructor@test.com",
        password="hashed_password",
        user_uuid="user_instructor",
        creation_date=str(datetime.now()),
        update_date=str(datetime.now()),
    )
    db.add(instructor_role)
    db.add(instructor)
    await db.commit()
    db.add(
        UserOrganization(
            user_id=instructor.id,
            org_id=course.org_id,
            role_id=instructor_role.id,
            creation_date=str(datetime.now()),
            update_date=str(datetime.now()),
        )
    )
    await db.commit()
    with patch("src.services.live_learning.attendance.check_resource_access", new_callable=AsyncMock):
        roster = await get_attendance_roster(mock_request, live_session.session_uuid, admin_user, db)
        own = await get_own_attendance(mock_request, live_session.session_uuid, regular_user, db)
    assert len(roster) == 1
    assert roster[0].user.id == regular_user.id
    assert roster[0].joined is False
    assert own.joined is False

    denied = HTTPException(status_code=403, detail="denied")
    with patch("src.services.live_learning.attendance.check_resource_access", new_callable=AsyncMock, side_effect=denied):
        with pytest.raises(HTTPException):
            await get_attendance_roster(mock_request, live_session.session_uuid, regular_user, db)
