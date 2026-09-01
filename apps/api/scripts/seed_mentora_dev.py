"""Create a small, idempotent dataset for local Mentora UI testing only.

Run from ``apps/api``:
    uv run python scripts/seed_mentora_dev.py --confirm-development
"""

import argparse
import asyncio
from copy import deepcopy
import sys
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

# ``python scripts/...`` puts only this directory on sys.path. Keep the command
# in this module's docstring usable without requiring callers to export PYTHONPATH.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlmodel import select

from src.core.events.database import _async_session_factory
from src.db.courses.activities import (
    Activity,
    ActivitySubTypeEnum,
    ActivityTypeEnum,
)
from src.db.courses.chapter_activities import ChapterActivity
from src.db.courses.chapters import Chapter
from src.db.courses.course_chapters import CourseChapter
from src.db.courses.courses import Course, ThumbnailType
from src.db.organizations import Organization
from src.db.organization_config import OrganizationConfig
from src.db.resource_authors import (
    ResourceAuthor,
    ResourceAuthorshipEnum,
    ResourceAuthorshipStatusEnum,
)
from src.db.roles import Role
from src.db.user_organizations import UserOrganization
from src.db.users import User
from src.security.security import security_hash_password


DEV_PASSWORD = "MentoraDevOnly!2026"

ADMIN = ("admin@school.dev", "admin", "Администратор", "Mentora")

COURSES = (
    (
        "python-backend",
        "Python Backend-разработчик",
        "Практический курс по созданию надёжных API на Python, FastAPI и PostgreSQL.",
        0,
        (
            ("Основы backend-разработки", ("Архитектура веб-приложений", "FastAPI: первый API")),
            ("Данные и интеграции", ("Работа с PostgreSQL", "Авторизация и JWT")),
            ("API в production", ("Работа с Redis", "Docker и деплой")),
        ),
    ),
    (
        "frontend-react",
        "Frontend-разработчик на React",
        "Практический курс по React, TypeScript и современным пользовательским интерфейсам.",
        1,
        (
            ("Основы React", ("Компоненты и JSX", "Состояние интерфейса")),
            ("Данные в приложении", ("Запросы к API", "Маршрутизация и формы")),
            ("Качество frontend-кода", ("Тестирование компонентов", "Сборка и публикация")),
        ),
    ),
    (
        "ai-business",
        "Искусственный интеллект для бизнеса",
        "Безопасное и практичное применение ИИ в бизнес-процессах.",
        0,
        (
            ("Возможности ИИ", ("Как работают языковые модели", "Выбор задач для автоматизации")),
            ("Сценарии внедрения", ("ИИ для работы с клиентами", "ИИ в операционных процессах")),
            ("Оценка эффекта", ("Метрики и эксперименты", "Безопасное внедрение")),
        ),
    ),
)

INSTRUCTORS = (
    ("irina.instructor@school.dev", "irina-instructor", "Ирина", "Соколова"),
    ("denis.instructor@school.dev", "denis-instructor", "Денис", "Орлов"),
)

