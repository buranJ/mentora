"""Add LiveKit Egress recording lifecycle and webhook receipts.

Revision ID: r5c1e2g3r4e5
Revises: p5a1s2c3h4d5
Create Date: 2026-09-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "r5c1e2g3r4e5"
down_revision: Union[str, None] = "p5a1s2c3h4d5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # The legacy startup still calls SQLModel.metadata.create_all(). During a
    # rolling/local reload it may create these brand-new, schema-compatible
    # tables immediately before Alembic reaches this revision.
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if {"live_recording", "live_recording_event"}.issubset(tables):
        return
    op.create_table(
        "live_recording",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("recording_uuid", sa.String(length=64), nullable=False),
        sa.Column("live_session_id", sa.Integer(), nullable=False),
        sa.Column("egress_id", sa.String(length=128), nullable=True),
        sa.Column("media_id", sa.Integer(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("storage_key", sa.String(length=512), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column("external_updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["user.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["live_session_id"], ["live_session.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["media_id"], ["media.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("egress_id"),
        sa.UniqueConstraint("recording_uuid"),
    )
    op.create_index("ix_live_recording_recording_uuid", "live_recording", ["recording_uuid"])
    op.create_index("ix_live_recording_live_session_id", "live_recording", ["live_session_id"])
    op.create_index("ix_live_recording_egress_id", "live_recording", ["egress_id"])
    op.create_index("ix_live_recording_media_id", "live_recording", ["media_id"])
    op.create_index("ix_live_recording_created_by_user_id", "live_recording", ["created_by_user_id"])
    op.create_index("ix_live_recording_status", "live_recording", ["status"])
    op.create_index("ix_live_recording_session_created", "live_recording", ["live_session_id", "created_at"])
    op.create_index(
        "uq_live_recording_one_active_per_session",
        "live_recording",
        ["live_session_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('starting', 'recording')"),
    )

    op.create_table(
        "live_recording_event",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("livekit_event_id", sa.String(length=128), nullable=False),
        sa.Column("live_recording_id", sa.Integer(), nullable=False),
        sa.Column("event_type", sa.String(length=48), nullable=False),
        sa.Column("egress_status", sa.String(length=48), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["live_recording_id"], ["live_recording.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("livekit_event_id"),
    )
    op.create_index("ix_live_recording_event_livekit_event_id", "live_recording_event", ["livekit_event_id"])
    op.create_index("ix_live_recording_event_live_recording_id", "live_recording_event", ["live_recording_id"])
    op.create_index("ix_live_recording_event_event_type", "live_recording_event", ["event_type"])


def downgrade() -> None:
    op.drop_table("live_recording_event")
    op.drop_index("uq_live_recording_one_active_per_session", table_name="live_recording")
    op.drop_index("ix_live_recording_session_created", table_name="live_recording")
    op.drop_table("live_recording")
