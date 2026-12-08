"""Automated security, client-salt PBKDF2, webhooks.json, inventory/ticket gating, and multimodal n8n tests."""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest import mock

from fastapi.testclient import TestClient
import httpx

from UI.api.config import WEBHOOK_KEYS, Settings, load_settings, load_webhooks
from UI.api.main import create_app
from UI.api.pricing import calculate_item_pricing
from UI.api.security import CLIENT_PBKDF2_ITERATIONS
from UI.api.tests.webhook_contracts import validate_n8n_response, validate_outgoing_payload

CSRF_HEADERS = {"X-Requested-With": "fetch"}
VALID_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
VALID_WAV = b"RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00\x40\x1f\x00\x00\x80>\x00\x00\x02\x00\x10\x00data\x00\x00\x00\x00"
VALID_MP4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"


def make_client_credentials(client: TestClient, email: str, raw_password: str) -> tuple[str, str]:
    """Fetch per-email client_salt and derive pbkdf2_sha256$150000$<salt>$<hex> as the browser does."""
    salt_resp = client.post("/api/auth/salt", headers=CSRF_HEADERS, json={"email": email})
    assert salt_resp.status_code == 200, salt_resp.text
    payload = salt_resp.json()
    client_salt = payload["client_salt"]
    iterations = int(payload["iterations"])
    assert iterations == CLIENT_PBKDF2_ITERATIONS
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        raw_password.encode("utf-8"),
        bytes.fromhex(client_salt),
        iterations,
    ).hex()
    return client_salt, f"pbkdf2_sha256${iterations}${client_salt}${dk}"


class ApiSecurityAndWebhookTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.data_dir = Path(self._tmp.name)
        self.captured_requests: list[httpx.Request] = []
        self.mock_mode = "ok"
        self.mock_catalog_stock = {"luffy": 3, "demonslayer": 0}
        self.mock_ticket_sent = True
        self.mock_after_purchase_stock = 0

        def handler(request: httpx.Request) -> httpx.Response:
            self.captured_requests.append(request)
            if self.mock_mode == "timeout":
                raise httpx.ReadTimeout("timeout", request=request)
            if self.mock_mode == "error":
                return httpx.Response(502, json={"error": "bad gateway"})
            if self.mock_mode == "empty_json":
                return httpx.Response(200, content=b"", headers={"Content-Type": "application/json"})

            path = request.url.path
            if path.endswith("/catalog"):
                return httpx.Response(
                    200,
                    json={
                        "ok": True,
                        "productos": [
                            {
                                "id": "luffy",
                                "sku": "FE-OP-001",
                                "precio": 5500,
                                "moneda": "CRC",
                                "stock": self.mock_catalog_stock["luffy"],
                            },
                            {
                                "id": "demonslayer",
                                "sku": "FE-DS-001",
                                "precio": 3500,
                                "moneda": "CRC",
                                "stock": self.mock_catalog_stock["demonslayer"],
                            },
                        ],
                    },
                )
            if path.endswith("/stock"):
                return httpx.Response(
                    200,
                    json={
                        "ok": True,
                        "existencias": [
                            {
                                "id": "demonslayer",
                                "sku": "FE-DS-001",
                                "precio": 3500,
                                "moneda": "CRC",
                                "stock": self.mock_catalog_stock["demonslayer"],
                            }
                        ],
                    },
                )
            if path.endswith("/orders"):
                if not self.mock_ticket_sent:
                    return httpx.Response(
                        200,
                        json={
                            "ok": False,
                            "pedido_id": "PED-PENDING",
                            "ticket_enviado": False,
                            "mensaje": "Ticket pendiente por SMTP.",
                        },
                    )
                return httpx.Response(
                    200,
                    json={
                        "ok": True,
                        "pedido_id": "PED-9001",
                        "estado": "completado",
                        "ticket_enviado": True,
                        "ticket_numero": "TCK-2026-9001",
                        "calendario_sincronizado": False,
                        "inventario_actualizado": [
                            {
                                "id": "luffy",
                                "sku": "FE-OP-001",
                                "precio": 5500,
                                "moneda": "CRC",
                                "stock": self.mock_after_purchase_stock,
                            }
                        ],
                        "mensaje": "Ticket enviado por correo y stock actualizado.",
                    },
                )
            if path.endswith("/calendar"):
                return httpx.Response(200, json={"ok": True, "sincronizado": True, "evento_calendario_id": "gcal-evt-1"})

            chat_payload = getattr(
                self,
                "mock_chat_json",
                {
                    "reply": "Recibimos tu imagen, audio y video correctamente.",
                    "sources": [{"title": "Guía de figuras", "reference": "catalogo-oficial"}],
                },
            )
            return httpx.Response(200, json=chat_payload)

        self.transport = httpx.MockTransport(handler)
        webhooks = {key: "" for key in WEBHOOK_KEYS}
        webhooks.update(
            {
                "catalogo_inventario": "https://n8n.example.invalid/webhook/catalog",
                "cantidad_producto": "https://n8n.example.invalid/webhook/stock",
                "chat_bot": "https://n8n.example.invalid/webhook/chat",
                "solicitud_operador": "https://n8n.example.invalid/webhook/operator",
                "pedido_compra": "https://n8n.example.invalid/webhook/orders",
                "calendario_pedido": "https://n8n.example.invalid/webhook/calendar",
            }
        )
        self.settings = Settings(
            data_dir=self.data_dir,
            web_dir=Path(__file__).resolve().parents[2] / "web",
            webhooks=webhooks,
            n8n_webhook_header_name="X-Webhook-Secret",
            n8n_webhook_secret="super-secret-value-1234",
            session_secret="test-session-secret-0123456789abcdef",
            expose_reset_token_for_local_dev=True,
        )
        self.app = create_app(settings=self.settings, n8n_transport=self.transport)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_webhooks_json_loading_and_repo_defaults(self) -> None:
        repo_webhooks_path = Path(__file__).resolve().parents[1] / "webhooks.json"
        self.assertTrue(repo_webhooks_path.exists())
        loaded = load_webhooks(repo_webhooks_path)
        self.assertEqual(set(loaded.keys()), set(WEBHOOK_KEYS))
        for val in loaded.values():
            self.assertIsInstance(val, str)

        custom_file = self.data_dir / "custom_webhooks.json"
        custom_file.write_text(
            json.dumps({"chat_bot": "https://n8n.example.invalid/hook", "pedido_compra": ""}),
            encoding="utf-8",
        )
        parsed = load_webhooks(custom_file)
        self.assertEqual(parsed["chat_bot"], "https://n8n.example.invalid/hook")
        self.assertEqual(parsed["pedido_compra"], "")

        bad_file = self.data_dir / "bad_webhooks.json"
        bad_file.write_text(json.dumps({"pedido_compra": "ftp://invalid.scheme"}), encoding="utf-8")
        with self.assertRaises(ValueError):
            load_webhooks(bad_file)

    def test_health_headers_and_sensitive_files_not_exposed(self) -> None:
        with TestClient(self.app) as client:
            resp = client.get("/api/health")
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"status": "ok"})
            self.assertNotIn("super-secret-value-1234", resp.text)
            self.assertNotIn("n8n.example.invalid", resp.text)
            self.assertIn("script-src 'self'", resp.headers["Content-Security-Policy"])
            self.assertEqual(
                resp.headers["Permissions-Policy"],
                "camera=(self), microphone=(self), geolocation=(self)",
            )
            self.assertEqual(resp.headers["X-Content-Type-Options"], "nosniff")
            self.assertEqual(resp.headers["X-Frame-Options"], "DENY")
            self.assertEqual(client.get("/media-capture.js").status_code, 200)

            for path in (
                "/api/docs",
                "/api/openapi.json",
                "/redoc",
                "/webhooks.json",
                "/UI/api/webhooks.json",
                "/DOCKER.md",
                "/Specs.md",
                "/README.md",
                "/conceptos/prompts.json",
                "/conceptos/temas/fuentes.json",
                "/.env",
                "/../api/config.py",
            ):
                r = client.get(path)
                self.assertEqual(r.status_code, 404, f"Expected 404 for {path}, got {r.status_code}")

            # Verify asistente.html keeps chat empty/hidden in initial HTML before login
            assist_html = client.get("/asistente.html")
            self.assertEqual(assist_html.status_code, 200)
            self.assertIn("?v=20261207-fix", assist_html.text)
            self.assertIn('id="chat-root"', assist_html.text)
            self.assertIn('id="media-capture-dialog"', assist_html.text)
            self.assertIn('id="assistant-tool-dialog"', assist_html.text)
            self.assertNotIn('id="chat-view"', assist_html.text)

            anon_sess = client.get("/api/auth/session")
            self.assertEqual(anon_sess.status_code, 200)
            self.assertEqual(anon_sess.json(), {"authenticated": False, "user": None})
            self.assertEqual(client.get("/api/auth/me").status_code, 401)

    def test_client_hash_required_and_plaintext_rejected(self) -> None:
        with TestClient(self.app) as client:
            # Missing CSRF header rejected
            csrf_fail = client.post(
                "/api/auth/salt",
                json={"email": "csrf@example.com"},
            )
            self.assertEqual(csrf_fail.status_code, 403)

            # Plaintext password rejected by schema/validator
            salt, _ = make_client_credentials(client, "sec@example.com", "Password123!")
            plain_attempt = client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={"email": "sec@example.com", "password_hash": "Password123!", "client_salt": salt},
            )
            self.assertEqual(plain_attempt.status_code, 422)

            # Mismatched client_salt rejected
            _, valid_hash = make_client_credentials(client, "sec@example.com", "Password123!")
            bad_salt_attempt = client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={"email": "sec@example.com", "password_hash": valid_hash, "client_salt": "0" * 32},
            )
            self.assertEqual(bad_salt_attempt.status_code, 400)

            # Valid client PBKDF2-SHA256 hash succeeds
            ok_reg = client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={"email": "sec@example.com", "password_hash": valid_hash, "client_salt": salt},
            )
            self.assertEqual(ok_reg.status_code, 201)
            me = client.get("/api/auth/me")
            self.assertEqual(me.status_code, 200)
            self.assertNotIn("n8n_webhook_configured", me.json())
            self.assertTrue(me.json()["webhooks_configured"]["chat_bot"])
            self.assertTrue(me.json()["webhooks_configured"]["pedido_compra"])

    def test_auth_reset_and_cross_user_isolation(self) -> None:
        client_a = TestClient(self.app)
        client_b = TestClient(self.app)

        salt_a, hash_a = make_client_credentials(client_a, "alice@example.com", "Password123!")
        reg_a = client_a.post(
            "/api/auth/register",
            headers=CSRF_HEADERS,
            json={"email": "alice@example.com", "password_hash": hash_a, "client_salt": salt_a, "display_name": "Alice"},
        )
        self.assertEqual(reg_a.status_code, 201)
        self.assertIn("fe_session=", reg_a.headers.get("set-cookie", ""))

        salt_b, hash_b = make_client_credentials(client_b, "bob@example.com", "Password456!")
        reg_b = client_b.post(
            "/api/auth/register",
            headers=CSRF_HEADERS,
            json={"email": "bob@example.com", "password_hash": hash_b, "client_salt": salt_b, "display_name": "Bob"},
        )
        self.assertEqual(reg_b.status_code, 201)

        cid_a = client_a.get("/api/conversations").json()["conversations"][0]["id"]
        self.assertEqual(client_b.get(f"/api/conversations/{cid_a}").status_code, 404)
        self.assertEqual(client_b.delete(f"/api/conversations/{cid_a}", headers=CSRF_HEADERS).status_code, 404)

        reset_req = client_a.post(
            "/api/auth/password-reset/request",
            headers=CSRF_HEADERS,
            json={"email": "alice@example.com"},
        )
        self.assertEqual(reset_req.status_code, 200)
        token = reset_req.json()["local_dev_token"]

        # Non-existent email gets generic response with no token
        reset_ghost = client_a.post(
            "/api/auth/password-reset/request",
            headers=CSRF_HEADERS,
            json={"email": "nobody@example.com"},
        )
        self.assertEqual(reset_ghost.status_code, 200)
        self.assertNotIn("local_dev_token", reset_ghost.json())

        new_salt_a, new_hash_a = make_client_credentials(client_a, "alice@example.com", "NewPassword789!")
        confirm = client_a.post(
            "/api/auth/password-reset/confirm",
            headers=CSRF_HEADERS,
            json={"token": token, "email": "alice@example.com", "new_password_hash": new_hash_a, "client_salt": new_salt_a},
        )
        self.assertEqual(confirm.status_code, 200)

        # Token cannot be reused and login works with new hashed password
        reuse = client_a.post(
            "/api/auth/password-reset/confirm",
            headers=CSRF_HEADERS,
            json={"token": token, "email": "alice@example.com", "new_password_hash": new_hash_a, "client_salt": new_salt_a},
        )
        self.assertEqual(reuse.status_code, 400)

        login_ok = client_a.post(
            "/api/auth/login",
            headers=CSRF_HEADERS,
            json={"email": "alice@example.com", "password_hash": new_hash_a, "client_salt": new_salt_a},
        )
        self.assertEqual(login_ok.status_code, 200)

    def test_catalog_stock_agotado_restock_and_ticket_gated_order(self) -> None:
        with TestClient(self.app) as client:
            salt, pw_hash = make_client_credentials(client, "buyer@example.com", "Password123!")
            client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={
                    "email": "buyer@example.com",
                    "password_hash": pw_hash,
                    "client_salt": salt,
                    "display_name": "Buyer",
                    "phone": "+506 8888-1111",
                },
            )
            me = client.get("/api/auth/me").json()
            self.assertEqual(me["user"]["phone"], "+506 8888-1111")

            # 1. Catalog hydrates stock=3 for luffy, stock=0 (agotado) for demonslayer
            cat = client.get("/api/catalog").json()
            by_id = {f["id"]: f for f in cat["figures"]}
            self.assertEqual(by_id["luffy"]["stock"], 3)
            self.assertFalse(by_id["luffy"]["agotado"])
            self.assertEqual(by_id["demonslayer"]["stock"], 0)
            self.assertTrue(by_id["demonslayer"]["agotado"])
            self.assertEqual(by_id["demonslayer"]["estado"], "agotado")

            # 2. Buying sold-out product returns 409 Conflict
            sold_out_order = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "demonslayer", "cantidad": 1}],
                    "email": "buyer@example.com",
                    "idempotency_key": "ord-soldout-1",
                },
            )
            self.assertEqual(sold_out_order.status_code, 409)

            # 3. Order where n8n has NOT confirmed ticket_enviado leaves inventory unchanged
            self.mock_ticket_sent = False
            pending_order = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "luffy", "cantidad": 1}],
                    "email": "buyer@example.com",
                    "latitud": 9.9333,
                    "longitud": -84.0833,
                    "detalles_direccion": "Porton azul",
                    "idempotency_key": "ord-pending-1",
                },
            )
            self.assertEqual(pending_order.status_code, 200)
            self.assertFalse(pending_order.json()["ticket_enviado"])
            self.assertFalse(pending_order.json()["stock_updated"])
            cat_after_pending = {f["id"]: f for f in client.get("/api/catalog").json()["figures"]}
            self.assertEqual(cat_after_pending["luffy"]["stock"], 3)

            # 4. Order with ticket_enviado=True updates inventory to 0 -> Agotado
            self.mock_ticket_sent = True
            self.mock_after_purchase_stock = 0
            confirmed_order = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "luffy", "cantidad": 3}],
                    "email": "ignored-when-auth@example.com",
                    "idempotency_key": "ord-ok-1",
                },
            )
            self.assertEqual(confirmed_order.status_code, 200)
            ok_body = confirmed_order.json()
            self.assertTrue(ok_body["ok"])
            self.assertTrue(ok_body["ticket_enviado"])
            self.assertTrue(ok_body["stock_updated"])
            self.assertTrue(ok_body["inventario_actualizado"][0]["agotado"])

            # Verify linked account data + coordinates were forwarded to n8n
            order_req = [r for r in self.captured_requests if r.url.path.endswith("/orders")][-1]
            forwarded = json.loads(order_req.content.decode("utf-8"))
            self.assertEqual(forwarded["usuario"]["email"], "buyer@example.com")
            self.assertEqual(forwarded["usuario"]["nombre"], "Buyer")
            self.assertEqual(forwarded["usuario"]["telefono"], "+506 8888-1111")
            self.assertTrue(forwarded["usuario"]["autenticado"])

            # Idempotent retry does not duplicate order
            dup_order = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "luffy", "cantidad": 3}],
                    "email": "buyer@example.com",
                    "idempotency_key": "ord-ok-1",
                },
            )
            self.assertTrue(dup_order.json()["deduplicated"])

            # 5. Restocking demonslayer via n8n returns estado="disponible", agotado=False
            self.mock_catalog_stock["demonslayer"] = 5
            restock_res = client.post(
                "/api/inventory/check",
                headers=CSRF_HEADERS,
                json={"producto_ids": ["demonslayer"]},
            ).json()
            self.assertEqual(restock_res["existencias"][0]["stock"], 5)
            self.assertFalse(restock_res["existencias"][0]["agotado"])
            self.assertEqual(restock_res["existencias"][0]["estado"], "disponible")

            # 6. User can sync confirmed order to calendar via n8n
            cal_res = client.post(
                "/api/orders/PED-9001/calendar",
                headers=CSRF_HEADERS,
                json={"fecha": "2026-12-20T15:00:00", "zona_horaria": "America/Costa_Rica", "idempotency_key": "cal-0001"},
            )
            self.assertEqual(cal_res.status_code, 200)
            self.assertTrue(cal_res.json()["sincronizado"])

    def test_multimodal_magic_byte_validation_and_n8n_forwarding(self) -> None:
        client_a = TestClient(self.app)
        client_b = TestClient(self.app)

        s_a, h_a = make_client_credentials(client_a, "media@example.com", "Password123!")
        client_a.post(
            "/api/auth/register",
            headers=CSRF_HEADERS,
            json={"email": "media@example.com", "password_hash": h_a, "client_salt": s_a},
        )
        s_b, h_b = make_client_credentials(client_b, "other@example.com", "Password123!")
        client_b.post(
            "/api/auth/register",
            headers=CSRF_HEADERS,
            json={"email": "other@example.com", "password_hash": h_b, "client_salt": s_b},
        )

        cid = client_a.get("/api/conversations").json()["conversations"][0]["id"]

        bad = client_a.post(
            f"/api/conversations/{cid}/messages",
            headers=CSRF_HEADERS,
            data={"message": "Intento XSS"},
            files=[("media_0", ("evil.png", b"<svg onload=alert(1)>", "image/png"))],
        )
        self.assertEqual(bad.status_code, 415)

        two_images = client_a.post(
            f"/api/conversations/{cid}/messages",
            headers=CSRF_HEADERS,
            data={"message": "Dos fotos", "client_message_id": "msg-two-imgs"},
            files=[
                ("media_0", ("uno.png", VALID_PNG, "image/png")),
                ("media_1", ("dos.png", VALID_PNG, "image/png")),
            ],
        )
        self.assertEqual(two_images.status_code, 400)
        self.assertIn("una imagen", two_images.json()["detail"].lower())

        ok = client_a.post(
            f"/api/conversations/{cid}/messages",
            headers=CSRF_HEADERS,
            data={"message": "Revisa esta pieza", "client_message_id": "msg-uniq-1"},
            files=[
                ("media_0", ("../../foto.png", VALID_PNG, "image/png")),
                ("media_1", ("nota.wav", VALID_WAV, "audio/wav")),
                ("media_2", ("clip.mp4", VALID_MP4, "video/mp4")),
            ],
        )
        self.assertEqual(ok.status_code, 200)
        payload = ok.json()
        self.assertEqual(payload["webhook_status"], "ok")
        self.assertEqual(len(payload["user_message"]["attachments"]), 3)
        self.assertEqual(payload["assistant_message"]["content"], "Recibimos tu imagen, audio y video correctamente.")

        chat_reqs = [r for r in self.captured_requests if r.url.path.endswith("/chat")]
        self.assertEqual(len(chat_reqs), 1)
        req = chat_reqs[0]
        self.assertEqual(req.headers.get("X-Webhook-Secret"), "super-secret-value-1234")
        raw = req.content
        for expected in (b'name="evento"', b'name="has_image"', b'name="has_audio"', b'name="has_video"', b'name="image_0"', b'name="audio_0"', b'name="video_0"'):
            self.assertIn(expected, raw)

        att = payload["user_message"]["attachments"][0]
        self.assertNotIn("..", att["original_name"])
        self.assertEqual(client_a.get(att["url"]).status_code, 200)
        self.assertEqual(client_b.get(att["url"]).status_code, 404)

        retry = client_a.post(
            f"/api/conversations/{cid}/messages",
            headers=CSRF_HEADERS,
            data={"message": "Revisa esta pieza", "client_message_id": "msg-uniq-1"},
        )
        self.assertTrue(retry.json()["deduplicated"])
        self.assertEqual(len([r for r in self.captured_requests if r.url.path.endswith("/chat")]), 1)

        webm_ebml = b"\x1a\x45\xdf\xa3" + b"\x00" * 64
        live_rec = client_a.post(
            f"/api/conversations/{cid}/messages",
            headers=CSRF_HEADERS,
            data={"message": "Nota y video en vivo", "client_message_id": "msg-webm-live"},
            files=[
                ("media_0", ("audio-en-vivo.weba", webm_ebml, "audio/webm")),
                ("media_1", ("video-en-vivo.webm", webm_ebml, "video/webm")),
            ],
        )
        self.assertEqual(live_rec.status_code, 200)
        rec_atts = live_rec.json()["user_message"]["attachments"]
        self.assertEqual([att["media_type"] for att in rec_atts], ["audio", "video"])
        live_reqs = [r for r in self.captured_requests if r.url.path.endswith("/chat")]
        self.assertEqual(len(live_reqs), 2)
        self.assertIn(b'name="audio_0"', live_reqs[1].content)
        self.assertIn(b'name="video_0"', live_reqs[1].content)

    def test_chat_sentiment_extraction_and_fenced_json_unwrapping(self) -> None:
        with TestClient(self.app) as client:
            salt, pw_hash = make_client_credentials(client, "tono@example.com", "Password123!")
            client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={"email": "tono@example.com", "password_hash": pw_hash, "client_salt": salt},
            )
            cid = client.get("/api/conversations").json()["conversations"][0]["id"]

            self.mock_chat_json = {
                "reply": "Entiendo la demora; indícame tu número de pedido para revisarlo con respeto.",
                "sentimiento": "Molesto",
                "sources": [],
            }
            r1 = client.post(
                f"/api/conversations/{cid}/messages",
                headers=CSRF_HEADERS,
                data={"message": "Ya me cansé de esperar mi pedido", "client_message_id": "msg-sent-1"},
            )
            self.assertEqual(r1.status_code, 200)
            p1 = r1.json()
            self.assertEqual(p1["sentimiento"], "molesto")
            self.assertEqual(
                p1["assistant_message"]["content"],
                "Entiendo la demora; indícame tu número de pedido para revisarlo con respeto.",
            )

            self.mock_chat_json = {
                "output": '```json\n{"reply": "Con gusto te cotizo el set completo en colones.", "sentimiento": "positivo", "sources": []}\n```',
            }
            r2 = client.post(
                f"/api/conversations/{cid}/messages",
                headers=CSRF_HEADERS,
                data={"message": "Hola, quiero comprar un set", "client_message_id": "msg-sent-2"},
            )
            self.assertEqual(r2.status_code, 200)
            p2 = r2.json()
            self.assertEqual(p2["sentimiento"], "positivo")
            self.assertEqual(p2["assistant_message"]["content"], "Con gusto te cotizo el set completo en colones.")

            sess = client.get("/api/auth/session")
            self.assertEqual(sess.status_code, 200)
            self.assertTrue(sess.json()["authenticated"])
            self.assertEqual(sess.json()["user"]["email"], "tono@example.com")

            self.mock_mode = "empty_json"
            r_empty = client.post(
                f"/api/conversations/{cid}/messages",
                headers=CSRF_HEADERS,
                data={"message": "Hola con webhook vacío", "client_message_id": "msg-empty-1"},
            )
            self.assertEqual(r_empty.status_code, 200)
            p_empty = r_empty.json()
            self.assertEqual(p_empty["webhook_status"], "webhook_error")
            self.assertIsNone(p_empty["assistant_message"])
            self.assertEqual(p_empty["user_message"]["content"], "Hola con webhook vacío")

    def test_webhook_unconfigured_timeout_and_operator_request_resilience(self) -> None:
        with TestClient(self.app) as client:
            salt, pw_hash = make_client_credentials(client, "res@example.com", "Password123!")
            client.post(
                "/api/auth/register",
                headers=CSRF_HEADERS,
                json={"email": "res@example.com", "password_hash": pw_hash, "client_salt": salt},
            )
            cid = client.get("/api/conversations").json()["conversations"][0]["id"]
            self.mock_mode = "timeout"
            res = client.post(
                f"/api/conversations/{cid}/messages",
                headers=CSRF_HEADERS,
                data={"message": "Hola"},
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["webhook_status"], "webhook_timeout")

            self.mock_mode = "error"
            req_res = client.post(
                f"/api/conversations/{cid}/requests",
                headers=CSRF_HEADERS,
                json={"summary": "Solicitar reserva de figura Rengoku", "idempotency_key": "req-0001"},
            )
            self.assertEqual(req_res.status_code, 201)
            r_obj = req_res.json()["request"]
            self.assertEqual(r_obj["status"], "recibida")
            self.assertEqual(r_obj["email_notice_status"], "error_temporal")

            req_dup = client.post(
                f"/api/conversations/{cid}/requests",
                headers=CSRF_HEADERS,
                json={"summary": "Solicitar reserva de figura Rengoku", "idempotency_key": "req-0001"},
            )
            self.assertTrue(req_dup.json()["deduplicated"])

        no_hook_settings = Settings(
            data_dir=self.data_dir / "nohook",
            web_dir=self.settings.web_dir,
            webhooks={key: "" for key in WEBHOOK_KEYS},
            session_secret="test-session-secret-0123456789abcdef",
        )
        app2 = create_app(settings=no_hook_settings)
        with TestClient(app2) as c2:
            self.assertEqual(c2.get("/api/health").json(), {"status": "ok"})
            s2, h2 = make_client_credentials(c2, "u@example.com", "Password123!")
            c2.post("/api/auth/register", headers=CSRF_HEADERS, json={"email": "u@example.com", "password_hash": h2, "client_salt": s2})
            self.assertFalse(c2.get("/api/auth/me").json()["webhooks_configured"]["chat_bot"])
            cid2 = c2.get("/api/conversations").json()["conversations"][0]["id"]
            msg = c2.post(f"/api/conversations/{cid2}/messages", headers=CSRF_HEADERS, data={"message": "Prueba"}).json()
            self.assertEqual(msg["webhook_status"], "webhook_not_configured")

    def test_all_twelve_webhooks_dispatch_from_webhooks_json(self) -> None:
        webhooks_file = self.data_dir / "webhooks_full.json"
        webhooks_map = {key: f"https://n8n.example.invalid/webhook/{key}" for key in WEBHOOK_KEYS}
        webhooks_file.write_text(json.dumps(webhooks_map), encoding="utf-8")

        captured: list[tuple[str, httpx.Request]] = []

        def all_handler(request: httpx.Request) -> httpx.Response:
            key = request.url.path.rsplit("/", 1)[-1]
            captured.append((key, request))
            self.assertEqual(request.headers.get("X-Webhook-Secret"), "full-suite-secret-9999")
            validate_outgoing_payload(key, request.content, request.headers.get("content-type", ""))

            if key == "catalogo_inventario":
                return httpx.Response(
                    200,
                    json={
                        "respuesta": {
                            "ok": True,
                            "productos": [{"id": "luffy", "sku": "FE-OP-001", "precio": 5500, "moneda": "CRC", "stock": 2}],
                        }
                    },
                )
            if key == "cantidad_producto":
                return httpx.Response(
                    200,
                    json={
                        "respuesta": {
                            "ok": True,
                            "existencias": [{"id": "luffy", "sku": "FE-OP-001", "precio": 5500, "moneda": "CRC", "stock": 2}],
                        }
                    },
                )
            if key in ("auth_registro", "auth_login", "auth_recuperar_clave"):
                body = json.loads(request.content.decode("utf-8"))
                self.assertNotIn("PlainSecret123!", request.content.decode("utf-8"))
                if key in ("auth_registro", "auth_login"):
                    self.assertTrue(body["password_hash"].startswith("pbkdf2_sha256$150000$"))
                return httpx.Response(200, json={"ok": True})
            if key == "chat_historial":
                body = json.loads(request.content.decode("utf-8"))
                self.assertEqual(body["evento"], "chat_historial")
                return httpx.Response(200, json={"ok": True})
            if key == "chat_bot":
                return httpx.Response(200, json={"reply": "Respuesta n8n", "sources": [{"title": "Catálogo", "reference": "pg"}]})
            if key == "solicitud_operador":
                return httpx.Response(200, json={"ok": True})
            if key == "pedido_compra":
                return httpx.Response(
                    200,
                    json={"ok": True, "pedido_id": "PED-CHAIN-1", "ticket_enviado": False, "mensaje": "Pendiente ticket_correo"},
                )
            if key == "ticket_correo":
                return httpx.Response(
                    200,
                    json={
                        "ok": True,
                        "pedido_id": "PED-CHAIN-1",
                        "ticket_enviado": True,
                        "ticket_numero": "TCK-CHAIN-1",
                        "inventario_actualizado": [{"id": "luffy", "sku": "FE-OP-001", "precio": 5500, "moneda": "CRC", "stock": 0}],
                        "mensaje": "Ticket enviado por ticket_correo.",
                    },
                )
            if key == "estado_pedidos":
                return httpx.Response(200, json={"ok": True, "pedidos": [{"pedido_id": "PED-CHAIN-1", "estado": "completado"}]})
            if key == "calendario_pedido":
                return httpx.Response(200, json={"ok": True, "sincronizado": True, "evento_calendario_id": "gcal-chain-1"})
            return httpx.Response(404)

        env_patch = {
            "FE_DATA_DIR": str(self.data_dir / "full12"),
            "FE_WEBHOOKS_FILE": str(webhooks_file),
            "N8N_WEBHOOK_SECRET": "full-suite-secret-9999",
            "FE_SESSION_SECRET": "test-session-secret-0123456789abcdef",
            "FE_LOCAL_DEV_RESET_PREVIEW": "true",
        }
        with mock.patch.dict(os.environ, env_patch, clear=False):
            cfg = load_settings(env_file=self.data_dir / "nonexistent.env")

        app12 = create_app(settings=cfg, n8n_transport=httpx.MockTransport(all_handler))
        with TestClient(app12) as client:
            # 1-2. Catalog & Stock webhooks
            self.assertEqual(client.get("/api/catalog").status_code, 200)
            self.assertEqual(
                client.post("/api/inventory/check", headers=CSRF_HEADERS, json={"producto_ids": ["luffy"]}).status_code,
                200,
            )

            # 3-5. Auth webhooks (register, login, password reset request + confirm)
            email = "twelve@example.com"
            salt, h1 = make_client_credentials(client, email, "PlainSecret123!")
            self.assertEqual(
                client.post(
                    "/api/auth/register",
                    headers=CSRF_HEADERS,
                    json={
                        "email": email,
                        "password_hash": h1,
                        "client_salt": salt,
                        "display_name": "Twelve",
                        "phone": "+506 8888-2222",
                    },
                ).status_code,
                201,
            )
            reset_req = client.post("/api/auth/password-reset/request", headers=CSRF_HEADERS, json={"email": email})
            token = reset_req.json()["local_dev_token"]
            s2, h2 = make_client_credentials(client, email, "PlainSecret456!")
            self.assertEqual(
                client.post(
                    "/api/auth/password-reset/confirm",
                    headers=CSRF_HEADERS,
                    json={"token": token, "email": email, "new_password_hash": h2, "client_salt": s2},
                ).status_code,
                200,
            )
            self.assertEqual(
                client.post(
                    "/api/auth/login",
                    headers=CSRF_HEADERS,
                    json={"email": email, "password_hash": h2, "client_salt": s2},
                ).status_code,
                200,
            )

            # 6-8. Chat history, multimodal chat bot, operator request
            me_body = client.get("/api/auth/me").json()
            self.assertTrue(all(me_body["webhooks_configured"].values()))
            convs_resp = client.get("/api/conversations")
            self.assertEqual(convs_resp.json()["history_source"], "n8n")
            cid = convs_resp.json()["conversations"][0]["id"]
            detail_resp = client.get(f"/api/conversations/{cid}")
            self.assertEqual(detail_resp.json()["history_source"], "n8n")

            msg_resp = client.post(
                f"/api/conversations/{cid}/messages",
                headers=CSRF_HEADERS,
                data={"message": "Consulta completa", "client_message_id": "m12-1"},
                files=[("media_0", ("fig.png", VALID_PNG, "image/png"))],
            )
            self.assertEqual(msg_resp.json()["webhook_status"], "ok")
            req_resp = client.post(
                f"/api/conversations/{cid}/requests",
                headers=CSRF_HEADERS,
                json={"summary": "Confirmar reserva Luffy", "idempotency_key": "req-12-1"},
            )
            self.assertEqual(req_resp.json()["request"]["email_notice_status"], "enviado")

            # 9-12. Order -> chained ticket_correo -> stock=0 agotado -> manual ticket -> order status -> calendar
            ord_resp = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "luffy", "cantidad": 2}],
                    "email": email,
                    "idempotency_key": "ord-12-1",
                },
            ).json()
            self.assertTrue(ord_resp["ok"])
            self.assertTrue(ord_resp["ticket_enviado"])
            self.assertTrue(ord_resp["stock_updated"])
            self.assertTrue(ord_resp["inventario_actualizado"][0]["agotado"])

            re_ticket = client.post("/api/orders/PED-CHAIN-1/ticket", headers=CSRF_HEADERS).json()
            self.assertTrue(re_ticket["ticket_enviado"])

            orders_list = client.get("/api/orders").json()
            self.assertEqual(orders_list["source"], "n8n")

            cal = client.post(
                "/api/orders/PED-CHAIN-1/calendar",
                headers=CSRF_HEADERS,
                json={"fecha": "2026-12-22T10:00:00", "zona_horaria": "America/Costa_Rica", "idempotency_key": "cal-12-1"},
            ).json()
            self.assertTrue(cal["sincronizado"])

        fired_keys = {k for k, _ in captured}
        self.assertEqual(fired_keys, set(WEBHOOK_KEYS))

        # Verify contract validator unwraps {"respuesta": ...} and catches missing required response keys
        ok_unwrapped = validate_n8n_response(
            "cantidad_producto",
            200,
            {"respuesta": {"ok": True, "existencias": [{"id": "luffy", "stock": 4}]}},
        )
        self.assertEqual(ok_unwrapped["existencias"][0]["stock"], 4)
        with self.assertRaises(AssertionError):
            validate_n8n_response("ticket_correo", 200, {"pedido": {"id": "only-id"}})

    def test_progressive_pricing_and_internal_n8n_product_lifecycle(self) -> None:
        # 1. Exact progressive pricing verification (Digimon: 3500 c/u, set 7 pcs = 20000)
        p1 = calculate_item_pricing(3500, 20000, 7, 1)
        self.assertEqual(p1.subtotal, 3500.0)
        self.assertEqual(p1.descuento_pct, 0.0)
        self.assertFalse(p1.es_set_completo)

        p4 = calculate_item_pricing(3500, 20000, 7, 4)
        self.assertGreater(p4.descuento_pct, 0.0)
        self.assertLess(p4.subtotal, 14000.0)
        self.assertFalse(p4.es_set_completo)

        p7 = calculate_item_pricing(3500, 20000, 7, 7)
        self.assertEqual(p7.subtotal, 20000.0)
        self.assertTrue(p7.es_set_completo)

        p14 = calculate_item_pricing(3500, 20000, 7, 14)
        self.assertEqual(p14.subtotal, 40000.0)
        self.assertTrue(p14.es_set_completo)

        # 2. Isolated web_dir inside TemporaryDirectory so no file touches UI/web/assets/productos/
        iso_web = self.data_dir / "iso_web"
        (iso_web / "assets").mkdir(parents=True)
        iso_settings = Settings(
            data_dir=self.data_dir / "iso_data",
            web_dir=iso_web,
            webhooks={key: "" for key in WEBHOOK_KEYS},
            n8n_webhook_header_name="X-Webhook-Secret",
            n8n_webhook_secret="internal-prod-secret",
            session_secret="test-session-secret-0123456789abcdef",
        )
        iso_app = create_app(settings=iso_settings)
        sec_headers = {"X-Webhook-Secret": "internal-prod-secret"}

        with TestClient(iso_app) as client:
            # Unauthorized without secret -> 401
            no_sec = client.post(
                "/api/internal/products",
                data={"nombre": "Frieren", "precio": "6500"},
                files={"imagen": ("frieren.png", VALID_PNG, "image/png")},
            )
            self.assertEqual(no_sec.status_code, 401)

            # Spoofed PNG bytes -> 415
            bad_img = client.post(
                "/api/internal/products",
                headers=sec_headers,
                data={"nombre": "Frieren", "precio": "6500"},
                files={"imagen": ("frieren.png", b"<svg>xss</svg>", "image/png")},
            )
            self.assertEqual(bad_img.status_code, 415)

            # Valid multipart upload with unknown category routes to "novedades"
            ok_create = client.post(
                "/api/internal/products",
                headers=sec_headers,
                data={
                    "id": "frieren-nuevo",
                    "nombre": "Frieren del Viaje",
                    "categoria": "frieren-beyond",
                    "precio": "6500",
                    "precio_set": "18000",
                    "piezas_set": "3",
                    "tamano": "12 cm",
                    "stock": "4",
                    "descripcion": "Edicion especial agregada por n8n.",
                },
                files={"imagen": ("frieren.png", VALID_PNG, "image/png")},
            )
            self.assertEqual(ok_create.status_code, 201, ok_create.text)
            prod = ok_create.json()["producto"]
            self.assertEqual(prod["category"], "novedades")
            self.assertEqual(prod["image"], "assets/productos/frieren-nuevo.png")
            self.assertTrue((iso_web / "assets" / "productos" / "frieren-nuevo.png").exists())

            cat = client.get("/api/catalog").json()
            self.assertIn("novedades", [c["slug"] for c in cat["categories"]])
            frieren_row = next(f for f in cat["figures"] if f["id"] == "frieren-nuevo")
            self.assertEqual(frieren_row["stock"], 4)
            self.assertEqual(frieren_row["precio_set"], 18000.0)

            # Guest order validation requires phone & name
            bad_guest = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "frieren-nuevo", "cantidad": 2}],
                    "email": "guest@example.com",
                    "nombre": "Invitado",
                    "idempotency_key": "ord-guest-nophone",
                },
            )
            self.assertEqual(bad_guest.status_code, 400)

            # Patch stock -> 0 gives Agotado (409 on order)
            patch_zero = client.patch(
                "/api/internal/products/frieren-nuevo/stock",
                headers=sec_headers,
                json={"stock": 0, "nota": "Agotado temporal"},
            )
            self.assertEqual(patch_zero.status_code, 200)
            self.assertEqual(patch_zero.json()["estado"], "agotado")

            # Delete product -> stock = -1 hides it from catalog & blocks order with 410
            rem = client.delete("/api/internal/products/frieren-nuevo", headers=sec_headers)
            self.assertEqual(rem.status_code, 200)
            self.assertTrue(rem.json()["removido"])
            self.assertEqual(rem.json()["stock"], -1)

            cat_after = client.get("/api/catalog").json()
            self.assertNotIn("frieren-nuevo", [f["id"] for f in cat_after["figures"]])
            self.assertNotIn("novedades", [c["slug"] for c in cat_after["categories"]])

            gone_order = client.post(
                "/api/orders",
                headers=CSRF_HEADERS,
                json={
                    "items": [{"producto_id": "frieren-nuevo", "cantidad": 1}],
                    "email": "guest@example.com",
                    "nombre": "Invitado",
                    "telefono": "+506 7000-0000",
                    "latitud": 9.9333,
                    "longitud": -84.0833,
                    "idempotency_key": "ord-gone-1",
                },
            )
            self.assertEqual(gone_order.status_code, 410)


if __name__ == "__main__":
    unittest.main()
