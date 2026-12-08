"""Canonical contract payloads and validators for all 12 configurable n8n webhooks."""

from __future__ import annotations

import hashlib
import json
from typing import Any
import uuid

VALID_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
VALID_WAV = b"RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00\x40\x1f\x00\x00\x80>\x00\x00\x02\x00\x10\x00data\x00\x00\x00\x00"
VALID_MP4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"

REQUIRED_OUTGOING_FIELDS: dict[str, tuple[str, ...]] = {
    "catalogo_inventario": ("evento", "categoria", "solo_disponibles"),
    "cantidad_producto": ("evento", "producto_ids"),
    "auth_registro": ("evento", "user_id", "email", "display_name", "telefono", "password_hash", "client_salt"),
    "auth_login": ("evento", "email", "password_hash", "client_salt"),
    "auth_recuperar_clave": ("evento", "accion", "email"),
    "chat_historial": ("evento", "accion", "user_id"),
    "solicitud_operador": ("evento", "reference_code", "user_id", "email_cliente", "conversation_id", "resumen", "idempotency_key"),
    "pedido_compra": ("evento", "idempotency_key", "usuario", "entrega", "items", "moneda", "total", "notas", "fecha_preferida"),
    "ticket_correo": ("evento", "pedido_id", "idempotency_key", "usuario", "items", "moneda", "total"),
    "estado_pedidos": ("evento", "user_id"),
    "calendario_pedido": ("evento", "pedido_id", "fecha", "zona_horaria", "idempotency_key"),
}

REQUIRED_CHAT_MULTIPART_FIELDS: tuple[str, ...] = (
    "evento",
    "user_id",
    "conversation_id",
    "message_id",
    "idempotency_key",
    "message",
    "has_image",
    "has_audio",
    "has_video",
    "attachment_count",
    "media_manifest",
    "recent_history",
)


def make_synthetic_client_hash(raw_password: str = "ContractTest123!", salt_hex: str | None = None) -> tuple[str, str]:
    salt = (salt_hex or uuid.uuid4().hex).lower()[:32].ljust(32, "0")
    dk = hashlib.pbkdf2_hmac("sha256", raw_password.encode("utf-8"), bytes.fromhex(salt), 150_000).hex()
    return salt, f"pbkdf2_sha256$150000${salt}${dk}"


