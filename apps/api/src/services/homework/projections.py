"""Mentora homework projections.

Read-only views over the Community assignment tables for the learner home
("what is due") and the teacher review queue. They live outside
``services/courses/activities/assignments.py`` so that upstream LearnHouse
changes to that file merge without touching Mentora code.
"""

from fastapi import HTTPException, Request
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.courses.activities import Activity
from src.db.courses.assignments import (
    Assignment,
    AssignmentTask,
    AssignmentTaskSubmission,
    AssignmentUserSubmission,
    AssignmentUserSubmissionRead,
    AssignmentUserSubmissionStatus,
)
from src.db.courses.chapters import Chapter
from src.db.courses.courses import Course
from src.db.organizations import Organization
from src.db.resource_authors import ResourceAuthor, ResourceAuthorshipStatusEnum
from src.db.users import AnonymousUser, APITokenUser, PublicUser, User
from src.security.org_auth import is_org_admin
from src.security.rbac import authorization_verify_based_on_roles
from src.services.courses.activities.assignments import (
    _block_api_tokens,
    compute_assignment_grade,
)
from src.services.courses.courses import get_courses_orgslug


async def get_assignment_home_summary(
    request: Request,
    org_slug: str,
    current_user: PublicUser | AnonymousUser | APITokenUser,
    db_session: AsyncSession,
):
    """Return the current learner's assignment projection for an organization.

    This is deliberately a read projection over the Community assignment tables,
    not another homework aggregate. Course scoping is delegated to the same
    access-aware course query used by the learner catalogue; unpublished
    assignments and activities never enter the result.
    """
    _block_api_tokens(current_user)
    if isinstance(current_user, AnonymousUser):
        raise HTTPException(status_code=401, detail="Authentication required")

    courses = await get_courses_orgslug(
        request, current_user, org_slug, db_session, page=1, limit=100
    )
    course_by_id = {course.id: course for course in courses}
    if not course_by_id:
        return []

    rows = (await db_session.execute(
        select(Assignment, Activity, Chapter)
        .join(Activity, Activity.id == Assignment.activity_id)  # type: ignore
        .join(Chapter, Chapter.id == Assignment.chapter_id)  # type: ignore
        .where(
            Assignment.course_id.in_(list(course_by_id)),  # type: ignore[attr-defined]
            Assignment.published == True,  # noqa: E712
            Activity.published == True,  # noqa: E712
        )
        .order_by(Assignment.due_date.asc(), Assignment.id.asc())
    )).all()
    if not rows:
        return []

    assignment_ids = [assignment.id for assignment, _, _ in rows]
    submissions = (await db_session.execute(
        select(AssignmentUserSubmission).where(
            AssignmentUserSubmission.assignment_id.in_(assignment_ids),  # type: ignore[attr-defined]
            AssignmentUserSubmission.user_id == current_user.id,
        )
    )).scalars().all()
    submission_by_assignment = {sub.assignment_id: sub for sub in submissions}

    tasks = (await db_session.execute(
        select(AssignmentTask).where(
            AssignmentTask.assignment_id.in_(assignment_ids)  # type: ignore[attr-defined]
        )
    )).scalars().all()
    tasks_by_assignment: dict[int, list[AssignmentTask]] = {}
    task_to_assignment: dict[int, int] = {}
    for task in tasks:
        tasks_by_assignment.setdefault(task.assignment_id, []).append(task)
        if task.id is not None:
            task_to_assignment[task.id] = task.assignment_id

    draft_assignment_ids: set[int] = set()
    if task_to_assignment:
        draft_rows = (await db_session.execute(
            select(AssignmentTaskSubmission.assignment_task_id).where(
                AssignmentTaskSubmission.assignment_task_id.in_(list(task_to_assignment)),  # type: ignore[attr-defined]
                AssignmentTaskSubmission.user_id == current_user.id,
            )
        )).scalars().all()
        draft_assignment_ids = {
            task_to_assignment[task_id] for task_id in draft_rows if task_id in task_to_assignment
        }

    result = []
    for assignment, activity, chapter in rows:
        course = course_by_id[assignment.course_id]
        submission = submission_by_assignment.get(assignment.id)
        assignment_tasks = tasks_by_assignment.get(assignment.id, [])
        submission_data = (
            AssignmentUserSubmissionRead.model_validate(submission).model_dump()
            if submission else None
        )
        if submission_data and submission.submission_status == AssignmentUserSubmissionStatus.GRADED:
            submission_data["grade_display"] = compute_assignment_grade(
                int(submission.grade or 0),
                sum(int(task.max_grade_value or 0) for task in assignment_tasks),
                assignment.grading_type,
                pass_threshold_percentage=assignment.pass_threshold_percentage,
            )
        elif submission_data:
            submission_data["grade_display"] = None

        result.append({
            "assignment_uuid": assignment.assignment_uuid,
            "title": assignment.title,
            "description": assignment.description,
            "due_date": assignment.due_date,
            "grading_type": assignment.grading_type,
            "allow_retries": assignment.allow_retries,
            "max_retries": assignment.max_retries,
            "course_uuid": course.course_uuid,
            "course_name": course.name,
            "chapter_uuid": chapter.chapter_uuid,
            "chapter_name": chapter.name,
            "activity_uuid": activity.activity_uuid,
            "activity_name": activity.name,
            "task_types": [task.assignment_type for task in assignment_tasks],
            "has_draft": assignment.id in draft_assignment_ids and submission is None,
            "submission": submission_data,
        })
    return result


