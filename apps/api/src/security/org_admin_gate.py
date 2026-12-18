"""Admin-only gates for organization management.

Ported from upstream LearnHouse a6590c7cf. The generic ``rbac_check`` on the
organization accepts both the Admin and the Maintainer seeded roles, so a
Maintainer could promote anyone (themselves included) to Admin, remove
Admins, or delete and wipe the whole organization. These operations now
require the Admin role itself (or a platform superadmin).

API tokens are not gated here: their access is decided by the token's own
rights in ``rbac_check``.
"""

from typing import Iterable

from fastapi import HTTPException
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.user_organizations import UserOrganization
from src.db.users import AnonymousUser, APITokenUser, PublicUser
from src.security.auth import resolve_acting_user_id
from src.security.org_auth import get_user_org
from src.security.rbac.constants import ADMIN_OR_MAINTAINER_ROLE_IDS, ADMIN_ROLE_ID
from src.security.superadmin import is_user_superadmin


async def is_org_admin_role(user_id: int, org_id: int, db_session: AsyncSession) -> bool:
    """True if the user holds the Admin role in the org, or is a platform superadmin.

    Unlike ``is_org_admin`` this excludes Maintainers.
    """
    if await is_user_superadmin(user_id, db_session):
        return True
    membership = await get_user_org(user_id, org_id, db_session)
    return membership is not None and membership.role_id == ADMIN_ROLE_ID


async def require_org_admin_role(
    current_user: PublicUser | AnonymousUser | APITokenUser,
    org_id: int,
    db_session: AsyncSession,
    detail: str = "Only organization administrators can do this",
) -> None:
    if isinstance(current_user, APITokenUser):
        return
    if isinstance(current_user, AnonymousUser):
        raise HTTPException(status_code=401, detail="Authentication required")
    acting_user_id = resolve_acting_user_id(current_user)
    if not await is_org_admin_role(acting_user_id, org_id, db_session):
        raise HTTPException(status_code=403, detail=detail)


async def require_admin_to_touch_staff(
    current_user: PublicUser | AnonymousUser | APITokenUser,
    org_id: int,
    target_user_ids: Iterable[int],
    db_session: AsyncSession,
) -> None:
    """Only Admins may remove an Admin or a Maintainer."""
    ids = list(target_user_ids)
    if not ids:
        return
    staff = (await db_session.execute(
        select(UserOrganization.user_id).where(
            UserOrganization.org_id == org_id,
            UserOrganization.user_id.in_(ids),  # type: ignore[attr-defined]
            UserOrganization.role_id.in_(list(ADMIN_OR_MAINTAINER_ROLE_IDS)),  # type: ignore[attr-defined]
        )
    )).first()
    if staff is not None:
        await require_org_admin_role(
            current_user, org_id, db_session,
            detail="Only organization administrators can remove an administrator or maintainer",
        )
