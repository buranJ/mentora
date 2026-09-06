"""Verified LiveKit webhook ingestion and attendance read models."""

from datetime import datetime, timezone
import logging

from fastapi import HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.courses.courses import Course
from src.db.live_learning import (
    AttendanceUserRead,
    LiveAttendance,
    LiveAttendanceEvent,
    LiveAttendanceEventType,
    LiveAttendanceRead,
    LiveAttendanceSelfRead,
    LiveSession,
)
from src.db.user_organizations import UserOrganization
from src.db.usergroup_resources import UserGroupResource
from src.db.usergroup_user import UserGroupUser
from src.db.users import PublicUser, User
from src.security.rbac import AccessAction, check_resource_access
from src.security.rbac.constants import ADMIN_OR_MAINTAINER_ROLE_IDS, INSTRUCTOR_ROLE_ID


logger = logging.getLogger(__name__)
SUPPORTED_EVENTS = {item.value for item in LiveAttendanceEventType}
NON_STUDENT_ROLE_IDS = (*ADMIN_OR_MAINTAINER_ROLE_IDS, INSTRUCTOR_ROLE_ID)
EVENT_ORDER = {
    LiveAttendanceEventType.PARTICIPANT_JOINED: 0,
    LiveAttendanceEventType.PARTICIPANT_LEFT: 1,
    LiveAttendanceEventType.PARTICIPANT_CONNECTION_ABORTED: 2,
    LiveAttendanceEventType.ROOM_FINISHED: 3,
}


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _event_time(event) -> datetime:
    created_at = int(getattr(event, "created_at", 0) or 0)
    if created_at <= 0:
        return datetime.now(timezone.utc)
    return datetime.fromtimestamp(created_at, tz=timezone.utc)


async def _resolve_user(identity: str | None, db_session: AsyncSession) -> User | None:
    if not identity or not identity.startswith("user_"):
        return None
    user_uuid = identity.removeprefix("user_")
    if not user_uuid:
        return None
    return (await db_session.execute(select(User).where(User.user_uuid == user_uuid))).scalars().first()


async def _rebuild_summary(live_session_id: int, user_id: int, db_session: AsyncSession) -> None:
    events = (await db_session.execute(
        select(LiveAttendanceEvent).where(
            LiveAttendanceEvent.live_session_id == live_session_id,
            or_(
                LiveAttendanceEvent.user_id == user_id,
                LiveAttendanceEvent.event_type == LiveAttendanceEventType.ROOM_FINISHED,
            ),
        )
    )).scalars().all()
    events = sorted(
        events,
        key=lambda item: (
            _as_utc(item.occurred_at),
            EVENT_ORDER[LiveAttendanceEventType(item.event_type)],
            item.livekit_event_id,
        ),
    )

    first_joined_at = None
    last_left_at = None
    open_joined_at = None
    total_duration_seconds = 0
    join_count = 0
    last_event_at = None

    room_finished_times = [
        _as_utc(item.occurred_at)
        for item in events
        if item.event_type == LiveAttendanceEventType.ROOM_FINISHED
    ]
    final_room_finished_at = max(room_finished_times, default=None)

    for item in events:
        occurred_at = _as_utc(item.occurred_at)
        if final_room_finished_at is not None and occurred_at > final_room_finished_at:
            continue
        event_type = LiveAttendanceEventType(item.event_type)
        last_event_at = occurred_at
        if event_type == LiveAttendanceEventType.PARTICIPANT_JOINED:
            if open_joined_at is None:
                open_joined_at = occurred_at
                first_joined_at = first_joined_at or occurred_at
                join_count += 1
        elif event_type in (
            LiveAttendanceEventType.PARTICIPANT_LEFT,
            LiveAttendanceEventType.ROOM_FINISHED,
        ):
            if open_joined_at is not None and occurred_at >= open_joined_at:
                total_duration_seconds += int((occurred_at - open_joined_at).total_seconds())
                last_left_at = occurred_at
                open_joined_at = None

    summary = (await db_session.execute(
        select(LiveAttendance).where(
            LiveAttendance.live_session_id == live_session_id,
            LiveAttendance.user_id == user_id,
        )
    )).scalars().first()
    if join_count == 0:
        if summary is not None:
            await db_session.delete(summary)
        return

    if summary is None:
        summary = LiveAttendance(live_session_id=live_session_id, user_id=user_id)
    summary.first_joined_at = first_joined_at
    summary.last_left_at = last_left_at
    summary.total_duration_seconds = total_duration_seconds
    summary.join_count = join_count
    summary.last_event_at = last_event_at
    summary.is_present = open_joined_at is not None
    summary.updated_at = datetime.now(timezone.utc)
    db_session.add(summary)


