"""Server-side client for all 12 configurable n8n webhooks in UI/api/webhooks.json."""

from __future__ import annotations

from dataclasses import dataclass
import json
from typing import Any

import httpx

from .config import Settings
from .media import ValidatedMedia


@dataclass(slots=True)
class N8NChatResult:
    status: str  # 'ok' | 'webhook_not_configured' | 'webhook_timeout' | 'webhook_error'
    reply: str | None
    sources: list[dict[str, str]]
    detail: str = ""
    sentimiento: str | None = None


@dataclass(slots=True)
class N8NJsonResult:
    status: str  # 'ok' | 'webhook_not_configured' | 'webhook_timeout' | 'webhook_error'
    data: dict[str, Any]
    detail: str = ""


def _safe_parse_json(resp: httpx.Response) -> tuple[bool, Any]:
    """Parse HTTP JSON payload without raising JSONDecodeError on empty or malformed webhook bodies."""
    if not resp.content or not resp.content.strip():
        return False, None
    try:
        return True, resp.json()
    except ValueError:
        return False, None


def _try_parse_json_object(raw_text: str) -> dict[str, Any] | None:
    """Parse an optional JSON object or fenced ```json block returned by an n8n AI Agent."""
    candidate = raw_text.strip()
    if candidate.startswith("```"):
        lines = candidate.splitlines()
        if len(lines) >= 2 and lines[-1].strip().startswith("```"):
            candidate = "\n".join(lines[1:-1]).strip()
    if not (candidate.startswith("{") and candidate.endswith("}")):
        return None
    try:
        parsed = json.loads(candidate)
    except ValueError:
        return None
    return parsed if isinstance(parsed, dict) else None


def _unwrap_chat_payload(payload: Any) -> Any:
    """Unwrap list wrappers, n8n 'respuesta'/'output' envelopes, and JSON-stringified agent outputs."""
    current = payload
    for _ in range(4):
        if isinstance(current, list) and current:
            current = current[0]
            continue
        if isinstance(current, str):
            parsed = _try_parse_json_object(current)
            if parsed is not None:
                current = parsed
                continue
        if isinstance(current, dict):
            if set(current.keys()) == {"respuesta"} and isinstance(current["respuesta"], (dict, str)):
                current = current["respuesta"]
                continue
            if "output" in current and isinstance(current["output"], dict):
                current = current["output"]
                continue
            if "output" in current and isinstance(current["output"], str):
                parsed = _try_parse_json_object(current["output"])
                if parsed is not None and (
                    "sentimiento" in parsed
                    or "sentiment" in parsed
                    or any(k in parsed for k in ("reply", "respuesta", "message", "text", "output"))
                ):
                    current = parsed
                    continue
        break
    return current


def _extract_chat_response(payload: Any) -> tuple[str | None, list[dict[str, str]], str | None]:
    payload = _unwrap_chat_payload(payload)
    if isinstance(payload, dict):
        sentimiento: str | None = None
        raw_sentimiento = payload.get("sentimiento") or payload.get("sentiment")
        if isinstance(raw_sentimiento, str) and raw_sentimiento.strip():
            sentimiento = raw_sentimiento.strip().lower()

        reply = None
        for key in ("reply", "respuesta", "output", "text", "message", "answer", "response"):
            val = payload.get(key)
            if isinstance(val, str) and val.strip():
                nested = _try_parse_json_object(val)
                if nested is not None:
                    nested_reply, nested_sources, nested_sent = _extract_chat_response(nested)
                    return nested_reply, nested_sources, nested_sent or sentimiento
                reply = val.strip()
                break
        raw_sources = payload.get("sources") or payload.get("fuentes") or []
        sources: list[dict[str, str]] = []
        if isinstance(raw_sources, list):
            for item in raw_sources[:8]:
                if isinstance(item, str) and item.strip():
                    sources.append({"title": item.strip(), "reference": ""})
                elif isinstance(item, dict):
                    title = str(item.get("title") or item.get("titulo") or item.get("name") or "").strip()
                    ref = str(item.get("reference") or item.get("url") or item.get("source") or "").strip()
                    if title or ref:
                        sources.append({"title": title or ref, "reference": ref})
        return reply, sources, sentimiento
    if isinstance(payload, str) and payload.strip():
        return payload.strip(), [], None
    return None, [], None


def _extract_reply_and_sources(payload: Any) -> tuple[str | None, list[dict[str, str]]]:
    reply, sources, _ = _extract_chat_response(payload)
    return reply, sources


