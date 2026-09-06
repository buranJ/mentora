"""Add timezone-safe LiveSession agenda and verified attendance.

Revision ID: p5a1s2c3h4d5
Revises: p2l1v3k1t001
Create Date: 2026-09-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "p5a1s2c3h4d5"
down_revision: Union[str, None] = "p2l1v3k1t001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _reconcile_live_session_table() -> None:
    """Repair the original migration/SQLModel table-name mismatch without data loss."""
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "livesession" not in tables:
        return

    if "live_session" not in tables:
        op.rename_table("livesession", "live_session")
        return

    op.execute(sa.text("""
        INSERT INTO live_session (
            session_uuid, course_id, org_id, instructor_id,
            livekit_room_name, title, description, scheduled_start_at,
            scheduled_end_at, status, started_at, ended_at, created_at, updated_at
        )
        SELECT
            session_uuid, course_id, org_id, instructor_id,
            livekit_room_name, title, description, scheduled_start_at,
            scheduled_end_at, status, started_at, ended_at, created_at, updated_at
        FROM livesession
        ON CONFLICT (session_uuid) DO NOTHING
    """))
    op.drop_table("livesession")


def upgrade() -> None:
    _reconcile_live_session_table()

    op.add_column("live_session", sa.Column("scheduled_timezone", sa.String(length=64), nullable=True))
    op.create_index(
        "ix_live_session_org_scheduled_start",
        "live_session",
        ["org_id", "scheduled_start_at"],
    )

    # The legacy application startup still calls SQLModel.create_all(). If a
    # new application process starts immediately before Alembic, it can create
    # these two brand-new tables first. They are schema-compatible with the model
    # below; keep them and let Alembic assume ownership instead of failing or
    # deleting any events received during a rolling deployment.
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if {"live_attendance_event", "live_attendance"}.issubset(tables):
        return

    op.create_table(
        "live_attendance_event",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("livekit_event_id", sa.String(length=128), nullable=False),
        sa.Column("live_session_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("event_type", sa.String(length=48), nullable=False),
        sa.Column("participant_identity", sa.String(length=255), nullable=True),
        sa.Column("participant_sid", sa.String(length=255), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["live_session_id"], ["live_session.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("livekit_event_id"),
    )
    op.create_index("ix_live_attendance_event_livekit_event_id", "live_attendance_event", ["livekit_event_id"])
    op.create_index("ix_live_attendance_event_live_session_id", "live_attendance_event", ["live_session_id"])
    op.create_index("ix_live_attendance_event_user_id", "live_attendance_event", ["user_id"])
    op.create_index("ix_live_attendance_event_event_type", "live_attendance_event", ["event_type"])
    op.create_index(
        "ix_live_attendance_event_session_user_time",
        "live_attendance_event",
        ["live_session_id", "user_id", "occurred_at"],
    )

    op.create_table(
        "live_attendance",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("live_session_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("first_joined_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_left_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("total_duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("join_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_event_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_present", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["live_session_id"], ["live_session.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("live_session_id", "user_id", name="uq_live_attendance_session_user"),
    )
    op.create_index("ix_live_attendance_live_session_id", "live_attendance", ["live_session_id"])
    op.create_index("ix_live_attendance_user_id", "live_attendance", ["user_id"])
    op.create_index(
        "ix_live_attendance_session_present",
        "live_attendance",
        ["live_session_id", "is_present"],
    )


def downgrade() -> None:
    op.drop_table("live_attendance")
    op.drop_table("live_attendance_event")
    op.drop_index("ix_live_session_org_scheduled_start", table_name="live_session")
    op.drop_column("live_session", "scheduled_timezone")
