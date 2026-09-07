"""Focused Phase 5C recording lifecycle, RBAC and Media integration tests."""

from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import HTTPException
from livekit import api as livekit_api
from livekit.protocol.webhook import WebhookEvent
import pytest
from sqlmodel import func, select

from src.db.live_learning import (
    LiveRecording,
    LiveRecordingEvent,
    LiveRecordingStatus,
    LiveSession,
    LiveSessionStatus,
)
from src.db.media.media import Media
from src.security.rbac import AccessAction
from src.services.live_learning.recordings import (
    list_recordings,
    process_recording_event,
    start_recording,
    stop_recording,
)
from src.services.media.media_access import authorize_recording_media_access


NOW_NS = 1_789_000_000_000_000_000


class Provider:
    def __init__(self):
        self.started = []
        self.stopped = []

    async def start_room_recording(self, **kwargs):
        self.started.append(kwargs)
        return livekit_api.EgressInfo(
            egress_id="EG_test",
            status=livekit_api.EGRESS_ACTIVE,
            started_at=NOW_NS,
            updated_at=NOW_NS,
        )

    async def stop_recording(self, **kwargs):
        self.stopped.append(kwargs)
        return livekit_api.EgressInfo(egress_id=kwargs["egress_id"], status=livekit_api.EGRESS_ENDING)


