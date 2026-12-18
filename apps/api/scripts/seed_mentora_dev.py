"""Create a small, idempotent dataset for local Mentora UI testing only.

Run from ``apps/api``:
    uv run python scripts/seed_mentora_dev.py --confirm-development
    uv run python scripts/seed_mentora_dev.py --confirm-development --refresh-demo-deadlines
"""

import argparse
import asyncio
import json
from copy import deepcopy
import sys
from datetime import datetime, timedelta, timezone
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
from src.db.courses.assignments import (
    Assignment,
    AssignmentTask,
    AssignmentTaskSubmission,
    AssignmentTaskTypeEnum,
    AssignmentUserSubmission,
    AssignmentUserSubmissionStatus,
    GradingTypeEnum,
)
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
from src.db.trails import Trail
from src.db.trail_runs import TrailRun, StatusEnum
from src.db.trail_steps import TrailStep
from src.security.security import security_hash_password
from src.services.demo.content import compile_document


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
    ("zhibek.instructor@school.dev", "zhibek-instructor", "Жибек", ""),
)

STUDENTS = (
    ("anna.student@school.dev", "anna-student", "Анна", "Иванова"),
    ("mikhail.student@school.dev", "mikhail-student", "Михаил", "Петров"),
    ("olga.student@school.dev", "olga-student", "Ольга", "Смирнова"),
)

