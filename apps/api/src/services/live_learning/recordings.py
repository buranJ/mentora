"""Course-scoped LiveKit Egress recording lifecycle and Media finalization."""

import asyncio
from datetime import datetime, timezone
import logging
from pathlib import PurePosixPath
from uuid import uuid4

from fastapi import HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from livekit import api as livekit_api

from src.db.courses.courses import Course
from src.db.live_learning import (
    LiveRecording,
    LiveRecordingEvent,
    LiveRecordingRead,
    LiveRecordingStatus,
    LiveSession,
    LiveSessionStatus,
)
from src.db.media.media import Media, MediaTypeEnum
from src.db.organizations import Organization
from src.db.resource_authors import (
    ResourceAuthor,
    ResourceAuthorshipEnum,
    ResourceAuthorshipStatusEnum,
)
from src.db.users import PublicUser
from src.security.rbac import AccessAction, authorization_verify_based_on_roles, check_resource_access
from src.services.courses.transfer.storage_utils import (
    get_s3_bucket_name,
    get_storage_client,
    is_s3_enabled,
)
from src.services.live_learning.livekit import LiveKitConfigurationError, LiveKitService


logger = logging.getLogger(__name__)
EGRESS_EVENTS = {"egress_started", "egress_updated", "egress_ended"}
ACTIVE_STATUSES = (LiveRecordingStatus.STARTING, LiveRecordingStatus.RECORDING)
TERMINAL_STATUSES = (LiveRecordingStatus.READY, LiveRecordingStatus.FAILED)


def _as_utc_from_ns(value: int | None) -> datetime | None:
    if not value or value <= 0:
        return None
    return datetime.fromtimestamp(value / 1_000_000_000, tz=timezone.utc)


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _safe_failure(value: object) -> str:
    text = " ".join(str(value or "Recording failed").split())
    return text[:500]


async def _load_recording_context(db_session: AsyncSession, session_uuid: str):
    row = (await db_session.execute(
        select(LiveSession, Course, Organization)
        .join(Course, Course.id == LiveSession.course_id)
        .join(Organization, Organization.id == LiveSession.org_id)
        .where(LiveSession.session_uuid == session_uuid)
    )).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Live session not found")
    return row


def _as_read(recording: LiveRecording, session_uuid: str, media: Media | None, *, manager: bool) -> LiveRecordingRead:
    return LiveRecordingRead(
        recording_uuid=recording.recording_uuid,
        session_uuid=session_uuid,
        status=recording.status,
        started_at=recording.started_at,
        ended_at=recording.ended_at,
        duration_seconds=recording.duration_seconds,
        failure_reason=recording.failure_reason if manager else None,
        media_uuid=media.media_uuid if media else None,
        file_size=media.file_size if media else None,
        created_at=recording.created_at,
        updated_at=recording.updated_at,
    )


async def list_recordings(request: Request, session_uuid: str, current_user: PublicUser, db_session: AsyncSession):
    live_session, course, _ = await _load_recording_context(db_session, session_uuid)
    await check_resource_access(request, db_session, current_user, course.course_uuid, AccessAction.READ)
    manager = await authorization_verify_based_on_roles(
        request, current_user.id, "update", course.course_uuid, db_session
    )
    query = (
        select(LiveRecording, Media)
        .join(Media, Media.id == LiveRecording.media_id, isouter=True)
        .where(LiveRecording.live_session_id == live_session.id)
        .order_by(LiveRecording.created_at.desc())
    )
    if not manager:
        query = query.where(LiveRecording.status != LiveRecordingStatus.FAILED)
    rows = (await db_session.execute(query)).all()
    return [_as_read(recording, session_uuid, media, manager=manager) for recording, media in rows]