STUDENTS = (
    ("anna.student@school.dev", "anna-student", "Анна", "Иванова"),
    ("mikhail.student@school.dev", "mikhail-student", "Михаил", "Петров"),
    ("olga.student@school.dev", "olga-student", "Ольга", "Смирнова"),
)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def ensure_user(
    session,
    *,
    email: str,
    username: str,
    first_name: str,
    last_name: str,
    role_id: int,
    org_id: int,
    reset_demo_password: bool = False,
    is_superadmin: bool | None = None,
) -> User:
    user = (await session.exec(select(User).where(User.email == email))).first()
    if user is None:
        timestamp = now()
        user = User(
            username=username,
            first_name=first_name,
            last_name=last_name,
            email=email,
            password=security_hash_password(DEV_PASSWORD),
            user_uuid=f"user_{uuid4()}",
            email_verified=True,
            email_verified_at=timestamp,
            signup_method="email",
            creation_date=timestamp,
            update_date=timestamp,
        )
        session.add(user)
        await session.flush()

    # Existing demo users can predate this seed or carry a bootstrap password.
    # Only the explicit development reset path synchronizes credentials; normal
    # application startup and production flows never call this code.
    if reset_demo_password:
        user.password = security_hash_password(DEV_PASSWORD)
        user.failed_login_attempts = 0
        user.locked_until = None
        user.password_changed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    if is_superadmin is not None:
        user.is_superadmin = is_superadmin
    user.email_verified = True
    user.email_verified_at = user.email_verified_at or now()
    user.signup_method = user.signup_method or "email"
    user.update_date = now()
    session.add(user)

    membership = (
        await session.exec(
            select(UserOrganization).where(
                UserOrganization.user_id == user.id,
                UserOrganization.org_id == org_id,
            )
        )
    ).first()
    if membership is None:
        timestamp = now()
        session.add(
            UserOrganization(
                user_id=user.id,
                org_id=org_id,
                role_id=role_id,
                creation_date=timestamp,
                update_date=timestamp,
            )
        )
    elif membership.role_id != role_id:
        membership.role_id = role_id
        membership.update_date = now()
        session.add(membership)
    return user