async def process_livekit_event(event, db_session: AsyncSession) -> str:
    event_type = str(getattr(event, "event", ""))
    event_id = str(getattr(event, "id", ""))
    room_name = str(getattr(getattr(event, "room", None), "name", ""))
    if event_type not in SUPPORTED_EVENTS:
        logger.info("LiveKit webhook ignored event_id=%s event_type=%s result=unsupported", event_id, event_type)
        return "ignored"
    if not event_id or not room_name:
        logger.warning("LiveKit webhook ignored event_id=%s event_type=%s result=missing_identity", event_id, event_type)
        return "ignored"

    live_session = (await db_session.execute(
        select(LiveSession).where(LiveSession.livekit_room_name == room_name)
    )).scalars().first()
    if live_session is None:
        logger.info("LiveKit webhook ignored event_id=%s event_type=%s result=unknown_room", event_id, event_type)
        return "ignored"

    duplicate = (await db_session.execute(
        select(LiveAttendanceEvent.id).where(LiveAttendanceEvent.livekit_event_id == event_id)
    )).scalar_one_or_none()
    if duplicate is not None:
        logger.info("LiveKit webhook accepted event_id=%s event_type=%s result=duplicate", event_id, event_type)
        return "duplicate"

    participant = getattr(event, "participant", None)
    participant_identity = str(getattr(participant, "identity", "")) or None
    participant_sid = str(getattr(participant, "sid", "")) or None
    user = await _resolve_user(participant_identity, db_session)
    now = datetime.now(timezone.utc)
    receipt = LiveAttendanceEvent(
        livekit_event_id=event_id,
        live_session_id=live_session.id,
        user_id=user.id if user else None,
        event_type=LiveAttendanceEventType(event_type),
        participant_identity=participant_identity,
        participant_sid=participant_sid,
        occurred_at=_event_time(event),
        processed_at=now,
        created_at=now,
    )
    db_session.add(receipt)
    try:
        await db_session.flush()
    except IntegrityError:
        await db_session.rollback()
        logger.info("LiveKit webhook accepted event_id=%s event_type=%s result=duplicate", event_id, event_type)
        return "duplicate"

    if event_type == LiveAttendanceEventType.ROOM_FINISHED:
        user_ids = (await db_session.execute(
            select(LiveAttendanceEvent.user_id).where(
                LiveAttendanceEvent.live_session_id == live_session.id,
                LiveAttendanceEvent.user_id.is_not(None),
            ).distinct()
        )).scalars().all()
        for user_id in user_ids:
            await _rebuild_summary(live_session.id, user_id, db_session)
    elif user is not None:
        await _rebuild_summary(live_session.id, user.id, db_session)

    await db_session.commit()
    logger.info(
        "LiveKit webhook accepted event_id=%s event_type=%s live_session_id=%s user_id=%s result=processed",
        event_id,
        event_type,
        live_session.id,
        user.id if user else None,
    )
    return "processed"


def _read_attendance(user: User, summary: LiveAttendance | None) -> LiveAttendanceRead:
    return LiveAttendanceRead(
        user=AttendanceUserRead.model_validate(user),
        joined=summary is not None and summary.join_count > 0,
        first_joined_at=summary.first_joined_at if summary else None,
        last_left_at=summary.last_left_at if summary else None,
        total_duration_seconds=summary.total_duration_seconds if summary else 0,
        join_count=summary.join_count if summary else 0,
        is_present=summary.is_present if summary else False,
    )


async def get_attendance_roster(
    request: Request,
    session_uuid: str,
    current_user: PublicUser,
    db_session: AsyncSession,
) -> list[LiveAttendanceRead]:
    row = (await db_session.execute(
        select(LiveSession, Course)
        .join(Course, Course.id == LiveSession.course_id)
        .where(LiveSession.session_uuid == session_uuid)
    )).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Live session not found")
    live_session, course = row
    await check_resource_access(request, db_session, current_user, course.course_uuid, AccessAction.UPDATE)

    group_ids = (await db_session.execute(
        select(UserGroupResource.usergroup_id).where(UserGroupResource.resource_uuid == course.course_uuid)
    )).scalars().all()
    eligible_user_ids = (
        select(UserOrganization.user_id)
        .where(
            UserOrganization.org_id == course.org_id,
            UserOrganization.role_id.not_in(NON_STUDENT_ROLE_IDS),
        )
    )
    if group_ids:
        eligible_user_ids = eligible_user_ids.join(
            UserGroupUser, UserGroupUser.user_id == UserOrganization.user_id
        ).where(
            UserGroupUser.usergroup_id.in_(group_ids)
        )
    users = (await db_session.execute(
        select(User)
        .where(User.id.in_(eligible_user_ids.distinct()))
        .order_by(User.first_name, User.username)
    )).scalars().all()
    summaries = (await db_session.execute(
        select(LiveAttendance).where(LiveAttendance.live_session_id == live_session.id)
    )).scalars().all()
    by_user = {item.user_id: item for item in summaries}
    return [_read_attendance(user, by_user.get(user.id)) for user in users]


async def get_own_attendance(
    request: Request,
    session_uuid: str,
    current_user: PublicUser,
    db_session: AsyncSession,
) -> LiveAttendanceSelfRead:
    row = (await db_session.execute(
        select(LiveSession, Course)
        .join(Course, Course.id == LiveSession.course_id)
        .where(LiveSession.session_uuid == session_uuid)
    )).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Live session not found")
    live_session, course = row
    await check_resource_access(request, db_session, current_user, course.course_uuid, AccessAction.READ)
    summary = (await db_session.execute(
        select(LiveAttendance).where(
            LiveAttendance.live_session_id == live_session.id,
            LiveAttendance.user_id == current_user.id,
        )
    )).scalars().first()
    return LiveAttendanceSelfRead(
        session_uuid=session_uuid,
        joined=summary is not None and summary.join_count > 0,
        first_joined_at=summary.first_joined_at if summary else None,
        last_left_at=summary.last_left_at if summary else None,
        total_duration_seconds=summary.total_duration_seconds if summary else 0,
        join_count=summary.join_count if summary else 0,
        is_present=summary.is_present if summary else False,
    )