CAPCUT_COURSE = {
    "slug": "capcut-mobile-editing",
    "name": "Монтаж в CapCut",
    "description": (
        "Курс Жибек по монтажу на телефоне: склейка, цвет, звук и экспорт."
    ),
    "about": "В каждом модуле есть видео, короткий конспект и практика. Для занятий нужен телефон с CapCut.",
    "modules": (
        {
            "name": "Основные функции CapCut",
            "video_title": "Проект, монтаж и экспорт",
            "notes_title": "Настройки и чек-лист",
            "practice_title": "Первый ролик",
            "intro": (
                "Настройка проекта, таймлайн, звук, текст и экспорт."
            ),
            "topics": (
                "Проект и формат — 9:16 для рилсов, 16:9 для YouTube и выбор формата до монтажа.",
                "Таймлайн — обрезка, разделение, порядок кадров, скорость и фризы.",
                "Звук — музыка, озвучка, громкость по слоям, автосубтитры и их вычитка.",
                "Текст и стикеры — читаемый шрифт и безопасная зона интерфейса соцсети.",
                "Экспорт — разрешение, FPS и битрейт без «мыла» после загрузки.",
            ),
            "homework": "Соберите базовый ролик на 40 секунд из 10 кадров и экспортируйте его в форматах 9:16 и 16:9.",
            "video": "https://www.youtube.com/watch?v=lKC4f1hJ5h0",
        },
        {
            "name": "Цветокоррекция",
            "video_title": "Цвет и баланс белого",
            "notes_title": "Работа с цветом",
            "practice_title": "Цвет до и после",
            "intro": "Экспозиция, баланс белого и единый цвет для всех кадров.",
            "topics": (
                "База — экспозиция, контраст, тени и света в правильном порядке.",
                "Баланс белого — убираем желтизну с лица и синеву от окна.",
                "Кожа — оттенок лица как главный ориентир, HSL и выборочный цвет.",
                "Пресеты и фильтры — где они уместны и почему 100% интенсивности почти всегда много.",
                "Единый цвет — перенос настроек на все кадры без заметного «мигания» на склейках.",
            ),
            "homework": "Подготовьте один кадр «до/после», затем примените тот же приём ко всем кадрам ролика.",
            "video": "https://www.youtube.com/watch?v=HooGD_qGGKQ",
        },
        {
            "name": "Основы склейки",
            "video_title": "Ритм и чистые склейки",
            "notes_title": "Точки реза",
            "practice_title": "Два ритма монтажа",
            "intro": "Ритм, точки реза и монтаж речи без заметных рывков.",
            "topics": (
                "Длина кадра — ритм ролика, первые три секунды и осмысленные паузы.",
                "Точка реза — монтаж по движению и действию, а не по случайной паузе.",
                "J- и L-склейки — звук начинается раньше или заканчивается позже изображения.",
                "Говорящая голова — jump cut, перебивки, чистка слов-паразитов и вдохов.",
                "Переходы — почему в большинстве сцен достаточно аккуратной прямой склейки.",
            ),
            "homework": "Пересоберите один материал в двух версиях: динамичной и спокойной.",
            "video": "https://www.youtube.com/watch?v=gDIEdxnPFBg",
        },
        {
            "name": "Мои фишки в CapCut",
            "video_title": "Приёмы быстрого монтажа",
            "notes_title": "Шаблоны и приёмы",
            "practice_title": "Свой шаблон",
            "intro": "Шаблоны, ключевые кадры, маски и работа с несколькими клипами.",
            "topics": (
                "Шаблон проекта — готовые настройки, шрифты и музыка вместо старта с нуля.",
                "Keyframes — плавный зум, движение текста и оживление статичного кадра.",
                "Маски — клонирование, локальная замена фона и аккуратные вырезы.",
                "Скорость и фризы — рампа скорости под бит и стоп-кадр как акцент.",
                "Работа группами — перенос эффектов сразу на несколько клипов.",
                "Мелочи — чистка автосубтитров, привязка к сетке и дубли вместо переделок.",
            ),
            "homework": "Соберите собственный шаблон проекта и примените в коротком ролике keyframe, маску и один акцент скоростью.",
            "video": "https://www.youtube.com/watch?v=TO9F6U1YhQc",
        },
        {
            "name": "Система моей обработки",
            "video_title": "Порядок работы над роликом",
            "notes_title": "Чек-лист обработки",
            "practice_title": "Монтаж по чек-листу",
            "intro": "Сборка, цвет, звук и проверка перед публикацией.",
            "topics": (
                "Сборка — черновая нарезка по смыслу без эффектов.",
                "Цвет — общая коррекция и обязательная проверка на телефоне.",
                "Звук — уровни, музыка по смыслу и вычитанные субтитры.",
                "Экспорт и проверка — тестовая загрузка и финальный просмотр.",
                "Правило одного прохода — цвет только после полной сборки ролика.",
                "Чек-лист — финальная проверка перед публикацией без лишних переделок.",
            ),
            "homework": "Пройдите все четыре шага по чек-листу на своём материале и засеките время.",
            "video": "https://www.youtube.com/watch?v=HooGD_qGGKQ",
        },
        {
            "name": "Монтаж видео со штатива",
            "video_title": "Один дубль со штатива",
            "notes_title": "Кадрирование и перебивки",
            "practice_title": "Ролик из одного дубля",
            "intro": "Кадрирование, перебивки и монтаж речи из одного дубля.",
            "topics": (
                "Съёмка с запасом — оставляем пространство для кадрирования на монтаже.",
                "Кадрирование в кадре — общий, средний и крупный планы из одного дубля.",
                "Ритм статики — монтаж монолога без ощущения длинной лекции.",
                "Перебивки — пять–семь коротких кадров, закрывающих склейки.",
                "Речь — чистка вдохов и пауз без заметного рывка головы.",
                "Внимание зрителя — текст, зумы и движение как замена смене плана.",
            ),
            "homework": "Снимите двухминутный дубль и соберите ролик на 40 секунд минимум с тремя крупностями.",
            "video": "https://www.youtube.com/watch?v=lKC4f1hJ5h0",
        },
    ),
}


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


def course_learnings(spec: tuple) -> str:
    """Learning outcomes in the JSON list format the course page renders.

    A plain string is split on commas by the web client, so a sentence with a
    comma would show up as two broken items.
    """
    slug, _name, _description, _, modules = spec
    items = [
        {
            "id": f"{slug}-{index}",
            "text": f"{module_name}: " + ", ".join(lesson[:1].lower() + lesson[1:] for lesson in lessons),
        }
        for index, (module_name, lessons) in enumerate(modules, start=1)
    ]
    items.append({"id": f"{slug}-project", "text": "Итоговый проект с разбором наставника"})
    return json.dumps(items, ensure_ascii=False)


