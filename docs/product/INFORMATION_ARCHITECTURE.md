# Mentora information architecture

## Current

Mentora keeps the LearnHouse Community route and permission architecture.
Course access and dashboard actions are backed by existing resource RBAC;
navigation does not grant access. The current reachable areas are learning
catalogue/course pages, a dashboard for course and organization management,
account settings, and the course-scoped online lesson flow.

The user-facing role model is intentionally a presentation layer over the
existing roles:

| Existing role | Mentora label | Intended experience |
| --- | --- | --- |
| Admin | Администратор | Organization, courses, members and settings. |
| Instructor | Преподаватель | Assigned content and online lessons. |
| User | Студент | Available courses, progress and online lessons. |

`Maintainer` remains a distinct internal role and is shown as **Менеджер
организации**. It is not elevated to administrator permissions.

## Target for Phase 4

Phase 4 may refine presentation and navigation without creating fake features.
The intended information scent is:

| Student | Instructor | Administrator |
| --- | --- | --- |
| Главная | Главная | Главная |
| Моё обучение | Мои курсы | Курсы |
| Курсы | Студенты | Пользователи |
| Онлайн-уроки | Онлайн-уроки | Преподаватели |
| Профиль | Задания | Онлайн-уроки |
|  | Профиль | Настройки |

Scheduling, payments, recordings and AI are deliberately absent until they
have real domain behaviour and permissions. The Phase 4 redesign should evolve
existing menu definitions and shared UI primitives rather than introduce a
second app shell.