async def get_assignment_review_queue(
    request: Request,
    org_slug: str,
    current_user: PublicUser | AnonymousUser | APITokenUser,
    db_session: AsyncSession,
):
    """Return submissions from courses the current teacher may manage."""
    _block_api_tokens(current_user)
    if isinstance(current_user, AnonymousUser):
        raise HTTPException(status_code=401, detail="Authentication required")

    org = (await db_session.execute(
        select(Organization).where(Organization.slug == org_slug)
    )).scalars().first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    course_query = select(Course).where(Course.org_id == org.id)
    org_admin = await is_org_admin(current_user.id, org.id, db_session)
    if not org_admin:
        authored_uuids = (await db_session.execute(
            select(ResourceAuthor.resource_uuid).where(
                ResourceAuthor.user_id == current_user.id,
                ResourceAuthor.authorship_status == ResourceAuthorshipStatusEnum.ACTIVE,
            )
        )).scalars().all()
        course_query = course_query.where(Course.course_uuid.in_(authored_uuids))  # type: ignore[attr-defined]

    courses = (await db_session.execute(course_query)).scalars().all()
    if not org_admin:
        # Active authorship alone is not authority (e.g. a reporter may have
        # read-only "own" rights). Resolve the same role permission used by the
        # grading endpoint before any learner identity/submission is queried.
        courses = [
            course for course in courses
            if await authorization_verify_based_on_roles(
                request, current_user.id, "update", course.course_uuid, db_session
            )
        ]
    if not courses:
        raise HTTPException(status_code=403, detail="No manageable courses")
    course_by_id = {course.id: course for course in courses}

    rows = (await db_session.execute(
        select(AssignmentUserSubmission, Assignment, Activity, User)
        .join(Assignment, Assignment.id == AssignmentUserSubmission.assignment_id)  # type: ignore
        .join(Activity, Activity.id == Assignment.activity_id)  # type: ignore
        .join(User, User.id == AssignmentUserSubmission.user_id)  # type: ignore
        .where(Assignment.course_id.in_(list(course_by_id)))  # type: ignore[attr-defined]
        .order_by(AssignmentUserSubmission.update_date.desc(), AssignmentUserSubmission.id.desc())
        .limit(200)
    )).all()

    return [{
        "assignment_uuid": assignment.assignment_uuid,
        "assignment_title": assignment.title,
        "course_uuid": course_by_id[assignment.course_id].course_uuid,
        "course_name": course_by_id[assignment.course_id].name,
        "activity_uuid": activity.activity_uuid,
        "submission_id": submission.id,
        "submission_status": submission.submission_status,
        "submitted_at": submission.creation_date,
        "updated_at": submission.update_date,
        "attempt_number": submission.attempt_number,
        "grade": submission.grade,
        "overall_feedback": submission.overall_feedback,
        "student": {
            "id": user.id,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
        },
    } for submission, assignment, activity, user in rows]