async def start_recording(
    request: Request,
    session_uuid: str,
    current_user: PublicUser,
    db_session: AsyncSession,
    provider: LiveKitService | None = None,
):
    live_session, course, org = await _load_recording_context(db_session, session_uuid)
    await check_resource_access(request, db_session, current_user, course.course_uuid, AccessAction.UPDATE)
    if live_session.status != LiveSessionStatus.LIVE:
        raise HTTPException(status_code=409, detail="Live session must be active before recording")
    if not is_s3_enabled() or get_storage_client() is None:
        raise HTTPException(status_code=503, detail="Recording storage is unavailable")

    now = datetime.now(timezone.utc)
    recording_uuid = f"recording_{uuid4().hex}"
    storage_key = f"content/orgs/{org.org_uuid}/recordings/{live_session.session_uuid}/{recording_uuid}.mp4"
    recording = LiveRecording(
        recording_uuid=recording_uuid,
        live_session_id=live_session.id,
        created_by_user_id=current_user.id,
        status=LiveRecordingStatus.STARTING,
        storage_key=storage_key,
        created_at=now,
        updated_at=now,
    )
    db_session.add(recording)
    try:
        await db_session.commit()
    except IntegrityError:
        await db_session.rollback()
        raise HTTPException(status_code=409, detail="A recording is already active")
    await db_session.refresh(recording)

    try:
        info = await (provider or LiveKitService()).start_room_recording(
            room_name=live_session.livekit_room_name,
            storage_key=storage_key,
        )
        if not getattr(info, "egress_id", ""):
            raise RuntimeError("Egress returned no identifier")
        recording.egress_id = info.egress_id
        recording.status = (
            LiveRecordingStatus.RECORDING
            if info.status == livekit_api.EGRESS_ACTIVE
            else LiveRecordingStatus.STARTING
        )
        recording.started_at = _as_utc_from_ns(getattr(info, "started_at", 0)) or now
        recording.external_updated_at = _as_utc_from_ns(getattr(info, "updated_at", 0))
        recording.updated_at = datetime.now(timezone.utc)
        db_session.add(recording)
        await db_session.commit()
        await db_session.refresh(recording)
        logger.info(
            "Live recording started recording_id=%s live_session_id=%s egress_id=%s status=%s",
            recording.id, live_session.id, recording.egress_id, recording.status,
        )
        return _as_read(recording, session_uuid, None, manager=True)
    except HTTPException:
        raise
    except Exception as exc:
        recording.status = LiveRecordingStatus.FAILED
        recording.failure_reason = _safe_failure(exc)
        recording.updated_at = datetime.now(timezone.utc)
        db_session.add(recording)
        await db_session.commit()
        logger.warning(
            "Live recording start failed recording_id=%s live_session_id=%s category=%s",
            recording.id, live_session.id, type(exc).__name__,
        )
        raise HTTPException(status_code=503, detail="Recording service is temporarily unavailable")


async def _stop_active(
    live_session: LiveSession,
    db_session: AsyncSession,
    provider: LiveKitService | None = None,
) -> LiveRecording | None:
    recording = (await db_session.execute(
        select(LiveRecording)
        .where(
            LiveRecording.live_session_id == live_session.id,
            LiveRecording.status.in_(ACTIVE_STATUSES),
        )
        .with_for_update()
    )).scalars().first()
    if recording is None:
        return None
    if not recording.egress_id:
        raise HTTPException(status_code=409, detail="Recording is still starting")
    try:
        await (provider or LiveKitService()).stop_recording(egress_id=recording.egress_id)
    except LiveKitConfigurationError:
        raise HTTPException(status_code=503, detail="Recording service is temporarily unavailable")
    except Exception as exc:
        logger.warning(
            "Live recording stop failed recording_id=%s live_session_id=%s category=%s",
            recording.id, live_session.id, type(exc).__name__,
        )
        raise HTTPException(status_code=503, detail="Could not stop recording")
    recording.status = LiveRecordingStatus.PROCESSING
    recording.updated_at = datetime.now(timezone.utc)
    db_session.add(recording)
    await db_session.commit()
    await db_session.refresh(recording)
    logger.info(
        "Live recording stop requested recording_id=%s live_session_id=%s egress_id=%s",
        recording.id, live_session.id, recording.egress_id,
    )
    return recording


async def stop_recording(
    request: Request,
    session_uuid: str,
    current_user: PublicUser,
    db_session: AsyncSession,
    provider: LiveKitService | None = None,
):
    live_session, course, _ = await _load_recording_context(db_session, session_uuid)
    await check_resource_access(request, db_session, current_user, course.course_uuid, AccessAction.UPDATE)
    recording = await _stop_active(live_session, db_session, provider)
    if recording is None:
        raise HTTPException(status_code=409, detail="No active recording")
    return _as_read(recording, session_uuid, None, manager=True)


async def stop_active_recording_on_session_end(
    live_session: LiveSession,
    db_session: AsyncSession,
    provider: LiveKitService | None = None,
) -> None:
    try:
        await _stop_active(live_session, db_session, provider)
    except Exception as exc:
        logger.warning(
            "Live session ended but recording stop failed live_session_id=%s category=%s",
            live_session.id, type(exc).__name__,
        )


def _event_time(event) -> datetime:
    created_at = int(getattr(event, "created_at", 0) or 0)
    return datetime.fromtimestamp(created_at, tz=timezone.utc) if created_at > 0 else datetime.now(timezone.utc)


def _egress_status_name(value: int) -> str:
    try:
        return livekit_api.EgressStatus.Name(value)
    except ValueError:
        return "UNKNOWN"