async def _post_json_webhook(
    settings: Settings,
    key: str,
    payload: dict[str, Any],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    url = settings.webhook_url(key)
    if not url:
        return N8NJsonResult(
            status="webhook_not_configured",
            data={},
            detail=f"Webhook '{key}' no configurado en UI/api/webhooks.json.",
        )

    headers = {"Content-Type": "application/json"}
    if settings.n8n_webhook_secret:
        headers[settings.n8n_webhook_header_name] = settings.n8n_webhook_secret

    try:
        async with httpx.AsyncClient(
            timeout=settings.n8n_timeout_seconds,
            transport=transport,
            follow_redirects=False,
        ) as client:
            resp = await client.post(url, json=payload, headers=headers)
        if resp.status_code >= 400:
            return N8NJsonResult(
                status="webhook_error",
                data={},
                detail=f"El flujo '{key}' de n8n devolvió estado HTTP {resp.status_code}.",
            )
        ctype = resp.headers.get("content-type", "").lower()
        if "application/json" in ctype:
            ok_json, raw = _safe_parse_json(resp)
            if ok_json:
                if isinstance(raw, list) and raw and isinstance(raw[0], dict):
                    raw = raw[0]
                if isinstance(raw, dict) and set(raw.keys()) == {"respuesta"} and isinstance(raw["respuesta"], dict):
                    raw = raw["respuesta"]
                if isinstance(raw, dict):
                    return N8NJsonResult(status="ok", data=raw)
        return N8NJsonResult(status="ok", data={"mensaje": resp.text.strip()})
    except httpx.TimeoutException:
        return N8NJsonResult(
            status="webhook_timeout",
            data={},
            detail=f"Tiempo de espera agotado al consultar el flujo '{key}' de n8n.",
        )
    except httpx.HTTPError:
        return N8NJsonResult(
            status="webhook_error",
            data={},
            detail=f"No fue posible conectar con el flujo '{key}' de n8n.",
        )


async def fetch_catalog_from_n8n(
    settings: Settings,
    *,
    categoria: str | None = None,
    solo_disponibles: bool = False,
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    return await _post_json_webhook(
        settings,
        "catalogo_inventario",
        {
            "evento": "catalogo_inventario",
            "categoria": categoria,
            "solo_disponibles": solo_disponibles,
        },
        transport=transport,
    )


async def check_stock_from_n8n(
    settings: Settings,
    *,
    producto_ids: list[str],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    return await _post_json_webhook(
        settings,
        "cantidad_producto",
        {
            "evento": "cantidad_producto",
            "producto_ids": producto_ids,
        },
        transport=transport,
    )


async def forward_auth_to_n8n(
    settings: Settings,
    key: str,
    payload: dict[str, Any],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    return await _post_json_webhook(settings, key, payload, transport=transport)


async def forward_chat_to_n8n(
    settings: Settings,
    *,
    user_id: str,
    conversation_id: str,
    message_id: str,
    idempotency_key: str,
    message_text: str,
    attachments: list[ValidatedMedia],
    recent_history: list[dict[str, str]],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NChatResult:
    """Forward text + categorized binary media (image_*, audio_*, video_*) to chat_bot webhook."""
    chat_url = settings.webhook_url("chat_bot")
    if not chat_url:
        return N8NChatResult(
            status="webhook_not_configured",
            reply=None,
            sources=[],
            detail="Webhook 'chat_bot' no configurado en UI/api/webhooks.json.",
        )

    counters = {"image": 0, "audio": 0, "video": 0}
    manifest: list[dict[str, Any]] = []
    files: list[tuple[str, tuple[str, bytes, str]]] = []

    for media in attachments:
        idx = counters[media.media_type]
        counters[media.media_type] += 1
        field_name = f"{media.media_type}_{idx}"
        manifest.append(
            {
                "field": field_name,
                "media_type": media.media_type,
                "filename": media.original_name,
                "mime_type": media.mime_type,
                "size_bytes": media.size_bytes,
                "sha256": media.sha256,
            }
        )
        files.append((field_name, (media.original_name, media.data, media.mime_type)))

    form_data = {
        "evento": "chat_bot",
        "user_id": user_id,
        "conversation_id": conversation_id,
        "message_id": message_id,
        "idempotency_key": idempotency_key,
        "message": message_text,
        "has_image": str(counters["image"] > 0).lower(),
        "has_audio": str(counters["audio"] > 0).lower(),
        "has_video": str(counters["video"] > 0).lower(),
        "attachment_count": str(len(attachments)),
        "media_manifest": json.dumps(manifest, ensure_ascii=False),
        "recent_history": json.dumps(recent_history[-8:], ensure_ascii=False),
    }

    headers: dict[str, str] = {}
    if settings.n8n_webhook_secret:
        headers[settings.n8n_webhook_header_name] = settings.n8n_webhook_secret

    try:
        async with httpx.AsyncClient(
            timeout=settings.n8n_timeout_seconds,
            transport=transport,
            follow_redirects=False,
        ) as client:
            if files:
                resp = await client.post(chat_url, data=form_data, files=files, headers=headers)
            else:
                resp = await client.post(chat_url, data=form_data, headers=headers)
        if resp.status_code >= 400:
            return N8NChatResult(
                status="webhook_error",
                reply=None,
                sources=[],
                detail=f"El flujo 'chat_bot' de n8n devolvió estado HTTP {resp.status_code}.",
            )
        ctype = resp.headers.get("content-type", "").lower()
        if "application/json" in ctype:
            ok_json, raw_json = _safe_parse_json(resp)
            if not ok_json:
                return N8NChatResult(
                    status="webhook_error",
                    reply=None,
                    sources=[],
                    detail="El flujo 'chat_bot' de n8n devolvió respuesta vacía o JSON inválido. Verifica el nodo Respond to Webhook en n8n.",
                )
            reply, sources, sentimiento = _extract_chat_response(raw_json)
        else:
            raw_text = resp.text.strip()
            if not raw_text:
                return N8NChatResult(
                    status="webhook_error",
                    reply=None,
                    sources=[],
                    detail="El flujo 'chat_bot' de n8n devolvió respuesta vacía. Verifica el nodo Respond to Webhook en n8n.",
                )
            reply, sources, sentimiento = _extract_chat_response(raw_text)
        return N8NChatResult(status="ok", reply=reply, sources=sources, sentimiento=sentimiento)
    except httpx.TimeoutException:
        return N8NChatResult(
            status="webhook_timeout",
            reply=None,
            sources=[],
            detail="Tiempo de espera agotado al consultar el webhook 'chat_bot' de n8n.",
        )
    except httpx.HTTPError:
        return N8NChatResult(
            status="webhook_error",
            reply=None,
            sources=[],
            detail="No fue posible conectar con el webhook 'chat_bot' de n8n.",
        )


async def forward_operator_request_to_n8n(
    settings: Settings,
    *,
    reference_code: str,
    user_id: str,
    email_cliente: str,
    conversation_id: str,
    summary: str,
    idempotency_key: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> str:
    """Notify n8n of an operator-review request without attaching private media automatically."""
    res = await _post_json_webhook(
        settings,
        "solicitud_operador",
        {
            "evento": "solicitud_operador",
            "reference_code": reference_code,
            "user_id": user_id,
            "email_cliente": email_cliente,
            "conversation_id": conversation_id,
            "resumen": summary,
            "idempotency_key": idempotency_key,
        },
        transport=transport,
    )
    if res.status == "webhook_not_configured":
        return "omitido_sin_webhook"
    return "enviado" if res.status == "ok" else "error_temporal"


async def forward_order_to_n8n(
    settings: Settings,
    payload: dict[str, Any],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    """Send purchase payload to pedido_compra (which emits e-ticket email & returns updated stock)."""
    return await _post_json_webhook(settings, "pedido_compra", payload, transport=transport)


async def forward_orders_list_to_n8n(
    settings: Settings,
    user_id: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    return await _post_json_webhook(
        settings,
        "estado_pedidos",
        {"evento": "estado_pedidos", "user_id": user_id},
        transport=transport,
    )


async def forward_calendar_to_n8n(
    settings: Settings,
    payload: dict[str, Any],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    return await _post_json_webhook(settings, "calendario_pedido", payload, transport=transport)


async def forward_chat_history_to_n8n(
    settings: Settings,
    *,
    user_id: str,
    action: str = "listar",
    conversation_id: str | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    """Fetch or synchronize private conversation history via the chat_historial webhook."""
    payload: dict[str, Any] = {
        "evento": "chat_historial",
        "accion": action,
        "user_id": user_id,
    }
    if conversation_id:
        payload["conversation_id"] = conversation_id
    return await _post_json_webhook(settings, "chat_historial", payload, transport=transport)


async def forward_ticket_email_to_n8n(
    settings: Settings,
    payload: dict[str, Any],
    transport: httpx.AsyncBaseTransport | None = None,
) -> N8NJsonResult:
    """Trigger electronic ticket email generation via the ticket_correo webhook."""
    return await _post_json_webhook(settings, "ticket_correo", payload, transport=transport)