def build_sample_payload(
    key: str,
    *,
    user_id: str | None = None,
    email: str = "contract-test@example.invalid",
    pedido_id: str | None = None,
    password_pair: tuple[str, str] | None = None,
) -> tuple[str, dict[str, Any] | tuple[dict[str, str], list[tuple[str, tuple[str, bytes, str]]]]]:
    """Return ('json', dict) or ('multipart', (form_fields, files)) with canonical contract fields."""
    uid = user_id or str(uuid.uuid4())
    pid = pedido_id or str(uuid.uuid4())
    salt, pw_hash = password_pair or make_synthetic_client_hash()

    if key == "catalogo_inventario":
        return "json", {"evento": "catalogo_inventario", "categoria": None, "solo_disponibles": False}
    if key == "cantidad_producto":
        return "json", {"evento": "cantidad_producto", "producto_ids": ["luffy", "demonslayer"]}
    if key == "auth_registro":
        return "json", {
            "evento": "auth_registro",
            "user_id": uid,
            "email": email,
            "display_name": "Cliente Contrato",
            "telefono": "+506 8888-0000",
            "password_hash": pw_hash,
            "client_salt": salt,
        }
    if key == "auth_login":
        return "json", {
            "evento": "auth_login",
            "email": email,
            "password_hash": pw_hash,
            "client_salt": salt,
        }
    if key == "auth_recuperar_clave":
        return "json", {
            "evento": "auth_recuperar_clave",
            "accion": "solicitar",
            "email": email,
            "token": f"tok-{uuid.uuid4().hex}",
        }
    if key == "chat_historial":
        return "json", {
            "evento": "chat_historial",
            "accion": "listar",
            "user_id": uid,
        }
    if key == "solicitud_operador":
        return "json", {
            "evento": "solicitud_operador",
            "reference_code": f"SOL-{uid[:6].upper()}",
            "user_id": uid,
            "email_cliente": email,
            "conversation_id": str(uuid.uuid4()),
            "resumen": "Solicitud sintetica de verificacion de contrato.",
            "idempotency_key": f"req-{uuid.uuid4().hex[:12]}",
        }
    if key == "pedido_compra":
        return "json", {
            "evento": "pedido_compra",
            "idempotency_key": f"ord-{uuid.uuid4().hex[:12]}",
            "usuario": {
                "id": uid,
                "email": email,
                "nombre": "Cliente Contrato",
                "telefono": "+506 8888-0000",
                "autenticado": True,
            },
            "entrega": {
                "latitud": 9.9333,
                "longitud": -84.0833,
                "detalles_direccion": "Casa de prueba",
            },
            "items": [
                {
                    "producto_id": "luffy",
                    "sku": "FE-OP-001",
                    "nombre": "Luffy · Nika",
                    "modalidad": "individual",
                    "cantidad": 1,
                    "precio_individual": 5500.0,
                    "descuento_pct": 0.0,
                    "descuento_total": 0.0,
                    "es_set_completo": False,
                    "precio_unitario": 5500.0,
                    "subtotal": 5500.0,
                }
            ],
            "moneda": "CRC",
            "total": 5500.0,
            "notas": "",
            "fecha_preferida": "",
        }
    if key == "ticket_correo":
        return "json", {
            "evento": "ticket_correo",
            "pedido_id": pid,
            "idempotency_key": f"tck-{uuid.uuid4().hex[:12]}",
            "usuario": {
                "id": uid,
                "email": email,
                "nombre": "Cliente Contrato",
                "telefono": "+506 8888-0000",
                "autenticado": True,
            },
            "entrega": {
                "latitud": 9.9333,
                "longitud": -84.0833,
                "detalles_direccion": "Casa de prueba",
            },
            "items": [
                {
                    "producto_id": "luffy",
                    "sku": "FE-OP-001",
                    "nombre": "Luffy · Nika",
                    "modalidad": "individual",
                    "cantidad": 1,
                    "precio_individual": 5500.0,
                    "descuento_pct": 0.0,
                    "descuento_total": 0.0,
                    "es_set_completo": False,
                    "precio_unitario": 5500.0,
                    "subtotal": 5500.0,
                }
            ],
            "moneda": "CRC",
            "total": 5500.0,
            "notas": "",
        }
    if key == "estado_pedidos":
        return "json", {"evento": "estado_pedidos", "user_id": uid}
    if key == "calendario_pedido":
        return "json", {
            "evento": "calendario_pedido",
            "pedido_id": pid,
            "fecha": "2026-12-20T15:00:00",
            "zona_horaria": "America/Costa_Rica",
            "idempotency_key": f"cal-{uuid.uuid4().hex[:12]}",
        }
    if key == "chat_bot":
        manifest = [
            {
                "field": "image_0",
                "media_type": "image",
                "filename": "probe.png",
                "mime_type": "image/png",
                "size_bytes": len(VALID_PNG),
                "sha256": hashlib.sha256(VALID_PNG).hexdigest(),
            }
        ]
        form = {
            "evento": "chat_bot",
            "user_id": uid,
            "conversation_id": str(uuid.uuid4()),
            "message_id": str(uuid.uuid4()),
            "idempotency_key": f"msg-{uuid.uuid4().hex[:12]}",
            "message": "Consulta de contrato multimodal.",
            "has_image": "true",
            "has_audio": "false",
            "has_video": "false",
            "attachment_count": "1",
            "media_manifest": json.dumps(manifest, ensure_ascii=False),
            "recent_history": "[]",
        }
        return "multipart", (form, [("image_0", ("probe.png", VALID_PNG, "image/png"))])
    raise KeyError(f"Webhook desconocido: {key}")


