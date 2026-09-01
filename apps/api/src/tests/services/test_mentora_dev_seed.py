"""Focused checks for the development-only Mentora seed."""

import importlib.util
from pathlib import Path

import pytest
from sqlmodel import select

from src.db.organization_config import OrganizationConfig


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
