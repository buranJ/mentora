"""Ported from upstream 3482e9f56: Admin API functions check the token's own
rights; passing the org boundary is not enough."""

import pytest
from fastapi import HTTPException

from src.db.users import APITokenUser, SuperadminAPITokenUser
from src.services.admin.admin import _require_token_right
from src.services.api_tokens.api_tokens import validate_rights_structure


def _token(rights):
    return APITokenUser(id=1, org_id=1, rights=rights, created_by_user_id=1)


@pytest.mark.parametrize("rights", [None, {}, {"courses": {"action_read": True}}, {"users": {"action_update": 1}}])
def test_missing_or_non_true_rights_are_refused(rights):
    with pytest.raises(HTTPException) as exc:
        _require_token_right(_token(rights), "users", "update")
    assert exc.value.status_code == 403


def test_granted_right_passes():
    _require_token_right(_token({"users": {"action_update": True}}), "users", "update")


def test_unknown_action_is_a_programming_error():
    with pytest.raises(ValueError):
        _require_token_right(_token({}), "users", "approve")


def test_superadmin_tokens_are_not_rights_scoped():
    token = SuperadminAPITokenUser(id=1, created_by_user_id=1)
    _require_token_right(token, "users", "delete")


REQUIRED = {k: {} for k in ("courses", "activities", "coursechapters", "folders", "media",
                            "certifications", "usergroups", "payments", "search")}


@pytest.mark.asyncio
async def test_token_only_buckets_are_capped_by_the_creators_role():
    creator = {"courses": {"action_read": True, "action_create": False}, "organizations": {}}
    rights = {**REQUIRED, "certifications": {"action_create": True}}
    with pytest.raises(HTTPException) as exc:
        await validate_rights_structure(rights, creator)
    assert exc.value.status_code == 403
