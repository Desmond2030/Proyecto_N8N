"""Magic-byte inspection, sanitization, and private storage for image/audio/video attachments."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
from pathlib import Path
import re
import uuid

from fastapi import HTTPException, status

from .config import Settings

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")
DANGEROUS_TEXT_PREFIXES = (b"<svg", b"<?xml", b"<!doctype", b"<html", b"<script", b"%pdf", b"mz")


@dataclass(slots=True)
class ValidatedMedia:
    media_type: str  # 'image' | 'audio' | 'video'
    original_name: str
    mime_type: str
    extension: str
    size_bytes: int
    sha256: str
    data: bytes


def sanitize_filename(filename: str) -> str:
    base = Path(filename or "archivo").name.strip()
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not cleaned:
        cleaned = "archivo"
    return cleaned[:96]


def _detect_magic_media(data: bytes, ext: str, declared_mime: str) -> tuple[str, str, str] | None:
    """Verify actual binary file signature; return (media_type, canonical_mime, safe_ext) or None."""
    head = data[:64]
    stripped = head.lstrip().lower()
    if any(stripped.startswith(prefix) for prefix in DANGEROUS_TEXT_PREFIXES):
        return None

    # Images
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ("image", "image/png", ".png")
    if data.startswith(b"\xff\xd8\xff"):
        return ("image", "image/jpeg", ".jpg")
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ("image", "image/webp", ".webp")
    if data.startswith((b"GIF87a", b"GIF89a")):
        return ("image", "image/gif", ".gif")

    # Audio
    if data.startswith(b"ID3") or (len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return ("audio", "audio/mpeg", ".mp3")
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return ("audio", "audio/wav", ".wav")
    if data.startswith(b"OggS"):
        return ("audio", "audio/ogg", ".ogg")
    if data.startswith(b"fLaC"):
        return ("audio", "audio/flac", ".flac")

    # ISO Base Media containers (MP4 / MOV / M4A)
    if len(data) >= 12 and data[4:8] == b"ftyp":
        brand = data[8:12]
        if brand == b"M4A " or (ext == ".m4a" or declared_mime.startswith("audio/")):
            return ("audio", "audio/mp4", ".m4a")
        if brand == b"qt  " or ext == ".mov":
            return ("video", "video/quicktime", ".mov")
        return ("video", "video/mp4", ".mp4")

    # Matroska / WebM (EBML header)
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        if declared_mime.startswith("audio/") or ext in {".weba"}:
            return ("audio", "audio/webm", ".weba")
        return ("video", "video/webm", ".webm")

    return None


def validate_media_upload(
    filename: str,
    declared_mime: str,
    data: bytes,
    settings: Settings,
) -> ValidatedMedia:
    """Validate uploaded bytes against supported image/audio/video signatures and size caps."""
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo adjunto está vacío.",
        )

    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    detected = _detect_magic_media(data, ext, (declared_mime or "").lower())
    if detected is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                f"Archivo '{safe_name}' rechazado: solo se admiten imágenes (PNG, JPG, WEBP, GIF), "
                "audio (MP3, WAV, OGG, FLAC, M4A, WEBA) y video (MP4, WEBM, MOV) auténticos."
            ),
        )

    media_type, canonical_mime, safe_ext = detected
    limits = {
        "image": settings.max_image_bytes,
        "audio": settings.max_audio_bytes,
        "video": settings.max_video_bytes,
    }
    max_allowed = limits[media_type]
    if len(data) > max_allowed:
        mb = max_allowed // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"El archivo '{safe_name}' ({media_type}) excede el máximo de {mb} MB.",
        )

    digest = hashlib.sha256(data).hexdigest()
    return ValidatedMedia(
        media_type=media_type,
        original_name=safe_name,
        mime_type=canonical_mime,
        extension=safe_ext,
        size_bytes=len(data),
        sha256=digest,
        data=data,
    )


def save_validated_media(media: ValidatedMedia, settings: Settings) -> tuple[str, str]:
    """Persist validated attachment outside web root using an unguessable UUID filename."""
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    attachment_id = uuid.uuid4().hex
    rel_name = f"{attachment_id}{media.extension}"
    dest = (settings.uploads_dir / rel_name).resolve()
    if dest.parent != settings.uploads_dir.resolve():
        raise ValueError("Invalid upload destination path")
    dest.write_bytes(media.data)
    return attachment_id, rel_name
