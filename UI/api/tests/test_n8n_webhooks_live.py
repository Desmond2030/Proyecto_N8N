"""Opt-in live contract tests against configured n8n workflows in UI/api/webhooks.json.

Uso:
  $env:FE_RUN_LIVE_N8N_TESTS="1"
  $env:FE_N8N_TEST_MODE="1"        # opcional: reemplaza /webhook/ por /webhook-test/
  $env:FE_N8N_ONLY="catalogo_inventario,chat_bot"  # opcional: filtra claves
  python -m unittest UI.api.tests.test_n8n_webhooks_live -v
"""

from __future__ import annotations

import os
from pathlib import Path
import unittest
from urllib.parse import urlparse, urlunparse
import uuid

import httpx

from UI.api.config import load_settings
from UI.api.tests.webhook_contracts import build_sample_payload, make_synthetic_client_hash, validate_n8n_response

LIVE_ENABLED = os.getenv("FE_RUN_LIVE_N8N_TESTS", "").strip() == "1"
ONLY_KEYS = {k.strip() for k in os.getenv("FE_N8N_ONLY", "").split(",") if k.strip()}


def _resolve_target_url(raw_url: str) -> str:
    url = raw_url.strip()
    if os.getenv("FE_N8N_TEST_MODE", "").strip() == "1" and "/webhook/" in url:
        url = url.replace("/webhook/", "/webhook-test/", 1)
    host_override = os.getenv("FE_N8N_HOST_OVERRIDE", "").strip().rstrip("/")
    if host_override and url:
        parsed = urlparse(url)
        ovr = urlparse(host_override)
        if ovr.scheme and ovr.netloc:
            url = urlunparse((ovr.scheme, ovr.netloc, parsed.path, parsed.params, parsed.query, parsed.fragment))
    return url


@unittest.skipUnless(
    LIVE_ENABLED,
    "Pruebas en vivo contra n8n desactivadas por defecto (define FE_RUN_LIVE_N8N_TESTS=1 para ejecutarlas).",
)
class LiveN8NWebhookContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        env_path_raw = os.getenv("FE_ENV_FILE", "").strip()
        env_path = Path(env_path_raw) if env_path_raw else None
        cls.settings = load_settings(env_file=env_path)
        cls.test_uid = str(uuid.uuid4())
        cls.test_email = os.getenv("FE_N8N_TEST_EMAIL", "live-webhook-test@example.invalid").strip()
        cls.password_pair = make_synthetic_client_hash()

    def _dispatch_live(self, key: str) -> dict:
        if ONLY_KEYS and key not in ONLY_KEYS:
            self.skipTest(f"Omitido por filtro FE_N8N_ONLY ({key}).")
        raw_url = self.settings.webhook_url(key)
        if not raw_url:
            self.skipTest(f"Webhook '{key}' vacio en {self.settings.webhooks_path}.")

        target_url = _resolve_target_url(raw_url)
        mode, payload = build_sample_payload(
            key,
            user_id=self.test_uid,
            email=self.test_email,
            password_pair=self.password_pair,
        )
        headers: dict[str, str] = {}
        if self.settings.n8n_webhook_secret:
            headers[self.settings.n8n_webhook_header_name] = self.settings.n8n_webhook_secret

        with httpx.Client(timeout=self.settings.n8n_timeout_seconds, follow_redirects=False) as client:
            if mode == "json":
                headers["Content-Type"] = "application/json"
                resp = client.post(target_url, json=payload, headers=headers)
            else:
                form_fields, files_list = payload  # type: ignore[misc]
                resp = client.post(target_url, data=form_fields, files=files_list, headers=headers)

        ctype = resp.headers.get("content-type", "").lower()
        body = resp.json() if "application/json" in ctype and resp.text.strip() else {"mensaje": resp.text.strip()}
        return validate_n8n_response(key, resp.status_code, body)

    def test_01_webhook_catalogo_inventario(self) -> None:
        self._dispatch_live("catalogo_inventario")

    def test_02_webhook_cantidad_producto(self) -> None:
        self._dispatch_live("cantidad_producto")

    def test_03_webhook_auth_registro(self) -> None:
        self._dispatch_live("auth_registro")

    def test_04_webhook_auth_login(self) -> None:
        self._dispatch_live("auth_login")

    def test_05_webhook_auth_recuperar_clave(self) -> None:
        self._dispatch_live("auth_recuperar_clave")

    def test_06_webhook_chat_bot_multimodal(self) -> None:
        self._dispatch_live("chat_bot")

    def test_07_webhook_chat_historial(self) -> None:
        self._dispatch_live("chat_historial")

    def test_08_webhook_solicitud_operador(self) -> None:
        self._dispatch_live("solicitud_operador")

    def test_09_webhook_pedido_compra(self) -> None:
        self._dispatch_live("pedido_compra")

    def test_10_webhook_ticket_correo(self) -> None:
        self._dispatch_live("ticket_correo")

    def test_11_webhook_estado_pedidos(self) -> None:
        self._dispatch_live("estado_pedidos")

    def test_12_webhook_calendario_pedido(self) -> None:
        self._dispatch_live("calendario_pedido")


if __name__ == "__main__":
    unittest.main()