async def _live_session(db, course, admin_user):
    row = LiveSession(
        session_uuid="live_recording_test",
        livekit_room_name="opaque_room_recording_test",
        course_id=course.id,
        org_id=course.org_id,
        instructor_id=admin_user.id,
        title="Recorded lesson",
        status=LiveSessionStatus.LIVE,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return row


def _event(kind, event_id, info):
    return WebhookEvent(event=kind, id=event_id, created_at=1_789_000_000, egress_info=info)


@pytest.mark.asyncio
async def test_instructor_starts_with_server_room_and_double_start_is_blocked(db, course, admin_user, mock_request):
    await _live_session(db, course, admin_user)
    provider = Provider()
    storage = MagicMock()
    with patch("src.services.live_learning.recordings.check_resource_access", new_callable=AsyncMock), \
         patch("src.services.live_learning.recordings.is_s3_enabled", return_value=True), \
         patch("src.services.live_learning.recordings.get_storage_client", return_value=storage):
        result = await start_recording(mock_request, "live_recording_test", admin_user, db, provider)
        with pytest.raises(HTTPException) as conflict:
            await start_recording(mock_request, "live_recording_test", admin_user, db, provider)
    assert result.status == LiveRecordingStatus.RECORDING
    assert provider.started[0]["room_name"] == "opaque_room_recording_test"
    assert provider.started[0]["storage_key"].startswith("content/orgs/")
    assert "egress_id" not in result.model_dump()
    assert "storage_key" not in result.model_dump()
    assert conflict.value.status_code == 409
    assert len(provider.started) == 1


@pytest.mark.asyncio
async def test_student_cannot_start_or_stop_recording(db, course, admin_user, regular_user, mock_request):
    await _live_session(db, course, admin_user)
    denied = HTTPException(status_code=403, detail="denied")
    with patch("src.services.live_learning.recordings.check_resource_access", new_callable=AsyncMock, side_effect=denied):
        with pytest.raises(HTTPException) as start_denied:
            await start_recording(mock_request, "live_recording_test", regular_user, db, Provider())
        with pytest.raises(HTTPException) as stop_denied:
            await stop_recording(mock_request, "live_recording_test", regular_user, db, Provider())
    assert start_denied.value.status_code == 403
    assert stop_denied.value.status_code == 403


@pytest.mark.asyncio
async def test_instructor_without_course_update_cannot_start(db, course, admin_user, mock_request):
    await _live_session(db, course, admin_user)
    provider = Provider()
    denied = HTTPException(status_code=403, detail="denied")
    with patch(
        "src.services.live_learning.recordings.check_resource_access",
        new_callable=AsyncMock,
        side_effect=denied,
    ):
        with pytest.raises(HTTPException) as result:
            await start_recording(
                mock_request, "live_recording_test", admin_user, db, provider
            )
    assert result.value.status_code == 403
    assert provider.started == []


@pytest.mark.asyncio
async def test_authorized_stop_calls_livekit_and_enters_processing(db, course, admin_user, mock_request):
    live_session = await _live_session(db, course, admin_user)
    recording = LiveRecording(
        recording_uuid="recording_stop",
        live_session_id=live_session.id,
        egress_id="EG_stop",
        created_by_user_id=admin_user.id,
        status=LiveRecordingStatus.RECORDING,
        storage_key="content/orgs/test/recordings/stop.mp4",
    )
    db.add(recording)
    await db.commit()
    provider = Provider()
    with patch("src.services.live_learning.recordings.check_resource_access", new_callable=AsyncMock):
        result = await stop_recording(mock_request, live_session.session_uuid, admin_user, db, provider)
    assert result.status == LiveRecordingStatus.PROCESSING
    assert provider.stopped == [{"egress_id": "EG_stop"}]


@pytest.mark.asyncio
async def test_webhooks_are_idempotent_monotonic_and_finalize_private_media(db, course, admin_user):
    live_session = await _live_session(db, course, admin_user)
    recording = LiveRecording(
        recording_uuid="recording_webhook",
        live_session_id=live_session.id,
        egress_id="EG_webhook",
        created_by_user_id=admin_user.id,
        status=LiveRecordingStatus.STARTING,
        storage_key="content/orgs/test/recordings/recording_webhook.mp4",
    )
    db.add(recording)
    await db.commit()
    await db.refresh(recording)

    started_info = livekit_api.EgressInfo(
        egress_id=recording.egress_id,
        status=livekit_api.EGRESS_ACTIVE,
        started_at=NOW_NS,
        updated_at=NOW_NS,
    )
    assert await process_recording_event(_event("egress_started", "evt_started", started_info), db) == "processed"
    assert await process_recording_event(_event("egress_started", "evt_started", started_info), db) == "duplicate"

    processing_info = livekit_api.EgressInfo(
        egress_id=recording.egress_id,
        status=livekit_api.EGRESS_ENDING,
        started_at=NOW_NS,
        updated_at=NOW_NS + 1_000_000_000,
    )
    assert await process_recording_event(
        _event("egress_updated", "evt_processing", processing_info), db
    ) == "processed"
    await db.refresh(recording)
    assert recording.status == LiveRecordingStatus.PROCESSING

    completed_info = livekit_api.EgressInfo(
        egress_id=recording.egress_id,
        status=livekit_api.EGRESS_COMPLETE,
        started_at=NOW_NS,
        ended_at=NOW_NS + 65_000_000_000,
        updated_at=NOW_NS + 65_000_000_000,
        file_results=[livekit_api.FileInfo(
            filename=recording.storage_key,
            duration=65_000_000_000,
            size=1234,
        )],
    )
    storage = MagicMock()
    storage.head_object.return_value = {"ContentLength": 1234}
    with patch("src.services.live_learning.recordings.is_s3_enabled", return_value=True), \
         patch("src.services.live_learning.recordings.get_storage_client", return_value=storage), \
         patch("src.services.live_learning.recordings.get_s3_bucket_name", return_value="media"):
        assert await process_recording_event(_event("egress_ended", "evt_ended", completed_info), db) == "processed"

    await db.refresh(recording)
    assert recording.status == LiveRecordingStatus.READY
    assert recording.duration_seconds == 65
    media = await db.get(Media, recording.media_id)
    assert media.public is False
    assert media.file_mime == "video/mp4"
    assert media.file_size == 1234
    assert media.storage_key == recording.storage_key.removeprefix("content/")

    late_started = livekit_api.EgressInfo(
        egress_id=recording.egress_id,
        status=livekit_api.EGRESS_ACTIVE,
        updated_at=NOW_NS,
    )
    assert await process_recording_event(_event("egress_started", "evt_late", late_started), db) == "stale"
    await db.refresh(recording)
    assert recording.status == LiveRecordingStatus.READY
    assert (await db.execute(select(func.count()).select_from(LiveRecordingEvent))).scalar_one() == 4


@pytest.mark.asyncio
async def test_failed_or_unknown_egress_never_creates_media(db, course, admin_user):
    live_session = await _live_session(db, course, admin_user)
    recording = LiveRecording(
        recording_uuid="recording_failed",
        live_session_id=live_session.id,
        egress_id="EG_failed",
        created_by_user_id=admin_user.id,
        status=LiveRecordingStatus.RECORDING,
        storage_key="content/orgs/test/recordings/failed.mp4",
    )
    db.add(recording)
    await db.commit()
    failed = livekit_api.EgressInfo(
        egress_id="EG_failed",
        status=livekit_api.EGRESS_FAILED,
        error="safe failure",
        updated_at=NOW_NS,
    )
    assert await process_recording_event(_event("egress_ended", "evt_failed", failed), db) == "processed"
    assert await process_recording_event(_event("egress_ended", "evt_unknown", livekit_api.EgressInfo(egress_id="EG_unknown")), db) == "ignored"
    await db.refresh(recording)
    assert recording.status == LiveRecordingStatus.FAILED
    assert recording.media_id is None


@pytest.mark.asyncio
async def test_storage_failure_does_not_create_ready_recording(db, course, admin_user):
    live_session = await _live_session(db, course, admin_user)
    recording = LiveRecording(
        recording_uuid="recording_storage_failure",
        live_session_id=live_session.id,
        egress_id="EG_storage_failure",
        created_by_user_id=admin_user.id,
        status=LiveRecordingStatus.PROCESSING,
        storage_key="content/orgs/test/recordings/storage_failure.mp4",
    )
    db.add(recording)
    await db.commit()
    completed = livekit_api.EgressInfo(
        egress_id=recording.egress_id,
        status=livekit_api.EGRESS_COMPLETE,
        started_at=NOW_NS,
        ended_at=NOW_NS + 5_000_000_000,
        updated_at=NOW_NS + 5_000_000_000,
        file_results=[livekit_api.FileInfo(
            filename=recording.storage_key,
            duration=5_000_000_000,
            size=321,
        )],
    )
    storage = MagicMock()
    storage.head_object.side_effect = RuntimeError("storage unavailable")
    with patch("src.services.live_learning.recordings.is_s3_enabled", return_value=True), \
         patch("src.services.live_learning.recordings.get_storage_client", return_value=storage), \
         patch("src.services.live_learning.recordings.get_s3_bucket_name", return_value="media"):
        assert await process_recording_event(
            _event("egress_ended", "evt_storage_failure", completed), db
        ) == "processed"

    await db.refresh(recording)
    assert recording.status == LiveRecordingStatus.FAILED
    assert recording.media_id is None
    assert (await db.execute(select(func.count()).select_from(Media))).scalar_one() == 0


@pytest.mark.asyncio
async def test_student_list_hides_failures_and_requires_course_access(db, course, admin_user, regular_user, mock_request):
    live_session = await _live_session(db, course, admin_user)
    for suffix, state in (("processing", LiveRecordingStatus.PROCESSING), ("failed", LiveRecordingStatus.FAILED)):
        db.add(LiveRecording(
            recording_uuid=f"recording_{suffix}", live_session_id=live_session.id,
            egress_id=f"EG_{suffix}", created_by_user_id=admin_user.id,
            status=state, storage_key=f"content/{suffix}.mp4",
        ))
    await db.commit()
    with patch("src.services.live_learning.recordings.check_resource_access", new_callable=AsyncMock), \
         patch("src.services.live_learning.recordings.authorization_verify_based_on_roles", new_callable=AsyncMock, return_value=False):
        rows = await list_recordings(mock_request, live_session.session_uuid, regular_user, db)
    assert [item.status for item in rows] == [LiveRecordingStatus.PROCESSING]

    denied = HTTPException(status_code=403, detail="denied")
    with patch("src.services.live_learning.recordings.check_resource_access", new_callable=AsyncMock, side_effect=denied):
        with pytest.raises(HTTPException):
            await list_recordings(mock_request, live_session.session_uuid, regular_user, db)


@pytest.mark.asyncio
async def test_direct_recording_media_access_keeps_parent_course_rbac(
    db, course, admin_user, regular_user, mock_request
):
    live_session = await _live_session(db, course, admin_user)
    media = Media(
        name="Private recording",
        media_type="upload",
        public=False,
        org_id=course.org_id,
        media_uuid="media_private_recording",
        file_id="private.mp4",
        storage_key="orgs/test/recordings/private.mp4",
        file_format="mp4",
        file_mime="video/mp4",
    )
    db.add(media)
    await db.flush()
    db.add(LiveRecording(
        recording_uuid="recording_private_media",
        live_session_id=live_session.id,
        egress_id="EG_private_media",
        media_id=media.id,
        created_by_user_id=admin_user.id,
        status=LiveRecordingStatus.READY,
        storage_key="content/orgs/test/recordings/private.mp4",
    ))
    await db.commit()

    denied = HTTPException(status_code=403, detail="denied")
    with patch(
        "src.security.rbac.check_resource_access",
        new_callable=AsyncMock,
        side_effect=denied,
    ) as access:
        with pytest.raises(HTTPException) as result:
            await authorize_recording_media_access(
                mock_request, db, regular_user, media.id
            )
    assert result.value.status_code == 403
    access.assert_awaited_once_with(
        mock_request, db, regular_user, course.course_uuid, AccessAction.READ
    )
