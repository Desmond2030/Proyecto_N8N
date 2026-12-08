"""Password hashing (client salt + server PBKDF2), token signing, CSRF protection, rate limiting, and security headers."""

from __future__ import annotations

from collections import defaultdict, deque
import hashlib
import hmac
import re
import secrets
import time
from urllib.parse import urlparse

from fastapi import HTTPException, Request, status
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .config import Settings

PBKDF2_ITERATIONS = 310_000
CLIENT_PBKDF2_ITERATIONS = 150_000
CLIENT_HASH_RE = re.compile(r"^pbkdf2_sha256\$150000\$([0-9a-f]{32})\$([0-9a-f]{64})$")


def derive_client_salt(email: str, secret: str) -> str:
    """Derive a deterministic 128-bit hex salt per email without revealing whether the account exists."""
    normalized = email.strip().lower()
    digest = hmac.new(
        secret.encode("utf-8"),
        f"fe-client-salt::v1::{normalized}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return digest[:32]


def validate_client_password_hash(password_hash: str, client_salt: str) -> str:
    """Ensure the client transmitted a valid salted PBKDF2-SHA256 hash rather than a plaintext password."""
    cleaned_hash = (password_hash or "").strip().lower()
    cleaned_salt = (client_salt or "").strip().lower()
    match = CLIENT_HASH_RE.match(cleaned_hash)
    if not match or not hmac.compare_digest(match.group(1), cleaned_salt):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de credencial inválido: la contraseña debe enviarse cifrada con hash y salt.",
        )
    return cleaned_hash


def hash_password(client_password_hash: str) -> str:
    """Apply a second server-side PBKDF2-HMAC-SHA256 layer with a fresh 16-byte random salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", client_password_hash.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(client_password_hash: str, stored_hash: str) -> bool:
    """Verify a client-hashed credential against the stored double-hashed PBKDF2 digest."""
    try:
        scheme, iters_str, salt_hex, digest_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        iters = int(iters_str)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except (ValueError, TypeError):
        return False
    actual = hashlib.pbkdf2_hmac("sha256", client_password_hash.encode("utf-8"), salt, iters)
    return hmac.compare_digest(actual, expected)


def generate_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), token.encode("utf-8"), hashlib.sha256).hexdigest()


class RateLimiter:
    """Simple sliding-window rate limiter per client key."""

    def __init__(self, max_requests: int = 30, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Demasiadas solicitudes seguidas. Espera unos segundos e inténtalo de nuevo.",
            )
        bucket.append(now)


def verify_csrf(request: Request, settings: Settings) -> None:
    """Protect cookie-authenticated mutating API endpoints against CSRF."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    if request.headers.get("X-Requested-With", "").lower() != "fetch":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Encabezado de seguridad requerido para esta acción.",
        )
    origin = request.headers.get("Origin")
    if origin:
        cleaned = origin.strip().rstrip("/")
        req_host = request.headers.get("Host", "").strip()
        parsed_origin = urlparse(cleaned)
        same_host = bool(req_host and parsed_origin.netloc == req_host)
        if not same_host and cleaned not in settings.allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Origen de solicitud no permitido.",
            )


CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data: blob: https://tile.openstreetmap.org; "
    "media-src 'self' blob:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "object-src 'none'"
)


class SecurityHeadersMiddleware:
    """Pure ASGI middleware attaching strict defensive headers to every HTTP response."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("Content-Security-Policy", CSP_POLICY)
                headers.setdefault("X-Content-Type-Options", "nosniff")
                headers.setdefault("X-Frame-Options", "DENY")
                headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
                headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self)")
                if path.startswith("/api/"):
                    headers.setdefault("Cache-Control", "no-store")
            await send(message)

        await self.app(scope, receive, send_with_headers)
