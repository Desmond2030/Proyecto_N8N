"""Server-side configuration and webhook registry for the shared F&E Anime Figures FastAPI backend."""

from __future__ import annotations

from dataclasses import dataclass, field
import json
import os
from pathlib import Path
import secrets
from urllib.parse import urlparse

from dotenv import load_dotenv

API_DIR = Path(__file__).resolve().parent
WEB_DIR = API_DIR.parent / "web"

WEBHOOK_KEYS = (
    "catalogo_inventario",
    "cantidad_producto",
    "auth_registro",
    "auth_login",
    "auth_recuperar_clave",
    "chat_bot",
    "chat_historial",
    "solicitud_operador",
    "pedido_compra",
    "ticket_correo",
    "estado_pedidos",
    "calendario_pedido",
)


def _parse_bool(raw: str | None, default: bool = False) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _validate_webhook_url(raw: str, key: str = "webhook") -> str:
    url = (raw or "").strip()
    if not url:
        return ""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"El webhook '{key}' debe usar http:// o https:// con un host válido.")
    return url


def load_webhooks(webhooks_path: Path) -> dict[str, str]:
    """Load and validate webhook URLs from UI/api/webhooks.json."""
    result: dict[str, str] = {k: "" for k in WEBHOOK_KEYS}
    if webhooks_path.exists():
        raw_obj = json.loads(webhooks_path.read_text(encoding="utf-8"))
        if isinstance(raw_obj, dict):
            for key in WEBHOOK_KEYS:
                val = raw_obj.get(key, "")
                if isinstance(val, str):
                    result[key] = _validate_webhook_url(val, key=key)
    return result


def _load_or_create_secret(data_dir: Path, env_secret: str) -> str:
    cleaned = env_secret.strip()
    if len(cleaned) >= 24:
        return cleaned
    data_dir.mkdir(parents=True, exist_ok=True)
    secret_file = data_dir / ".session_secret"
    if secret_file.exists():
        existing = secret_file.read_text(encoding="utf-8").strip()
        if len(existing) >= 24:
            return existing
    generated = secrets.token_urlsafe(48)
    secret_file.write_text(generated, encoding="utf-8")
    return generated


@dataclass(slots=True)
class Settings:
    """Runtime settings loaded from environment variables, UI/api/.env, and UI/api/webhooks.json."""

    data_dir: Path = field(default_factory=lambda: API_DIR / ".data")
    web_dir: Path = field(default_factory=lambda: WEB_DIR)
    webhooks_path: Path = field(default_factory=lambda: API_DIR / "webhooks.json")
    webhooks: dict[str, str] = field(default_factory=lambda: {k: "" for k in WEBHOOK_KEYS})
    n8n_webhook_header_name: str = "X-Webhook-Secret"
    n8n_webhook_secret: str = ""
    n8n_timeout_seconds: float = 30.0
    session_secret: str = ""
    session_cookie_name: str = "fe_session"
    session_ttl_seconds: int = 7 * 86400
    cookie_secure: bool = False
    allowed_origins: tuple[str, ...] = (
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://127.0.0.1:8011",
        "http://localhost:8011",
    )
    max_image_bytes: int = 10 * 1024 * 1024
    max_audio_bytes: int = 25 * 1024 * 1024
    max_video_bytes: int = 50 * 1024 * 1024
    max_total_upload_bytes: int = 60 * 1024 * 1024
    max_files_per_message: int = 5
    expose_reset_token_for_local_dev: bool = False
    enable_api_docs: bool = False

    def __post_init__(self) -> None:
        merged = {k: "" for k in WEBHOOK_KEYS}
        for k, v in (self.webhooks or {}).items():
            if k in merged and isinstance(v, str):
                merged[k] = _validate_webhook_url(v, key=k)
        self.webhooks = merged

    def webhook_url(self, key: str) -> str:
        return self.webhooks.get(key, "").strip()

    def webhooks_configured_map(self) -> dict[str, bool]:
        return {k: bool(self.webhooks.get(k, "").strip()) for k in WEBHOOK_KEYS}

    @property
    def db_path(self) -> Path:
        return self.data_dir / "store.db"

    @property
    def uploads_dir(self) -> Path:
        return self.data_dir / "uploads"


def load_settings(env_file: Path | None = None) -> Settings:
    """Load Settings from UI/api/.env, process environment, and UI/api/webhooks.json."""
    target_env = env_file or (API_DIR / ".env")
    if target_env.exists():
        load_dotenv(target_env, override=False)

    data_dir = Path(os.getenv("FE_DATA_DIR", str(API_DIR / ".data"))).resolve()
    webhooks_path = Path(os.getenv("FE_WEBHOOKS_FILE", str(API_DIR / "webhooks.json"))).resolve()
    origins_raw = os.getenv(
        "FE_ALLOWED_ORIGINS",
        "http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:8011,http://localhost:8011",
    )
    origins = tuple(o.strip().rstrip("/") for o in origins_raw.split(",") if o.strip())

    webhooks_map = load_webhooks(webhooks_path)
    header_name = os.getenv("N8N_WEBHOOK_HEADER_NAME", "X-Webhook-Secret").strip() or "X-Webhook-Secret"

    return Settings(
        data_dir=data_dir,
        web_dir=WEB_DIR,
        webhooks_path=webhooks_path,
        webhooks=webhooks_map,
        n8n_webhook_header_name=header_name,
        n8n_webhook_secret=os.getenv("N8N_WEBHOOK_SECRET", "").strip(),
        n8n_timeout_seconds=max(3.0, float(os.getenv("N8N_TIMEOUT_SECONDS", "30"))),
        session_secret=_load_or_create_secret(data_dir, os.getenv("FE_SESSION_SECRET", "")),
        cookie_secure=_parse_bool(os.getenv("FE_COOKIE_SECURE"), default=False),
        allowed_origins=origins,
        max_image_bytes=int(os.getenv("FE_MAX_IMAGE_BYTES", str(10 * 1024 * 1024))),
        max_audio_bytes=int(os.getenv("FE_MAX_AUDIO_BYTES", str(25 * 1024 * 1024))),
        max_video_bytes=int(os.getenv("FE_MAX_VIDEO_BYTES", str(50 * 1024 * 1024))),
        max_total_upload_bytes=int(os.getenv("FE_MAX_TOTAL_UPLOAD_BYTES", str(60 * 1024 * 1024))),
        max_files_per_message=max(1, int(os.getenv("FE_MAX_FILES_PER_MESSAGE", "5"))),
        expose_reset_token_for_local_dev=_parse_bool(os.getenv("FE_LOCAL_DEV_RESET_PREVIEW"), default=False),
        enable_api_docs=_parse_bool(os.getenv("FE_ENABLE_API_DOCS"), default=False),
    )
