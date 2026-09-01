"""Focused checks for the development-only Mentora seed."""

import importlib.util
from pathlib import Path

import pytest
from sqlmodel import select

from src.db.organization_config import OrganizationConfig
from src.db.roles import Role, RoleTypeEnum
from src.db.user_organizations import UserOrganization
from src.db.users import User
from src.security.security import security_hash_password, security_verify_password


_seed_path = Path(__file__).resolve().parents[3] / "scripts" / "seed_mentora_dev.py"
_spec = importlib.util.spec_from_file_location("mentora_dev_seed", _seed_path)
assert _spec and _spec.loader
seed = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed)


def test_russian_demo_catalog_has_three_courses_nine_modules_and_eighteen_lessons():
    assert [course[1] for course in seed.COURSES] == [
        "Python Backend-разработчик",
        "Frontend-разработчик на React",
        "Искусственный интеллект для бизнеса",
    ]
    modules = [module for course in seed.COURSES for module in course[4]]
    lessons = [lesson for _, module_lessons in modules for lesson in module_lessons]
    assert len(modules) == 9
    assert len(lessons) == 18
    assert "FastAPI: первый API" in lessons


@pytest.mark.asyncio
async def test_russian_org_default_is_idempotent_and_preserves_existing_config(db, org):
    config = OrganizationConfig(
        org_id=org.id,
        config={"config_version": "2.0", "customization": {"general": {"color": "#123456"}}},
    )
    db.add(config)
    await db.commit()

    await seed.ensure_russian_org_defaults(db, org.id)
    await seed.ensure_russian_org_defaults(db, org.id)
    await db.commit()

    stored = (await db.exec(select(OrganizationConfig).where(OrganizationConfig.org_id == org.id))).one()
    assert stored.config["customization"]["general"] == {
        "color": "#123456",
        "default_language": "ru",
    }


@pytest.mark.asyncio
async def test_demo_password_reset_repairs_existing_user_role_without_duplicates(
    db, org, admin_role, user_role
):
    existing = User(
        username="admin",
        first_name="Old",
        last_name="Admin",
        email=seed.ADMIN[0],
        password=security_hash_password("unknown-old-password"),
        user_uuid="user_existing_demo_admin",
        email_verified=True,
        failed_login_attempts=9,
        locked_until="2099-01-01T00:00:00+00:00",
        is_superadmin=True,
        creation_date=seed.now(),
        update_date=seed.now(),
    )
    db.add(existing)
    await db.flush()
    db.add(UserOrganization(
        user_id=existing.id,
        org_id=org.id,
        role_id=user_role.id,
        creation_date=seed.now(),
        update_date=seed.now(),
    ))
    await db.commit()

    for _ in range(2):
        await seed.ensure_user(
            db,
            email=seed.ADMIN[0],
            username=seed.ADMIN[1],
            first_name=seed.ADMIN[2],
            last_name=seed.ADMIN[3],
            role_id=admin_role.id,
            org_id=org.id,
            reset_demo_password=True,
            is_superadmin=False,
        )
        await db.commit()

    users = (await db.exec(select(User).where(User.email == seed.ADMIN[0]))).all()
    memberships = (await db.exec(select(UserOrganization).where(
        UserOrganization.user_id == existing.id,
        UserOrganization.org_id == org.id,
    ))).all()
    assert len(users) == 1
    assert len(memberships) == 1
    assert memberships[0].role_id == admin_role.id
    assert security_verify_password(seed.DEV_PASSWORD, users[0].password)
    assert users[0].failed_login_attempts == 0
    assert users[0].locked_until is None
    assert users[0].is_superadmin is False


@pytest.mark.asyncio
async def test_new_student_demo_account_has_reproducible_password(db, org, user_role):
    student = await seed.ensure_user(
        db,
        email=seed.STUDENTS[0][0],
        username=seed.STUDENTS[0][1],
        first_name=seed.STUDENTS[0][2],
        last_name=seed.STUDENTS[0][3],
        role_id=user_role.id,
        org_id=org.id,
        is_superadmin=False,
    )
    await db.commit()

    assert security_verify_password(seed.DEV_PASSWORD, student.password)
    membership = (await db.exec(select(UserOrganization).where(
        UserOrganization.user_id == student.id,
        UserOrganization.org_id == org.id,
    ))).one()
    assert membership.role_id == user_role.id


@pytest.mark.asyncio
async def test_new_instructor_demo_account_has_reproducible_password(
    db, org
):
    instructor_role = Role(
        id=3,
        name="Instructor",
        org_id=org.id,
        role_type=RoleTypeEnum.TYPE_ORGANIZATION,
        role_uuid="role_instructor",
        rights={},
        creation_date=seed.now(),
        update_date=seed.now(),
    )
    db.add(instructor_role)
    await db.commit()

    instructor = await seed.ensure_user(
        db,
        email=seed.INSTRUCTORS[0][0],
        username=seed.INSTRUCTORS[0][1],
        first_name=seed.INSTRUCTORS[0][2],
        last_name=seed.INSTRUCTORS[0][3],
        role_id=instructor_role.id,
        org_id=org.id,
        is_superadmin=False,
    )
    await db.commit()

    assert security_verify_password(seed.DEV_PASSWORD, instructor.password)
    membership = (await db.exec(select(UserOrganization).where(
        UserOrganization.user_id == instructor.id,
        UserOrganization.org_id == org.id,
    ))).one()
    assert membership.role_id == instructor_role.id