async def _finalize_media(
    recording: LiveRecording,
    live_session: LiveSession,
    info,
    db_session: AsyncSession,
) -> Media:
    file_results = list(getattr(info, "file_results", []) or [])
    if not file_results:
        raise RuntimeError("Completed Egress has no file result")
    file_result = file_results[0]
    filename = str(getattr(file_result, "filename", "") or "").lstrip("/")
    if filename != recording.storage_key or not filename.endswith(".mp4"):
        raise RuntimeError("Egress output does not match the server-generated storage key")
    s3 = get_storage_client()
    if not is_s3_enabled() or s3 is None:
        raise RuntimeError("S3-compatible storage is unavailable")
    metadata = await asyncio.to_thread(
        s3.head_object, Bucket=get_s3_bucket_name(), Key=recording.storage_key
    )
    file_size = int(metadata.get("ContentLength") or getattr(file_result, "size", 0) or 0)
    now = datetime.now(timezone.utc)
    relative_key = recording.storage_key.removeprefix("content/")
    media = Media(
        name=f"{live_session.title} — запись",
        description="Запись онлайн-урока",
        media_type=MediaTypeEnum.UPLOAD,
        public=False,
        org_id=live_session.org_id,
        media_uuid=f"media_{uuid4()}",
        file_id=PurePosixPath(recording.storage_key).name,
        storage_key=relative_key,
        file_format="mp4",
        file_size=file_size,
        file_mime="video/mp4",
        creation_date=str(now),
        update_date=str(now),
    )
    db_session.add(media)
    await db_session.flush()
    db_session.add(ResourceAuthor(
        resource_uuid=media.media_uuid,
        user_id=recording.created_by_user_id,
        authorship=ResourceAuthorshipEnum.CREATOR,
        authorship_status=ResourceAuthorshipStatusEnum.ACTIVE,
        creation_date=str(now),
        update_date=str(now),
    ))
    return media


async def process_recording_event(event, db_session: AsyncSession) -> str:
    event_type = str(getattr(event, "event", ""))
    event_id = str(getattr(event, "id", ""))
    info = getattr(event, "egress_info", None)
    egress_id = str(getattr(info, "egress_id", "") or "")
    if event_type not in EGRESS_EVENTS or not event_id or not egress_id:
        return "ignored"
    recording = (await db_session.execute(
        select(LiveRecording).where(LiveRecording.egress_id == egress_id)
    )).scalars().first()
    if recording is None:
        logger.info("Live recording webhook ignored event_id=%s result=unknown_egress", event_id)
        return "ignored"
    if (await db_session.execute(
        select(LiveRecordingEvent.id).where(LiveRecordingEvent.livekit_event_id == event_id)
    )).scalar_one_or_none() is not None:
        return "duplicate"

    occurred_at = _event_time(event)
    external_at = _as_utc_from_ns(getattr(info, "updated_at", 0)) or occurred_at
    receipt = LiveRecordingEvent(
        livekit_event_id=event_id,
        live_recording_id=recording.id,
        event_type=event_type,
        egress_status=_egress_status_name(getattr(info, "status", -1)),
        occurred_at=occurred_at,
        created_at=datetime.now(timezone.utc),
    )
    db_session.add(receipt)
    try:
        await db_session.flush()
    except IntegrityError:
        await db_session.rollback()
        return "duplicate"

    previous_external_at = _as_utc(recording.external_updated_at)
    stale = previous_external_at is not None and external_at < previous_external_at
    if recording.status in TERMINAL_STATUSES or stale:
        await db_session.commit()
        return "stale"

    media = None
    try:
        if event_type == "egress_ended":
            recording.ended_at = _as_utc_from_ns(getattr(info, "ended_at", 0)) or occurred_at
            if info.status == livekit_api.EGRESS_COMPLETE:
                media = await _finalize_media(recording, (await db_session.get(LiveSession, recording.live_session_id)), info, db_session)
                recording.media_id = media.id
                duration_ns = int(getattr(info.file_results[0], "duration", 0) or 0)
                recording.duration_seconds = max(0, round(duration_ns / 1_000_000_000)) or None
                recording.status = LiveRecordingStatus.READY
                recording.failure_reason = None
            else:
                recording.status = LiveRecordingStatus.FAILED
                recording.failure_reason = _safe_failure(getattr(info, "error", "Recording failed"))
        elif event_type == "egress_started" or info.status == livekit_api.EGRESS_ACTIVE:
            recording.status = LiveRecordingStatus.RECORDING
            recording.started_at = recording.started_at or _as_utc_from_ns(getattr(info, "started_at", 0)) or occurred_at
        elif info.status == livekit_api.EGRESS_ENDING:
            recording.status = LiveRecordingStatus.PROCESSING
        elif info.status in (livekit_api.EGRESS_FAILED, livekit_api.EGRESS_ABORTED, livekit_api.EGRESS_LIMIT_REACHED):
            recording.status = LiveRecordingStatus.FAILED
            recording.failure_reason = _safe_failure(getattr(info, "error", "Recording failed"))
    except Exception as exc:
        recording.status = LiveRecordingStatus.FAILED
        recording.failure_reason = _safe_failure(exc)
        logger.warning(
            "Live recording finalization failed recording_id=%s category=%s",
            recording.id, type(exc).__name__,
        )

    recording.external_updated_at = external_at
    recording.updated_at = datetime.now(timezone.utc)
    db_session.add(recording)
    await db_session.commit()
    logger.info(
        "Live recording webhook processed recording_id=%s egress_id=%s status=%s media_id=%s",
        recording.id, recording.egress_id, recording.status, recording.media_id,
    )
    return "processed"
