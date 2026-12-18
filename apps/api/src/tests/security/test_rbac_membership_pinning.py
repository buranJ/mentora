"""Ported from upstream a6590c7cf: a global (org_id NULL) role only applies
through the user's membership in the target org.

Seeded roles such as Admin are global. Before the fix, a user who was Admin in
one org and a plain learner in another got the Admin role applied to the
second org's resources, because the role query never filtered the membership
row by org.
"""

from datetime import datetime

import pytest

from src.db.roles import Role, RoleTypeEnum
from src.db.user_organizations import UserOrganization
from src.security.rbac.rbac import _load_applicable_roles


async def _global_role(db, *, id, name, uuid):
    role = Role(
        id=id, name=name, org_id=None, role_type=RoleTypeEnum.TYPE_GLOBAL,
        role_uuid=uuid, rights={},
        creation_date=str(datetime.now()), update_date=str(datetime.now()),
    )
    db.add(role)
    await db.commit()
    return role


@pytest.mark.asyncio
async def test_admin_elsewhere_is_only_a_learner_here(db, org, other_org, regular_user):
    admin = await _global_role(db, id=101, name="Global Admin", uuid="role_g_admin")
    learner = await _global_role(db, id=104, name="Global User", uuid="role_g_user")

    # regular_user is Admin in other_org and a learner in org.
    for org_id, role in ((other_org.id, admin), (org.id, learner)):
        existing = (await db.execute(
            UserOrganization.__table__.select().where(
                (UserOrganization.user_id == regular_user.id) & (UserOrganization.org_id == org_id)
            )
        )).first()
        if existing is None:
            db.add(UserOrganization(
                user_id=regular_user.id, org_id=org_id, role_id=role.id,
                creation_date="2024-01-01", update_date="2024-01-01",
            ))
        else:
            await db.execute(
                UserOrganization.__table__.update()
                .where((UserOrganization.user_id == regular_user.id) & (UserOrganization.org_id == org_id))
                .values(role_id=role.id)
            )
    await db.commit()

    roles_here = await _load_applicable_roles(db, regular_user.id, org.id)
    role_ids = {r.id for r in roles_here}

    assert learner.id in role_ids
    assert admin.id not in role_ids
