"""HTTP boundary for Mentora's course-scoped live schedule and classroom."""

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from src.core.events.database import get_db_session
from src.db.live_learning import (
    LiveAttendanceRead,
    LiveAttendanceSelfRead,
    LiveRecordingRead,
    LiveKitWebhookResponse,
    LiveSessionCreate,
    LiveSessionJoinResponse,
    LiveSessionRead,
)
from src.security.api_token_utils import get_authenticated_non_api_token_user
from src.services.live_learning.attendance import (
    get_attendance_roster,
    get_own_attendance,
    process_livekit_event,
)
from src.services.live_learning.recordings import (
    EGRESS_EVENTS,
    list_recordings,
    process_recording_event,
    start_recording,
    stop_recording,
)
from src.services.live_learning.livekit import LiveKitConfigurationError, LiveKitService
from src.services.live_learning.live_sessions import (
    create_live_session,
    end_live_session,
    get_live_session,
    join_live_session,
    list_course_live_sessions,
    list_live_session_agenda,
    start_live_session,
)

router = APIRouter()


@router.post("/webhooks/livekit", response_model=LiveKitWebhookResponse)
async def api_receive_livekit_webhook(request: Request, db_session=Depends(get_db_session)):
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    authorization = request.headers.get("authorization", "").strip()
    if content_type != "application/webhook+json":
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported webhook content type")
    if not authorization:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing webhook authorization")
    raw_body = await request.body()
    try:
        event = LiveKitService().receive_webhook(raw_body, authorization)
    except LiveKitConfigurationError:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="LiveKit webhook is not configured")
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid LiveKit webhook")
    result = (
        await process_recording_event(event, db_session)
        if str(getattr(event, "event", "")) in EGRESS_EVENTS
        else await process_livekit_event(event, db_session)
    )
    return LiveKitWebhookResponse(status=result)


@router.get("/agenda/{org_slug}", response_model=list[LiveSessionRead])
async def api_list_live_session_agenda(
    request: Request,
    org_slug: str,
    timing: Literal["upcoming", "past", "all"] = Query(default="upcoming"),
    from_at: datetime | None = Query(default=None),
    to_at: datetime | None = Query(default=None),
    course_uuid: str | None = Query(default=None),
    current_user=Depends(get_authenticated_non_api_token_user),
    db_session=Depends(get_db_session),
):
    return await list_live_session_agenda(
        request,
        org_slug,
        current_user,
        db_session,
        timing=timing,
        from_at=from_at,
        to_at=to_at,
        course_uuid=course_uuid,
    )


@router.get("/course/{course_uuid}", response_model=list[LiveSessionRead])
async def api_list_course_live_sessions(request: Request, course_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await list_course_live_sessions(request, course_uuid, current_user, db_session)


@router.post("/course/{course_uuid}", response_model=LiveSessionRead)
async def api_create_live_session(request: Request, course_uuid: str, payload: LiveSessionCreate, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await create_live_session(request, course_uuid, payload, current_user, db_session)


@router.get("/{session_uuid}", response_model=LiveSessionRead)
async def api_get_live_session(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await get_live_session(request, session_uuid, current_user, db_session)


@router.post("/{session_uuid}/start", response_model=LiveSessionRead)
async def api_start_live_session(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await start_live_session(request, session_uuid, current_user, db_session)


@router.post("/{session_uuid}/end", response_model=LiveSessionRead)
async def api_end_live_session(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await end_live_session(request, session_uuid, current_user, db_session)


@router.post("/{session_uuid}/join", response_model=LiveSessionJoinResponse)
async def api_join_live_session(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await join_live_session(request, session_uuid, current_user, db_session)


@router.get("/{session_uuid}/recordings", response_model=list[LiveRecordingRead])
async def api_list_recordings(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await list_recordings(request, session_uuid, current_user, db_session)


@router.post("/{session_uuid}/recordings", response_model=LiveRecordingRead)
async def api_start_recording(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await start_recording(request, session_uuid, current_user, db_session)


@router.post("/{session_uuid}/recordings/stop", response_model=LiveRecordingRead)
async def api_stop_recording(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await stop_recording(request, session_uuid, current_user, db_session)


@router.get("/{session_uuid}/attendance/me", response_model=LiveAttendanceSelfRead)
async def api_get_own_attendance(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await get_own_attendance(request, session_uuid, current_user, db_session)


@router.get("/{session_uuid}/attendance", response_model=list[LiveAttendanceRead])
async def api_get_attendance_roster(request: Request, session_uuid: str, current_user=Depends(get_authenticated_non_api_token_user), db_session=Depends(get_db_session)):
    return await get_attendance_roster(request, session_uuid, current_user, db_session)
