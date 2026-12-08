"""Bounded streaming multipart/form-data and urlencoded parser using Python standard library."""

from __future__ import annotations

from dataclasses import dataclass
from email.parser import BytesParser
from email.policy import default as email_policy
from urllib.parse import parse_qs

from fastapi import HTTPException, Request, status


@dataclass(slots=True)
class UploadedPart:
    field_name: str
    filename: str
    content_type: str
    data: bytes


async def _read_bounded_body(request: Request, max_total_bytes: int) -> bytes:
    declared_len = request.headers.get("content-length")
    if declared_len and declared_len.isdigit() and int(declared_len) > max_total_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="El tamaño total de los archivos adjuntos supera el límite permitido.",
        )

    chunks: list[bytes] = []
    total = 0
    async for chunk in request.stream():
        total += len(chunk)
        if total > max_total_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="El tamaño total de los archivos adjuntos supera el límite permitido.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


async def parse_multipart_request(
    request: Request,
    max_total_bytes: int,
) -> tuple[dict[str, list[str]], list[UploadedPart]]:
    """Read and parse multipart/form-data or urlencoded forms safely with a strict total byte ceiling."""
    content_type = request.headers.get("content-type", "")
    lower_ct = content_type.lower()

    if "application/x-www-form-urlencoded" in lower_ct:
        raw_body = await _read_bounded_body(request, min(max_total_bytes, 256 * 1024))
        parsed = parse_qs(raw_body.decode("utf-8", errors="replace"), keep_blank_values=True)
        return parsed, []

    if "multipart/form-data" not in lower_ct or "boundary=" not in lower_ct:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La solicitud debe enviarse en formato multipart/form-data.",
        )

    raw_body = await _read_bounded_body(request, max_total_bytes)
    synthetic_headers = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin-1")
    message = BytesParser(policy=email_policy).parsebytes(synthetic_headers + raw_body)

    if not message.is_multipart():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cuerpo multipart inválido o incompleto.",
        )

    fields: dict[str, list[str]] = {}
    files: list[UploadedPart] = []

    for part in message.iter_parts():
        disp = part.get("Content-Disposition", "")
        if not disp:
            continue
        name = part.get_param("name", header="content-disposition")
        if not name:
            continue
        filename = part.get_filename()
        payload = part.get_payload(decode=True) or b""
        if filename is not None:
            files.append(
                UploadedPart(
                    field_name=str(name),
                    filename=str(filename),
                    content_type=(part.get_content_type() or "application/octet-stream").lower(),
                    data=payload,
                )
            )
        else:
            charset = part.get_content_charset() or "utf-8"
            fields.setdefault(str(name), []).append(payload.decode(charset, errors="replace"))

    return fields, files