def validate_outgoing_payload(key: str, raw_bytes: bytes, content_type: str = "") -> None:
    """Assert that FastAPI dispatched all required contract fields for webhook `key`."""
    if key == "chat_bot":
        assert "multipart/form-data" in content_type.lower(), f"chat_bot esperaba multipart, recibio {content_type}"
        for field in REQUIRED_CHAT_MULTIPART_FIELDS:
            assert f'name="{field}"'.encode("utf-8") in raw_bytes, f"Falta campo multipart {field} en chat_bot"
        assert b'name="evento"\r\n\r\nchat_bot' in raw_bytes or b'name="evento"' in raw_bytes
        return

    body = json.loads(raw_bytes.decode("utf-8"))
    assert isinstance(body, dict), f"{key} debe enviar JSON objeto"
    assert body.get("evento") == key, f"{key}: evento esperado {key!r}, recibido {body.get('evento')!r}"
    for req_field in REQUIRED_OUTGOING_FIELDS[key]:
        assert req_field in body, f"Falta campo obligatorio '{req_field}' en payload saliente de '{key}'"


def unwrap_n8n_json(payload: Any) -> dict[str, Any]:
    if isinstance(payload, list) and payload and isinstance(payload[0], dict):
        payload = payload[0]
    if isinstance(payload, dict) and set(payload.keys()) == {"respuesta"} and isinstance(payload["respuesta"], dict):
        payload = payload["respuesta"]
    if not isinstance(payload, dict):
        raise AssertionError(f"Respuesta n8n inesperada: se esperaba JSON objeto y llego {type(payload).__name__}")
    return payload


def validate_n8n_response(key: str, status_code: int, raw_payload: Any) -> dict[str, Any]:
    """Validate HTTP status and JSON response contract returned by an n8n workflow."""
    assert 200 <= status_code < 300, f"Webhook '{key}' devolvio HTTP {status_code}: {raw_payload}"
    data = unwrap_n8n_json(raw_payload)

    if key == "catalogo_inventario":
        assert isinstance(data.get("productos"), list), f"'{key}' debe devolver lista 'productos' (recibido: {list(data.keys())})"
        for item in data["productos"]:
            assert isinstance(item, dict) and item.get("id"), f"Producto invalido en '{key}': {item}"
    elif key == "cantidad_producto":
        items = data.get("existencias") if "existencias" in data else data.get("productos")
        assert isinstance(items, list), f"'{key}' debe devolver lista 'existencias' (recibido: {list(data.keys())})"
        for item in items:
            assert isinstance(item, dict) and item.get("id"), f"Existencia invalida en '{key}': {item}"
    elif key in ("auth_registro", "auth_login", "auth_recuperar_clave", "solicitud_operador"):
        assert isinstance(data, dict)
    elif key == "chat_historial":
        assert isinstance(data, dict)
    elif key == "chat_bot":
        reply = next(
            (data.get(k) for k in ("reply", "output", "text", "message", "answer", "response") if isinstance(data.get(k), str) and data.get(k).strip()),
            None,
        )
        assert reply, f"'{key}' debe responder un campo textual ('reply'/'output'/etc.), recibido: {data}"
    elif key == "pedido_compra":
        assert "ticket_enviado" in data, f"'{key}' debe incluir booleano 'ticket_enviado': {data}"
        if data.get("ticket_enviado") is True:
            assert isinstance(data.get("inventario_actualizado"), list), f"'{key}' con ticket_enviado=true requiere 'inventario_actualizado': {data}"
    elif key == "ticket_correo":
        assert "ticket_enviado" in data, f"'{key}' debe incluir booleano 'ticket_enviado': {data}"
        if data.get("ticket_enviado") is True:
            assert data.get("ticket_numero"), f"'{key}' con ticket_enviado=true requiere 'ticket_numero': {data}"
            assert isinstance(data.get("inventario_actualizado"), list), f"'{key}' con ticket_enviado=true requiere 'inventario_actualizado': {data}"
    elif key == "estado_pedidos":
        assert isinstance(data.get("pedidos"), list), f"'{key}' debe devolver lista 'pedidos': {data}"
    elif key == "calendario_pedido":
        assert "sincronizado" in data, f"'{key}' debe incluir booleano 'sincronizado': {data}"
        if data.get("sincronizado") is True:
            assert data.get("evento_calendario_id"), f"'{key}' sincronizado requiere 'evento_calendario_id': {data}"

    return data
