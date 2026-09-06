"""Persistence and response schemas for Mentora live classrooms."""

from datetime import datetime, timezone
from enum import Enum
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import field_validator, model_validator
from sqlalchemy import Column, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class LiveSessionStatus(str, Enum):
    SCHEDULED = "scheduled"
    LIVE = "live"
    ENDED = "ended"


class LiveSessionBase(SQLModel):
    title: str = Field(min_length=1, max_length=180)
    description: Optional[str] = Field(default=None, max_length=2_000)
    scheduled_start_at: Optional[datetime] = None
    scheduled_end_at: Optional[datetime] = None
    scheduled_timezone: Optional[str] = Field(default=None, max_length=64)

    @field_validator("scheduled_start_at", "scheduled_end_at")
    @classmethod
    def validate_scheduled_instant(cls, value: Optional[datetime]) -> Optional[datetime]:
        if value is not None and value.tzinfo is None:
            raise ValueError("Scheduled times must include a timezone offset")
        return value

    @field_validator("scheduled_timezone")
    @classmethod
    def validate_scheduled_timezone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise ValueError("scheduled_timezone must be an IANA timezone") from exc
        return value

    @model_validator(mode="after")
    def validate_schedule(self):
        if self.scheduled_end_at is not None and self.scheduled_start_at is None:
            raise ValueError("scheduled_start_at is required when scheduled_end_at is set")
        if (
            self.scheduled_start_at is not None
            and self.scheduled_end_at is not None
            and self.scheduled_end_at <= self.scheduled_start_at
        ):
            raise ValueError("scheduled_end_at must be after scheduled_start_at")
        if self.scheduled_timezone is not None and self.scheduled_start_at is None:
            raise ValueError("scheduled_start_at is required when scheduled_timezone is set")
        return self


class LiveSession(LiveSessionBase, table=True):
    """A course-scoped classroom. LiveKit remains an external media provider."""

    __table_args__ = (
        Index("ix_live_session_course_status", "course_id", "status"),
        Index("ix_live_session_org_status", "org_id", "status"),
        Index("ix_live_session_org_scheduled_start", "org_id", "scheduled_start_at"),
    )
    __tablename__ = "live_session"

    id: Optional[int] = Field(default=None, primary_key=True)
    scheduled_start_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    scheduled_end_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    session_uuid: str = Field(sa_column=Column(String, nullable=False, unique=True, index=True))
    course_id: int = Field(
        sa_column=Column(Integer, ForeignKey("course.id", ondelete="CASCADE"), nullable=False, index=True)
    )
    org_id: int = Field(
        sa_column=Column(Integer, ForeignKey("organization.id", ondelete="CASCADE"), nullable=False, index=True)
    )
    instructor_id: int = Field(
        sa_column=Column(Integer, ForeignKey("user.id", ondelete="RESTRICT"), nullable=False, index=True)
    )
    # Opaque by design: never derive a room name from a course title or PII.
    livekit_room_name: str = Field(sa_column=Column(String, nullable=False, unique=True, index=True))
    status: LiveSessionStatus = Field(
        default=LiveSessionStatus.SCHEDULED,
        sa_column=Column(String(16), nullable=False, index=True),
    )
    started_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    ended_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    created_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False))
    updated_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False))


class LiveSessionCreate(LiveSessionBase):
    pass


class LiveSessionRead(LiveSessionBase):
    id: int
    session_uuid: str
    course_uuid: str
    course_name: str
    instructor_id: int
    instructor_name: str
    status: LiveSessionStatus
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class LiveSessionJoinResponse(SQLModel):
    server_url: str
    token: str
    session: LiveSessionRead
    is_instructor: bool


class LiveAttendanceEventType(str, Enum):
    PARTICIPANT_JOINED = "participant_joined"
    PARTICIPANT_LEFT = "participant_left"
    PARTICIPANT_CONNECTION_ABORTED = "participant_connection_aborted"
    ROOM_FINISHED = "room_finished"


class LiveAttendanceEvent(SQLModel, table=True):
    """Minimal immutable receipt of a verified LiveKit attendance event."""

    __tablename__ = "live_attendance_event"
    __table_args__ = (
        Index("ix_live_attendance_event_session_user_time", "live_session_id", "user_id", "occurred_at"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    livekit_event_id: str = Field(sa_column=Column(String(128), nullable=False, unique=True, index=True))
    live_session_id: int = Field(
        sa_column=Column(Integer, ForeignKey("live_session.id", ondelete="CASCADE"), nullable=False, index=True)
    )
    user_id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, ForeignKey("user.id", ondelete="SET NULL"), nullable=True, index=True),
    )
    event_type: LiveAttendanceEventType = Field(sa_column=Column(String(48), nullable=False, index=True))
    participant_identity: Optional[str] = Field(default=None, max_length=255)
    participant_sid: Optional[str] = Field(default=None, max_length=255)
    occurred_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    processed_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    created_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False))


class LiveAttendance(SQLModel, table=True):
    """Rebuildable per-user attendance projection for one LiveSession."""

    __tablename__ = "live_attendance"
    __table_args__ = (
        UniqueConstraint("live_session_id", "user_id", name="uq_live_attendance_session_user"),
        Index("ix_live_attendance_session_present", "live_session_id", "is_present"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    live_session_id: int = Field(
        sa_column=Column(Integer, ForeignKey("live_session.id", ondelete="CASCADE"), nullable=False, index=True)
    )
    user_id: int = Field(
        sa_column=Column(Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)
    )
    first_joined_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    last_left_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    total_duration_seconds: int = Field(default=0, ge=0)
    join_count: int = Field(default=0, ge=0)
    last_event_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    is_present: bool = False
    updated_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False))


class AttendanceUserRead(SQLModel):
    id: int
    user_uuid: str
    username: str
    first_name: str
    last_name: str
    avatar_image: Optional[str] = ""


class LiveAttendanceRead(SQLModel):
    user: AttendanceUserRead
    joined: bool
    first_joined_at: Optional[datetime] = None
    last_left_at: Optional[datetime] = None
    total_duration_seconds: int = 0
    join_count: int = 0
    is_present: bool = False


class LiveAttendanceSelfRead(SQLModel):
    session_uuid: str
    joined: bool
    first_joined_at: Optional[datetime] = None
    last_left_at: Optional[datetime] = None
    total_duration_seconds: int = 0
    join_count: int = 0
    is_present: bool = False


class LiveKitWebhookResponse(SQLModel):
    status: str