def generic_lesson_document(course_name: str, module_name: str, lesson_name: str) -> dict:
    """A readable page lesson for the generic dev courses (rendered inline)."""
    return compile_document([
        f"h2:{lesson_name}",
        f"p:Урок модуля «{module_name}» курса «{course_name}».",
        {"info": "Прочитайте конспект и выполните короткое задание в конце урока."},
        "h3:Что разберём",
        {"ul": [
            f"Ключевые понятия темы «{lesson_name}»",
            "Типичные ошибки и как их избежать",
            "Пример из реальной практики",
        ]},
        "h3:Практика",
        {"p": "Примените материал к своему проекту и запишите один вывод — он пригодится в домашнем задании."},
    ])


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
            learnings=course_learnings(spec), tags="mentora,development",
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
        course.learnings = course_learnings(spec)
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
            content = generic_lesson_document(name, module_name, lesson_name)
            if activity is None:
                activity = Activity(
                    name=lesson_name, activity_type=ActivityTypeEnum.TYPE_DYNAMIC,
                    activity_sub_type=ActivitySubTypeEnum.SUBTYPE_DYNAMIC_PAGE,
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
                activity.activity_sub_type = ActivitySubTypeEnum.SUBTYPE_DYNAMIC_PAGE
                activity.content = content
                activity.published = True
                activity.update_date = timestamp
                session.add(activity)


def capcut_lesson_document(module_number: int, module: dict) -> dict:
    document = compile_document([
        f"h2:{module['name']}",
        f"p:{module['intro']}",
        {"info": "Сначала посмотрите видео, затем пройдите конспект по пунктам и выполните практику."},
        "h3:Что разберём",
        {"ul": list(module["topics"])},
        "h3:Практика",
        {"p": module["homework"]},
        {"warn": "Перед сдачей посмотрите экспортированный ролик на телефоне целиком — со звуком и без ускорения."},
    ])
    document["content"].insert(0, {
        "type": "blockImage",
        "attrs": {
            "blockObject": None,
            "size": {"width": 960},
            "alignment": "center",
            "unsplash_url": f"/course-assets/capcut/{module_number:02d}.webp",
            "unsplash_photographer_name": "",
            "unsplash_photographer_url": "",
            "unsplash_photo_url": "",
        },
    })
    return document


async def ensure_chapter_activity_link(
    session, *, chapter: Chapter, activity: Activity, course: Course, org_id: int, order: int,
) -> None:
    link = (await session.exec(select(ChapterActivity).where(
        ChapterActivity.chapter_id == chapter.id,
        ChapterActivity.activity_id == activity.id,
    ))).first()
    if link is None:
        session.add(ChapterActivity(
            chapter_id=chapter.id, activity_id=activity.id, course_id=course.id,
            org_id=org_id, order=order, creation_date=now(), update_date=now(),
        ))
    elif link.order != order:
        link.order = order
        link.update_date = now()
        session.add(link)


async def ensure_capcut_course(
    session, *, org: Organization, instructor: User,
) -> Course:
    slug = CAPCUT_COURSE["slug"]
    course_uuid = f"course_mentora_{slug}"
    course = (await session.exec(select(Course).where(
        Course.course_uuid == course_uuid
    ))).first()
    timestamp = now()
    if course is None:
        course = Course(
            name=CAPCUT_COURSE["name"],
            description=CAPCUT_COURSE["description"],
            about=CAPCUT_COURSE["about"],
            learnings=(
                "Собрать ролик с нуля; выровнять цвет и звук; управлять ритмом склеек; "
                "работать с keyframes и масками; экспортировать видео без потери качества."
            ),
            tags="capcut,видеомонтаж,мобильный монтаж,рилс",
            public=True,
            published=True,
            open_to_contributors=False,
            thumbnail_type=ThumbnailType.IMAGE,
            thumbnail_image="",
            thumbnail_video="",
            org_id=org.id,
            course_uuid=course_uuid,
            creation_date=timestamp,
            update_date=timestamp,
            seo={
                "title": "Монтаж в CapCut — практический курс Жибек",
                "description": CAPCUT_COURSE["description"],
                "keywords": "CapCut, мобильный монтаж, монтаж видео, рилс",
                "robots_noindex": False,
                "robots_nofollow": False,
                "enable_jsonld": True,
            },
        )
        session.add(course)
        await session.flush()
    else:
        course.name = CAPCUT_COURSE["name"]
        course.description = CAPCUT_COURSE["description"]
        course.about = CAPCUT_COURSE["about"]
        course.learnings = (
            "Собрать ролик с нуля; выровнять цвет и звук; управлять ритмом склеек; "
            "работать с keyframes и масками; экспортировать видео без потери качества."
        )
        course.tags = "capcut,видеомонтаж,мобильный монтаж,рилс"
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
            resource_uuid=course.course_uuid,
            user_id=instructor.id,
            authorship=ResourceAuthorshipEnum.CREATOR,
            authorship_status=ResourceAuthorshipStatusEnum.ACTIVE,
            creation_date=timestamp,
            update_date=timestamp,
        ))

    cover_path = Path(__file__).resolve().parents[2] / "web/public/course-assets/capcut/01.webp"
    if not cover_path.exists():
        raise RuntimeError(f"CapCut course cover is missing: {cover_path}")
    course.thumbnail_image = "/course-assets/capcut/01.webp"
    session.add(course)

    for module_number, module in enumerate(CAPCUT_COURSE["modules"], start=1):
        chapter_uuid = f"chapter_mentora_{slug}_{module_number}"
        chapter = (await session.exec(select(Chapter).where(
            Chapter.chapter_uuid == chapter_uuid
        ))).first()
        if chapter is None:
            chapter = Chapter(
                name=module["name"],
                description=module["intro"],
                thumbnail_image=f"/course-assets/capcut/{module_number:02d}.webp",
                org_id=org.id,
                course_id=course.id,
                chapter_uuid=chapter_uuid,
                creation_date=timestamp,
                update_date=timestamp,
            )
            session.add(chapter)
            await session.flush()
        else:
            chapter.name = module["name"]
            chapter.description = module["intro"]
            chapter.thumbnail_image = f"/course-assets/capcut/{module_number:02d}.webp"
            chapter.update_date = timestamp
            session.add(chapter)

        course_chapter = (await session.exec(select(CourseChapter).where(
            CourseChapter.course_id == course.id,
            CourseChapter.chapter_id == chapter.id,
        ))).first()
        if course_chapter is None:
            session.add(CourseChapter(
                course_id=course.id,
                chapter_id=chapter.id,
                org_id=org.id,
                order=module_number,
                creation_date=timestamp,
                update_date=timestamp,
            ))
        elif course_chapter.order != module_number:
            course_chapter.order = module_number
            course_chapter.update_date = timestamp
            session.add(course_chapter)

        video_uuid = f"activity_mentora_{slug}_{module_number}_video"
        video = (await session.exec(select(Activity).where(
            Activity.activity_uuid == video_uuid
        ))).first()
        if video is None:
            video = Activity(
                name=module["video_title"],
                activity_type=ActivityTypeEnum.TYPE_VIDEO,
                activity_sub_type=ActivitySubTypeEnum.SUBTYPE_VIDEO_YOUTUBE,
                content={
                    "uri": module["video"],
                    "type": "youtube",
                    "activity_uuid": video_uuid,
                    "poster_url": f"/course-assets/capcut/{module_number:02d}.webp",
                },
                details={"duration_minutes": 18, "autoplay": False, "muted": False},
                published=True,
                org_id=org.id,
                course_id=course.id,
                activity_uuid=video_uuid,
                creation_date=timestamp,
                update_date=timestamp,
                last_modified_by_id=instructor.id,
            )
            session.add(video)
            await session.flush()
        else:
            video.name = module["video_title"]
            video.activity_type = ActivityTypeEnum.TYPE_VIDEO
            video.activity_sub_type = ActivitySubTypeEnum.SUBTYPE_VIDEO_YOUTUBE
            video.content = {
                "uri": module["video"],
                "type": "youtube",
                "activity_uuid": video_uuid,
                "poster_url": f"/course-assets/capcut/{module_number:02d}.webp",
            }
            video.details = {"duration_minutes": 18, "autoplay": False, "muted": False}
            video.published = True
            video.update_date = timestamp
            video.last_modified_by_id = instructor.id
            session.add(video)
        await ensure_chapter_activity_link(
            session, chapter=chapter, activity=video, course=course, org_id=org.id, order=1
        )

        lesson_uuid = f"activity_mentora_{slug}_{module_number}_guide"
        lesson = (await session.exec(select(Activity).where(
            Activity.activity_uuid == lesson_uuid
        ))).first()
        if lesson is None:
            lesson = Activity(
                name=module["notes_title"],
                activity_type=ActivityTypeEnum.TYPE_DYNAMIC,
                activity_sub_type=ActivitySubTypeEnum.SUBTYPE_DYNAMIC_PAGE,
                content=capcut_lesson_document(module_number, module),
                details={"duration_minutes": 12},
                published=True,
                org_id=org.id,
                course_id=course.id,
                activity_uuid=lesson_uuid,
                creation_date=timestamp,
                update_date=timestamp,
                last_modified_by_id=instructor.id,
            )
            session.add(lesson)
            await session.flush()
        else:
            lesson.name = module["notes_title"]
            lesson.activity_type = ActivityTypeEnum.TYPE_DYNAMIC
            lesson.activity_sub_type = ActivitySubTypeEnum.SUBTYPE_DYNAMIC_PAGE
            lesson.content = capcut_lesson_document(module_number, module)
            lesson.details = {"duration_minutes": 12}
            lesson.published = True
            lesson.update_date = timestamp
            lesson.last_modified_by_id = instructor.id
            session.add(lesson)
        await ensure_chapter_activity_link(
            session, chapter=chapter, activity=lesson, course=course, org_id=org.id, order=2
        )

    return course