async def ensure_course(session, *, org_id: int, instructor: User, spec: tuple) -> None:
    slug, name, description, _, modules = spec
    course = (
        await session.exec(
            select(Course).where(Course.course_uuid == f"course_mentora_{slug}")
        )
    ).first()
    timestamp = now()
    if course is None:
        course = Course(
            name=name, description=description, about=description,
            learnings="Практика, материалы к урокам и итоговый проект.", tags="mentora,development",
            public=True, published=True, open_to_contributors=False,
            thumbnail_type=ThumbnailType.IMAGE, thumbnail_image="", thumbnail_video="",
            org_id=org_id, course_uuid=f"course_mentora_{slug}",
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(course)
        await session.flush()
    else:
        course.name = name
        course.description = description
        course.about = description
        course.learnings = "Практика, материалы к урокам и итоговый проект."
        course.public = True
        course.published = True
        course.update_date = timestamp
        session.add(course)

    author = (await session.exec(select(ResourceAuthor).where(
        ResourceAuthor.resource_uuid == course.course_uuid,
        ResourceAuthor.user_id == instructor.id,
    ))).first()
    if author is None:
        session.add(ResourceAuthor(
            resource_uuid=course.course_uuid, user_id=instructor.id,
            authorship=ResourceAuthorshipEnum.CREATOR,
            authorship_status=ResourceAuthorshipStatusEnum.ACTIVE,
            creation_date=timestamp, update_date=timestamp,
        ))

    for chapter_order, (module_name, lessons) in enumerate(modules, start=1):
        chapter_uuid = f"chapter_mentora_{slug}_{chapter_order}"
        chapter = (await session.exec(select(Chapter).where(Chapter.chapter_uuid == chapter_uuid))).first()
        if chapter is None:
            chapter = Chapter(
                name=module_name, description=f"Модуль {chapter_order}: {module_name}.", thumbnail_image="",
                org_id=org_id, course_id=course.id, chapter_uuid=chapter_uuid,
                creation_date=timestamp, update_date=timestamp,
            )
            session.add(chapter)
            await session.flush()
            session.add(CourseChapter(
                course_id=course.id, chapter_id=chapter.id, org_id=org_id, order=chapter_order,
                creation_date=timestamp, update_date=timestamp,
            ))
        else:
            chapter.name = module_name
            chapter.description = f"Модуль {chapter_order}: {module_name}."
            chapter.update_date = timestamp
            session.add(chapter)

        for lesson_order, lesson_name in enumerate(lessons, start=1):
            activity_uuid = f"activity_mentora_{slug}_{chapter_order}_{lesson_order}"
            activity = (await session.exec(select(Activity).where(Activity.activity_uuid == activity_uuid))).first()
            content = {"content": f"# {lesson_name}\n\nМатериал для локального тестирования Mentora."}
            if activity is None:
                activity = Activity(
                    name=lesson_name, activity_type=ActivityTypeEnum.TYPE_DYNAMIC,
                    activity_sub_type=ActivitySubTypeEnum.SUBTYPE_DYNAMIC_MARKDOWN,
                    content=content, details={"duration_minutes": 25}, published=True,
                    org_id=org_id, course_id=course.id, activity_uuid=activity_uuid,
                    creation_date=timestamp, update_date=timestamp, last_modified_by_id=instructor.id,
                )
                session.add(activity)
                await session.flush()
                session.add(ChapterActivity(
                    chapter_id=chapter.id, activity_id=activity.id, course_id=course.id, org_id=org_id,
                    order=lesson_order, creation_date=timestamp, update_date=timestamp,
                ))
            else:
                activity.name = lesson_name
                activity.content = content
                activity.published = True
                activity.update_date = timestamp
                session.add(activity)


async def ensure_russian_org_defaults(session, org_id: int) -> None:
    config = (await session.exec(select(OrganizationConfig).where(OrganizationConfig.org_id == org_id))).first()
    if config is None:
        raise RuntimeError("Default organization config is missing. Complete LearnHouse auto-install first.")

    updated = deepcopy(config.config or {})
    if "customization" in updated:
        updated.setdefault("customization", {}).setdefault("general", {})["default_language"] = "ru"
    else:
        updated.setdefault("general", {}).setdefault("enabled", True)
        updated["general"]["default_language"] = "ru"
    config.config = updated
    config.update_date = now()
    session.add(config)


async def seed(*, reset_demo_passwords: bool = False) -> None:
    async with _async_session_factory() as session:
        org = (
            await session.exec(select(Organization).where(Organization.slug == "default"))
        ).first()
        if org is None or org.id is None:
            raise RuntimeError("Default organization does not exist. Start LearnHouse before seeding.")

        org.name = "Mentora"
        org.description = "Русскоязычная онлайн-школа для профессионального обучения."
        org.about = org.description
        org.update_date = now()
        session.add(org)

        roles = {
            role.name: role.id
            for role in (await session.exec(select(Role))).all()
        }
        instructor_role_id = roles.get("Instructor")
        student_role_id = roles.get("User")
        admin_role_id = roles.get("Admin")
        if admin_role_id is None or instructor_role_id is None or student_role_id is None:
            raise RuntimeError("Default Admin/Instructor/User roles are missing. Complete LearnHouse auto-install first.")

        await ensure_russian_org_defaults(session, org.id)
        await ensure_user(
            session,
            email=ADMIN[0],
            username=ADMIN[1],
            first_name=ADMIN[2],
            last_name=ADMIN[3],
            role_id=admin_role_id,
            org_id=org.id,
            reset_demo_password=reset_demo_passwords,
            # Mentora OSS administration is organization-scoped. The local
            # demo account must exercise that role instead of a platform bypass.
            is_superadmin=False,
        )
        instructors = [
            await ensure_user(
                session,
                email=email,
                username=username,
                first_name=first_name,
                last_name=last_name,
                role_id=instructor_role_id,
                org_id=org.id,
                reset_demo_password=reset_demo_passwords,
                is_superadmin=False,
            )
            for email, username, first_name, last_name in INSTRUCTORS
        ]
        for email, username, first_name, last_name in STUDENTS:
            await ensure_user(
                session,
                email=email,
                username=username,
                first_name=first_name,
                last_name=last_name,
                role_id=student_role_id,
                org_id=org.id,
                reset_demo_password=reset_demo_passwords,
                is_superadmin=False,
            )
        for spec in COURSES:
            await ensure_course(session, org_id=org.id, instructor=instructors[spec[3]], spec=spec)
        await session.commit()

    print("Mentora development seed is ready: 3 courses, 2 instructors, 3 students.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed local Mentora development data")
    parser.add_argument("--confirm-development", action="store_true")
    parser.add_argument(
        "--reset-demo-passwords",
        action="store_true",
        help="Synchronize local demo account passwords and clear demo lockouts",
    )
    args = parser.parse_args()
    if not args.confirm_development:
        parser.error("Refusing to seed without --confirm-development")
    asyncio.run(seed(reset_demo_passwords=args.reset_demo_passwords))
