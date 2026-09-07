"""The single backend boundary for LiveKit credentials and token grants."""

from dataclasses import dataclass
from datetime import timedelta
import os

from livekit import api as livekit_api


TOKEN_TTL = timedelta(minutes=10)


class LiveKitConfigurationError(RuntimeError):
    """Raised when a deployment has not configured the server-side provider."""


@dataclass(frozen=True)
class LiveKitSettings:
    server_url: str
    api_key: str
    api_secret: str

    @classmethod
    def from_environment(cls) -> "LiveKitSettings":
        server_url = os.getenv("LIVEKIT_URL", "").strip().rstrip("/")
        api_key = os.getenv("LIVEKIT_API_KEY", "").strip()
        api_secret = os.getenv("LIVEKIT_API_SECRET", "").strip()
        if not (server_url and api_key and api_secret):
            raise LiveKitConfigurationError("LiveKit is not configured")
        if not server_url.startswith(("ws://", "wss://")):
            raise LiveKitConfigurationError("LiveKit URL must use ws:// or wss://")
        return cls(server_url=server_url, api_key=api_key, api_secret=api_secret)


@dataclass(frozen=True)
class EgressStorageSettings:
    endpoint: str
    bucket: str
    region: str
    access_key: str
    secret: str
    session_token: str
    force_path_style: bool

    @classmethod
    def from_environment(cls) -> "EgressStorageSettings":
        endpoint = os.getenv("LIVEKIT_EGRESS_S3_ENDPOINT", "").strip().rstrip("/")
        bucket = os.getenv("LEARNHOUSE_S3_API_BUCKET_NAME", "").strip()
        region = os.getenv("LEARNHOUSE_S3_API_REGION", "us-east-1").strip()
        access_key = os.getenv("AWS_ACCESS_KEY_ID", "").strip()
        secret = os.getenv("AWS_SECRET_ACCESS_KEY", "").strip()
        session_token = os.getenv("AWS_SESSION_TOKEN", "").strip()
        if not (endpoint and bucket and region and access_key and secret):
            raise LiveKitConfigurationError("Egress storage is not configured")
        return cls(
            endpoint=endpoint,
            bucket=bucket,
            region=region,
            access_key=access_key,
            secret=secret,
            session_token=session_token,
            force_path_style=os.getenv("LIVEKIT_EGRESS_S3_FORCE_PATH_STYLE", "false").lower()
            in {"1", "true", "yes"},
        )


class LiveKitService:
    """Issues narrow, short-lived classroom tokens after application authz."""

    def __init__(self, settings: LiveKitSettings | None = None):
        self.settings = settings or LiveKitSettings.from_environment()

    def create_join_token(
        self,
        *,
        room_name: str,
        participant_identity: str,
        display_name: str,
        is_instructor: bool,
    ) -> str:
        publish_sources = ["camera", "microphone"]
        if is_instructor:
            publish_sources.append("screen_share")
        grants = livekit_api.VideoGrants(
            room_join=True,
            room=room_name,
            can_publish=True,
            can_subscribe=True,
            can_publish_data=True,
            can_publish_sources=publish_sources,
            # Deliberately omit administration, recording, ingress and room creation.
            room_admin=False,
            room_create=False,
            room_record=False,
            ingress_admin=False,
        )
        return (
            livekit_api.AccessToken(self.settings.api_key, self.settings.api_secret)
            .with_identity(participant_identity)
            .with_name(display_name)
            .with_ttl(TOKEN_TTL)
            .with_grants(grants)
            .to_jwt()
        )

    def receive_webhook(self, raw_body: bytes, authorization: str):
        """Verify the exact HTTP payload with LiveKit's official receiver."""
        body = raw_body.decode("utf-8")
        verifier = livekit_api.TokenVerifier(self.settings.api_key, self.settings.api_secret)
        receiver = livekit_api.WebhookReceiver(verifier)
        return receiver.receive(body, authorization)

    async def start_room_recording(self, *, room_name: str, storage_key: str):
        """Start a 720p MP4 RoomComposite through the unified Egress API."""
        storage = EgressStorageSettings.from_environment()
        client = livekit_api.LiveKitAPI(
            url=self.settings.server_url,
            api_key=self.settings.api_key,
            api_secret=self.settings.api_secret,
        )
        try:
            return await client.egress.start_egress(
                livekit_api.StartEgressRequest(
                    room_name=room_name,
                    template=livekit_api.TemplateSource(layout="speaker"),
                    preset=livekit_api.H264_720P_30,
                    storage=livekit_api.StorageConfig(
                        s3=livekit_api.S3Upload(
                            access_key=storage.access_key,
                            secret=storage.secret,
                            session_token=storage.session_token,
                            region=storage.region,
                            endpoint=storage.endpoint,
                            bucket=storage.bucket,
                            force_path_style=storage.force_path_style,
                        )
                    ),
                    outputs=[
                        livekit_api.Output(
                            file=livekit_api.FileOutput(
                                file_type=livekit_api.MP4,
                                filepath=storage_key,
                            )
                        )
                    ],
                )
            )
        finally:
            await client.aclose()

    async def stop_recording(self, *, egress_id: str):
        client = livekit_api.LiveKitAPI(
            url=self.settings.server_url,
            api_key=self.settings.api_key,
            api_secret=self.settings.api_secret,
        )
        try:
            return await client.egress.stop_egress(
                livekit_api.StopEgressRequest(egress_id=egress_id)
            )
        finally:
            await client.aclose()
