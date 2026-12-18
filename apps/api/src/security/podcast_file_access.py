"""Access gate for podcast episode files served from storage.

Ported from upstream LearnHouse a2558c55e. The previous gate let any member
of the org download episode files (and anyone at all once the podcast was
public), regardless of publication state or usergroup restrictions, and never
checked that the org/podcast/episode in the path belong together.
"""

from fastapi import HTTPException, Request
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.organizations import Organization
from src.db.podcasts.episodes import PodcastEpisode
from src.db.podcasts.podcasts import Podcast
from src.db.users import AnonymousUser, APITokenUser, PublicUser


async def verify_episode_file_access(
    org_uuid: str,
    podcast_uuid: str,
    episode_uuid: str,
    current_user: PublicUser | AnonymousUser | APITokenUser,
    db_session: AsyncSession,
    request: Request | None,
) -> None:
    """Gate a podcast episode file like the podcast read itself.

    The podcast must belong to ``org_uuid`` and the episode to the podcast
    (404 otherwise). The caller needs podcast READ (anonymous: public and
    published), and an unpublished podcast or episode is only served to
    someone who can edit the podcast.
    """
    from src.security.rbac import AccessAction, check_resource_access

    if request is None:
        # The RBAC checker caches decisions on request.state; internal callers
        # (and tests) may not have a request, so give it a throwaway one.
        request = Request({"type": "http", "method": "GET", "path": "/", "headers": []})

    row = (await db_session.execute(
        select(Podcast, Organization.org_uuid)
        .join(Organization, Organization.id == Podcast.org_id)  # type: ignore[arg-type]
        .where(Podcast.podcast_uuid == podcast_uuid)
    )).first()
    if not row or row[1] != org_uuid:
        raise HTTPException(status_code=404, detail="File not found")
    podcast = row[0]

    episode = (await db_session.execute(
        select(PodcastEpisode).where(
            PodcastEpisode.episode_uuid == episode_uuid,
            PodcastEpisode.podcast_id == podcast.id,
        )
    )).scalars().first()
    if not episode:
        raise HTTPException(status_code=404, detail="File not found")

    decision = await check_resource_access(
        request, db_session, current_user, podcast.podcast_uuid,
        AccessAction.READ, raise_on_deny=False,
    )
    if not decision.allowed:
        if isinstance(current_user, AnonymousUser):
            raise HTTPException(status_code=401, detail="Authentication required")
        raise HTTPException(status_code=403, detail="Access denied")

    if not (podcast.published and episode.published):
        can_edit = (await check_resource_access(
            request, db_session, current_user, podcast.podcast_uuid,
            AccessAction.UPDATE, raise_on_deny=False,
        )).allowed
        if not can_edit:
            raise HTTPException(status_code=404, detail="File not found")
