"""Ported from upstream 839f3b45d: pre-hijack guard for self-hosted accounts.

In self-hosted mode an email signup is marked verified without proving the
inbox. An attacker could register victim@example.com with a password; when the
real owner later signed in with Google, the attacker's password still worked.
Now the signup is "unproven" until the owner proves the inbox, and that proof
drops any password set before it and revokes its sessions.
"""

from datetime import datetime
from unittest.mock import patch

import pytest

from src.db.users import User
from src.services.auth.utils import claim_account_on_inbox_proof
from src.services.users.users import clear_inbox_unproven, inbox_unproven


async def _user(db, *, id, email, password, verified_at, signup="email"):
    u = User(
        id=id, username=f"u{id}", first_name="A", last_name="B", email=email,
        password=password, user_uuid=f"user_{id}", email_verified=True,
        email_verified_at=verified_at, signup_method=signup,
        creation_date=str(datetime.now()), update_date=str(datetime.now()),
    )
    db.add(u)
    await db.commit()
    await db.refresh(u)
    return u


@pytest.mark.asyncio
async def test_unproven_signup_loses_preset_password_on_inbox_proof(db):
    user = await _user(db, id=501, email="victim@example.com", password="attacker-hash", verified_at="")
    assert inbox_unproven(user)

    with patch("src.security.auth.revoke_user_sessions_before") as revoke:
        await claim_account_on_inbox_proof(user, db)

    assert user.password == ""
    assert user.password_changed_at is not None
    assert not inbox_unproven(user)
    revoke.assert_called_once_with(user.id)


@pytest.mark.asyncio
async def test_proven_account_keeps_its_password(db):
    user = await _user(
        db, id=502, email="owner@example.com", password="owner-hash",
        verified_at="2026-01-01T00:00:00+00:00",
    )
    with patch("src.security.auth.revoke_user_sessions_before") as revoke:
        await claim_account_on_inbox_proof(user, db)

    assert user.password == "owner-hash"
    revoke.assert_not_called()


@pytest.mark.asyncio
async def test_password_reset_marks_inbox_proven(db):
    user = await _user(db, id=503, email="r@example.com", password="x", verified_at="")
    clear_inbox_unproven(user)
    assert not inbox_unproven(user)


def test_legacy_rows_are_not_unproven():
    # Rows created before the change hold NULL or a timestamp.
    assert not inbox_unproven(User(email_verified_at=None))
    assert not inbox_unproven(User(email_verified_at="2025-05-05T00:00:00+00:00"))