async def ensure_demo_assignment(
    session,
    *,
    org_id: int,
    course_slug: str,
    title: str,
    instructions: str,
    due_in_days: int,
    student: User,
    state: str,
    chapter_order: int = 1,
    activity_suffix: str = "homework",
) -> None:
    """Create one stable Community assignment for local browser verification."""
    course = (await session.exec(select(Course).where(
        Course.course_uuid == f"course_mentora_{course_slug}"
    ))).first()
    chapter = (await session.exec(select(Chapter).where(
        Chapter.chapter_uuid == f"chapter_mentora_{course_slug}_{chapter_order}"
    ))).first()
    if course is None or chapter is None:
        raise RuntimeError(f"Demo course structure is missing for {course_slug}")

    timestamp = now()
    activity_uuid = f"activity_mentora_{course_slug}_{activity_suffix}"
    activity = (await session.exec(select(Activity).where(
        Activity.activity_uuid == activity_uuid
    ))).first()
    if activity is None:
        activity = Activity(
            name=title,
            activity_type=ActivityTypeEnum.TYPE_ASSIGNMENT,
            activity_sub_type=ActivitySubTypeEnum.SUBTYPE_ASSIGNMENT_ANY,
            content={}, details={"duration_minutes": 35}, published=True,
            org_id=org_id, course_id=course.id, activity_uuid=activity_uuid,
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(activity)
        await session.flush()
        session.add(ChapterActivity(
            chapter_id=chapter.id, activity_id=activity.id, course_id=course.id,
            org_id=org_id, order=3, creation_date=timestamp, update_date=timestamp,
        ))
    else:
        activity.name = title
        activity.published = True
        activity.update_date = timestamp
        session.add(activity)

    assignment_uuid = f"assignment_mentora_{course_slug}_{activity_suffix}"
    assignment = (await session.exec(select(Assignment).where(
        Assignment.assignment_uuid == assignment_uuid
    ))).first()
    due = (datetime.now() + timedelta(days=due_in_days)).replace(
        hour=18, minute=0, second=0, microsecond=0
    ).isoformat()
    if assignment is None:
        assignment = Assignment(
            title=title, description=instructions, due_date=due, published=True,
            grading_type=GradingTypeEnum.PERCENTAGE, auto_grading=False,
            anti_copy_paste=False, show_correct_answers=False,
            allow_retries=True, max_retries=2,
            org_id=org_id, course_id=course.id, chapter_id=chapter.id,
            activity_id=activity.id, assignment_uuid=assignment_uuid,
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(assignment)
        await session.flush()
    else:
        assignment.title = title
        assignment.description = instructions
        assignment.due_date = due
        assignment.published = True
        assignment.update_date = timestamp
        session.add(assignment)

    trail = (await session.exec(select(Trail).where(
        Trail.user_id == student.id, Trail.org_id == org_id
    ))).first()
    if trail is None:
        trail = Trail(
            org_id=org_id, user_id=student.id,
            trail_uuid=f"trail_mentora_{student.id}",
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(trail)
        await session.flush()
    trailrun = (await session.exec(select(TrailRun).where(
        TrailRun.trail_id == trail.id,
        TrailRun.course_id == course.id,
        TrailRun.user_id == student.id,
    ))).first()
    if trailrun is None:
        trailrun = TrailRun(
            data={}, status=StatusEnum.STATUS_IN_PROGRESS,
            trail_id=trail.id, course_id=course.id, org_id=org_id,
            user_id=student.id, creation_date=timestamp, update_date=timestamp,
        )
        session.add(trailrun)
        await session.flush()
    trailstep = (await session.exec(select(TrailStep).where(
        TrailStep.trailrun_id == trailrun.id,
        TrailStep.activity_id == activity.id,
        TrailStep.user_id == student.id,
    ))).first()
    if trailstep is None:
        session.add(TrailStep(
            complete=state in {"submitted", "graded"}, teacher_verified=False,
            grade="", data={}, trailrun_id=trailrun.id, trail_id=trail.id,
            activity_id=activity.id, course_id=course.id, org_id=org_id,
            user_id=student.id, creation_date=timestamp, update_date=timestamp,
        ))

    task_uuid = f"assignmenttask_mentora_{course_slug}_{activity_suffix}"
    task = (await session.exec(select(AssignmentTask).where(
        AssignmentTask.assignment_task_uuid == task_uuid
    ))).first()
    if task is None:
        task = AssignmentTask(
            title=title, description=instructions, hint="Опишите решение своими словами.",
            assignment_type=AssignmentTaskTypeEnum.SHORT_ANSWER,
            contents={"prompt": instructions, "correct_answers": [], "match_mode": "case_insensitive"},
            max_grade_value=100, assignment_task_uuid=task_uuid,
            creation_date=timestamp, update_date=timestamp,
            assignment_id=assignment.id, org_id=org_id, course_id=course.id,
            chapter_id=chapter.id, activity_id=activity.id,
        )
        session.add(task)
        await session.flush()

    if state not in {"submitted", "graded"}:
        return
    task_submission = (await session.exec(select(AssignmentTaskSubmission).where(
        AssignmentTaskSubmission.user_id == student.id,
        AssignmentTaskSubmission.assignment_task_id == task.id,
    ))).first()
    if task_submission is None:
        task_submission = AssignmentTaskSubmission(
            assignment_task_submission_uuid=f"assignmenttasksubmission_mentora_{course_slug}_{activity_suffix}_{student.id}",
            task_submission={"answer": "Решение подготовлено и проверено на локальном примере."},
            grade=85 if state == "graded" else 0,
            task_submission_grade_feedback="Хорошая структура решения." if state == "graded" else "",
            manually_graded=state == "graded",
            assignment_type=AssignmentTaskTypeEnum.SHORT_ANSWER,
            user_id=student.id, activity_id=activity.id, course_id=course.id,
            chapter_id=chapter.id, assignment_task_id=task.id,
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(task_submission)

    user_submission = (await session.exec(select(AssignmentUserSubmission).where(
        AssignmentUserSubmission.user_id == student.id,
        AssignmentUserSubmission.assignment_id == assignment.id,
    ))).first()
    if user_submission is None:
        user_submission = AssignmentUserSubmission(
            assignmentusersubmission_uuid=f"assignmentusersubmission_mentora_{course_slug}_{activity_suffix}_{student.id}",
            submission_status=(AssignmentUserSubmissionStatus.GRADED if state == "graded" else AssignmentUserSubmissionStatus.SUBMITTED),
            grade=85 if state == "graded" else 0,
            overall_feedback="Решение принято. Обратите внимание на обработку ошибок." if state == "graded" else None,
            attempt_number=1, user_id=student.id, assignment_id=assignment.id,
            creation_date=timestamp, update_date=timestamp,
        )
        session.add(user_submission)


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
        students = []
        for email, username, first_name, last_name in STUDENTS:
            students.append(await ensure_user(
                session,
                email=email,
                username=username,
                first_name=first_name,
                last_name=last_name,
                role_id=student_role_id,
                org_id=org.id,
                reset_demo_password=reset_demo_passwords,
                is_superadmin=False,
            ))
        for spec in COURSES:
            await ensure_course(session, org_id=org.id, instructor=instructors[spec[3]], spec=spec)
        await ensure_capcut_course(session, org=org, instructor=instructors[2])
        await session.flush()
        await ensure_demo_assignment(
            session, org_id=org.id, course_slug="python-backend",
            title="REST API на FastAPI",
            instructions="Опишите структуру REST API и обработку ошибок для учебного сервиса.",
            due_in_days=7, student=students[0], state="submitted",
        )
        await ensure_demo_assignment(
            session, org_id=org.id, course_slug="frontend-react",
            title="Управление состоянием компонента",
            instructions="Предложите структуру состояния для формы профиля и объясните выбор.",
            due_in_days=14, student=students[0], state="todo",
        )
        await ensure_demo_assignment(
            session, org_id=org.id, course_slug="ai-business",
            title="Оценка сценария автоматизации",
            instructions="Оцените пользу, риски и критерии успеха выбранного сценария автоматизации.",
            due_in_days=21, student=students[0], state="graded",
        )
        for module_number, module in enumerate(CAPCUT_COURSE["modules"], start=1):
            await ensure_demo_assignment(
                session,
                org_id=org.id,
                course_slug=CAPCUT_COURSE["slug"],
                title=module["practice_title"],
                instructions=module["homework"],
                due_in_days=7 + module_number * 3,
                student=students[0],
                state="todo",
                chapter_order=module_number,
                activity_suffix=f"module-{module_number}-homework",
            )
        await session.commit()

    print("Mentora development seed is ready: 4 courses, 3 instructors, 3 students, 9 assignments.")


async def refresh_demo_deadlines() -> None:
    """Move only the nine namespaced demo assignments into the coming weeks."""
    deadlines = {
        "assignment_mentora_python-backend_homework": 7,
        "assignment_mentora_frontend-react_homework": 14,
        "assignment_mentora_ai-business_homework": 21,
        **{
            f"assignment_mentora_{CAPCUT_COURSE['slug']}_module-{number}-homework": 7 + number * 3
            for number in range(1, len(CAPCUT_COURSE['modules']) + 1)
        },
    }
    async with _async_session_factory() as session:
        org = (await session.exec(select(Organization).where(Organization.slug == "default"))).first()
        if org is None:
            raise RuntimeError("Default organization does not exist")
        assignments = (await session.exec(select(Assignment).where(
            Assignment.org_id == org.id,
            Assignment.assignment_uuid.in_(deadlines),
        ))).all()
        if len(assignments) != len(deadlines):
            raise RuntimeError(f"Expected {len(deadlines)} demo assignments, found {len(assignments)}; no deadlines changed")
        for assignment in assignments:
            assignment.due_date = (datetime.now() + timedelta(days=deadlines[assignment.assignment_uuid])).replace(
                hour=18, minute=0, second=0, microsecond=0
            ).isoformat()
            session.add(assignment)
        await session.commit()
    print(f"Refreshed {len(deadlines)} Mentora demo assignment deadlines; other seed data was not changed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed local Mentora development data")
    parser.add_argument("--confirm-development", action="store_true")
    parser.add_argument(
        "--reset-demo-passwords",
        action="store_true",
        help="Synchronize local demo account passwords and clear demo lockouts",
    )
    parser.add_argument(
        "--refresh-demo-deadlines",
        action="store_true",
        help="Update only existing namespaced demo assignment deadlines",
    )
    args = parser.parse_args()
    if not args.confirm_development:
        parser.error("Refusing to seed without --confirm-development")
    if args.refresh_demo_deadlines:
        if args.reset_demo_passwords:
            parser.error("--refresh-demo-deadlines cannot be combined with --reset-demo-passwords")
        asyncio.run(refresh_demo_deadlines())
    else:
        asyncio.run(seed(reset_demo_passwords=args.reset_demo_passwords))
