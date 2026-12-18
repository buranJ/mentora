"""Focused Mentora Phase 5B projections over the Community assignment domain."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from src.services.courses.activities.assignments import read_assignment
from src.services.homework.projections import (
    get_assignment_home_summary,
    get_assignment_review_queue,
)


@pytest.mark.asyncio
async def test_student_summary_maps_real_submission_grade_and_context(
    db, org, course, chapter, activity, assignment, assignment_task,
    graded_submission, task_submission, regular_user, mock_request,
):
    scoped_course = SimpleNamespace(id=course.id, course_uuid=course.course_uuid, name=course.name)
    with patch(
        "src.services.homework.projections.get_courses_orgslug",
        new_callable=AsyncMock,
        return_value=[scoped_course],
    ):
        result = await get_assignment_home_summary(
            mock_request, org.slug, regular_user, db
        )

    assert len(result) == 1
    assert result[0]["assignment_uuid"] == assignment.assignment_uuid
    assert result[0]["course_name"] == course.name
    assert result[0]["chapter_name"] == chapter.name
    assert result[0]["activity_uuid"] == activity.activity_uuid
    assert result[0]["submission"]["submission_status"] == "GRADED"
    assert result[0]["submission"]["grade_display"]["display_grade"] == "85/100"
    assert result[0]["submission"]["overall_feedback"] == "Good work"


@pytest.mark.asyncio
async def test_student_summary_empty_state(db, org, regular_user, mock_request):
    with patch(
        "src.services.homework.projections.get_courses_orgslug",
        new_callable=AsyncMock,
        return_value=[],
    ):
        assert await get_assignment_home_summary(
            mock_request, org.slug, regular_user, db
        ) == []


@pytest.mark.asyncio
async def test_review_queue_is_admin_scoped_and_students_are_denied(
    db, org, course, assignment, user_submission, admin_user, regular_user, mock_request,
):
    result = await get_assignment_review_queue(
        mock_request, org.slug, admin_user, db
    )
    assert len(result) == 1
    assert result[0]["assignment_title"] == assignment.title
    assert result[0]["student"]["id"] == regular_user.id
    assert result[0]["submission_status"] == "SUBMITTED"

    with pytest.raises(HTTPException) as error:
        await get_assignment_review_queue(
            mock_request, org.slug, regular_user, db
        )
    assert error.value.status_code == 403


@pytest.mark.asyncio
async def test_direct_uuid_does_not_reveal_draft_to_student(
    db, assignment, regular_user, mock_request,
):
    assignment.published = False
    db.add(assignment)
    await db.commit()
    with patch(
        "src.services.courses.activities.assignments.check_resource_access",
        new_callable=AsyncMock,
    ), patch(
        "src.services.courses.activities.assignments.authorization_verify_based_on_roles",
        new_callable=AsyncMock,
        return_value=False,
    ):
        with pytest.raises(HTTPException) as error:
            await read_assignment(
                mock_request, assignment.assignment_uuid, regular_user, db
            )
    assert error.value.status_code == 404
