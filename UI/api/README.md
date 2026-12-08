# API compartida — F&E Anime Figures (`UI/api/`)

Backend Python con **FastAPI** compartido por la web (`UI/web/`) y la futura app Android Flet (`UI/app/`). Gestiona autenticación con derivación criptográfica cliente+servidor (`PBKDF2-HMAC-SHA256` + sal), catálogo e inventario sincronizados, flujo de pedidos condicionado a envío de tiquete electrónico, aislamiento de conversaciones, validación binaria de medios (`imagen`, `audio`, `video`) y despacho hacia **12 webhooks configurables de n8n** en un archivo JSON exclusivo.

## 1. Dónde ingresar los webhooks de n8n (`UI/api/webhooks.json`)

Los enlaces reales de tus flujos de n8n se configuran exclusivamente en **[webhooks.json](webhooks.json)** (plantilla en [webhooks.example.json](webhooks.example.json)):

```json
{
  "catalogo_inventario": "",
  "cantidad_producto": "",
  "auth_registro": "",
  "auth_login": "",
  "auth_recuperar_clave": "",
  "chat_bot": "",
  "chat_historial": "",
  "solicitud_operador": "",
  "pedido_compra": "",
  "ticket_correo": "",
  "estado_pedidos": "",
  "calendario_pedido": ""
}
```

- Pega cada URL `http://...` o `https://...` de n8n en su clave correspondiente (deja `""` si un flujo aún no está conectado).
- Por seguridad, `UI/api/webhooks.json` **nunca** se expone por HTTP (`/webhooks.json` y `/UI/api/webhooks.json` devuelven `404`).
- Para secretos y opciones de entorno (`N8N_WEBHOOK_HEADER_NAME`, `N8N_WEBHOOK_SECRET`, `FE_SESSION_SECRET`, `FE_ENABLE_API_DOCS`), utiliza [N8N-Compose/.env.web.example](../../N8N-Compose/.env.web.example) copiado como `N8N-Compose/.env.web` (o `UI/api/.env` en ejecución local sin Docker, ambos excluidos de Git). Todas las URLs de flujos n8n se centralizan en [webhooks.json](webhooks.json).

## 2. Contratos JSON y binarios hacia n8n

Todas las llamadas salientes incluyen, si se configura secreto, la cabecera `X-Webhook-Secret` (`N8N_WEBHOOK_HEADER_NAME`).

### Catálogo e inventario (`catalogo_inventario`, `cantidad_producto`, endpoints internos)
- **`catalogo_inventario` (`GET /api/catalog`)** envía:
  `{"evento": "catalogo_inventario", "categoria": "one-piece", "solo_disponibles": false}`
  Espera de n8n:
  `{"ok": true, "productos": [{"id": "luffy", "sku": "FE-OP-001", "precio": 5500, "precio_set": null, "piezas_set": null, "tamano": "10 cm", "moneda": "CRC", "stock": 3}]}`
- **`cantidad_producto` (`POST /api/inventory/check`)** envía:
  `{"evento": "cantidad_producto", "producto_ids": ["luffy", "demonslayer"]}`
  Espera de n8n:
  `{"ok": true, "existencias": [{"id": "demonslayer", "sku": "FE-DS-001", "precio": 3500, "moneda": "CRC", "stock": 0}]}`
- **Regla de stock en 3 estados:** `stock > 0` -> `"disponible"`, `stock === 0` -> `"agotado"` (`agotado: true`, visible pero bloquea compra), y `stock <= -1` -> `"removido"` (`removido: true`, oculto de `GET /api/catalog` y rechazado con `410` en pedidos mientras conserva histórico en BD).
- **Precios progresivos por set completo ([pricing.py](pricing.py)):** cuando un producto define `precio_set` y `piezas_set >= 2`, el descuento escala linealmente desde `0 %` con `1` unidad hasta el descuento completo del set al llegar a `piezas_set` (cobrando `precio_set` exacto en múltiplos completos de `piezas_set`).
- **Endpoints internos para altas y ajustes desde n8n** (requieren cabecera `X-Webhook-Secret` configurada en `N8N_WEBHOOK_SECRET`, devolviendo `503` si no está configurada o `401` si no coincide):
  - `POST /api/internal/products`: recibe `multipart/form-data` (con campo de archivo `imagen`/`image` validado por magic bytes y guardado en `UI/web/assets/productos/<slug>.<ext>`) o `application/json` (con `ruta_imagen` bajo `assets/`), más `nombre`, `categoria`, `precio`, `precio_set`, `piezas_set`, `tamano`, `stock`, `descripcion`. Cualquier categoría desconocida se asigna automáticamente a `novedades` (tema neutro Índigo Aizome).
  - `PATCH /api/internal/products/{producto_id}/stock`: actualiza stock a `> 0`, `0` (`agotado`) o `-1` (`removido`).
  - `DELETE /api/internal/products/{producto_id}`: realiza baja lógica fijando `stock = -1` (`removido`).

### Pedidos, tiquete por correo y calendario (`pedido_compra`, `ticket_correo`, `estado_pedidos`, `calendario_pedido`)
- **`pedido_compra` (`POST /api/orders`)** envía:
  `{"evento": "pedido_compra", "idempotency_key": "...", "usuario": {"id": "...", "email": "...", "nombre": "...", "telefono": "+506 8888-1111", "autenticado": true}, "items": [{"producto_id": "digimon", "sku": "FE-DG-001", "nombre": "Compañeros Digimon", "modalidad": "set_completo", "cantidad": 7, "precio_individual": 3500, "descuento_pct": 18.37, "descuento_total": 4500, "es_set_completo": true, "precio_unitario": 2857.14, "subtotal": 20000}], "entrega": {"latitud": 9.9333, "longitud": -84.0833, "detalles_direccion": "..."}, "moneda": "CRC", "total": 20000, "notas": "", "fecha_preferida": ""}`
  - Si el usuario está autenticado, `nombre`, `email` y `telefono` se leen desde la cuenta vinculada en BD (`GET /api/auth/me` incluye `phone`). Si no ha iniciado sesión, el formulario solicita esos campos además de coordenadas en mapa (`latitud`/`longitud`) y `detalles_direccion` opcional.
- **`ticket_correo` (`POST /api/orders` encadenado o `POST /api/orders/{pedido_id}/ticket`):** si `pedido_compra` deja `ticket_enviado: false` y `ticket_correo` tiene URL en `webhooks.json`, FastAPI encadena automáticamente la petición a `ticket_correo` (`{"evento": "ticket_correo", "pedido_id": "...", "idempotency_key": "...", "usuario": {...}, "items": [...], "moneda": "CRC", "total": ...}`).
- **Regla crítica de actualización:** FastAPI y la UI **solo** actualizan `inventory_cache` y las cifras visibles en la página cuando `ticket_enviado` llega en `true` (ya sea desde `pedido_compra` o `ticket_correo`) con `{"ok": true, "ticket_enviado": true, "pedido_id": "...", "ticket_numero": "...", "inventario_actualizado": [{"id": "luffy", "stock": 2, "precio": 5500, "moneda": "CRC"}], "mensaje": "..."}`. Si `ticket_enviado` es `false` o falla el webhook, el stock permanece intacto.
- **`estado_pedidos` (`GET /api/orders`)** envía `{"evento": "estado_pedidos", "user_id": "..."}` y espera `{"ok": true, "pedidos": [...]}`.
- **`calendario_pedido` (`POST /api/orders/{pedido_id}/calendar`)** envía `{"evento": "calendario_pedido", "pedido_id": "...", "fecha": "...", "zona_horaria": "America/Costa_Rica", "idempotency_key": "..."}` y espera `{"ok": true, "sincronizado": true, "evento_calendario_id": "..."}`.

### Cuentas con hash + sal desde el navegador (`auth_registro`, `auth_login`, `auth_recuperar_clave`)
- Antes de enviar `/api/auth/register`, `/api/auth/login` o `/api/auth/password-reset/confirm`, el cliente obtiene `client_salt` en `POST /api/auth/salt` y deriva `pbkdf2_sha256$150000$<client_salt>$<hex>` con `PBKDF2-HMAC-SHA256` (`150 000` iteraciones).
- La contraseña en texto plano nunca viaja por la red ni se almacena; FastAPI verifica el formato + sal cliente y aplica una segunda derivación servidor (`310 000` iteraciones + sal aleatoria de 16 bytes) antes de guardar en SQLite. Si `auth_registro` / `auth_login` / `auth_recuperar_clave` tienen URL en `webhooks.json`, reciben únicamente el `password_hash` + `client_salt`.

### Chat multimodal (`chat_bot`), historial (`chat_historial`) y solicitudes (`solicitud_operador`)
- **`chat_bot` (`POST` `multipart/form-data`)** envía:
  - Campos de texto: `evento="chat_bot"`, `user_id`, `conversation_id`, `message_id`, `idempotency_key`, `message`, `has_image`, `has_audio`, `has_video`, `attachment_count`, `media_manifest` y `recent_history`.
  - Binarios separados por tipo: `image_0`, `audio_0..`, `video_0..` (máximo **1 imagen por mensaje**, validado tanto en UI como en FastAPI con `HTTP 400`).
  - Respuesta esperada: `{"reply": "...", "sentimiento": "positivo|neutral|frustrado|molesto|ofensivo", "sources": [{"title": "...", "reference": "..."}]}` (si n8n devuelve un bloque JSON en `output` o `respuesta`, FastAPI extrae automáticamente el texto limpio de `reply` y expone la variable `sentimiento` en la respuesta del endpoint; ver guía y System Prompt completo en [prompt_agente_n8n.md](prompt_agente_n8n.md)).
- **`chat_historial` (`GET /api/conversations` y `GET /api/conversations/{conversation_id}`)** envía `{"evento": "chat_historial", "accion": "listar" | "detalle", "user_id": "...", "conversation_id": "..."}` y permite retornar `{"conversaciones": [...]}` o `{"mensajes": [...]}` desde Postgres vía n8n (con respaldo local SQLite si viene vacío o sin configurar).
- **`solicitud_operador` (`POST` `application/json`)** envía `evento="solicitud_operador"`, `reference_code` (`SOL-...`), `user_id`, `email_cliente`, `conversation_id`, `resumen`, `idempotency_key`.

## 3. Arranque local

Desde la raíz del repositorio (Python 3.11+):

```powershell
python UI/api/run.py
```

Abrir [http://127.0.0.1:8000](http://127.0.0.1:8000) (o `--port 8010`). Soporta además `--reload` / `--no-reload` y las variables `WEB_RELOAD` / `FORWARDED_ALLOW_IPS`. Para ejecutarlo mediante Docker Compose junto a n8n y Cloudflare (`--env-file N8N-Compose/.env.web`), consulta [la guía Docker](../DOCKER.md).

## 4. Controles de seguridad y endurecimiento

- Derivación doble `PBKDF2-HMAC-SHA256` (150 000 iteraciones en cliente con `client_salt` + 310 000 iteraciones con sal aleatoria en servidor); sesiones en cookie `HttpOnly` + `SameSite=Lax`.
- Protección CSRF (`X-Requested-With: fetch` + comprobación de `Origin`), limitación de frecuencia (`RateLimiter`) y deduplicación por `idempotency_key` / `client_message_id`.
- Cabeceras `Content-Security-Policy` (`script-src 'self'`, `img-src 'self' data: blob: https://tile.openstreetmap.org`, `media-src 'self' blob:`, `object-src 'none'`), `Permissions-Policy` (`camera=(self), microphone=(self), geolocation=(self)` para habilitar captura en vivo bajo el mismo origen), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.
- OpenAPI (`/api/docs`, `/api/openapi.json`, `/redoc`) deshabilitado por defecto (`FE_ENABLE_API_DOCS=false`), `/api/health` mínimo (`{"status": "ok"}`) y rutas estáticas por lista blanca explícita (no expone `webhooks.json`, `.env`, `.py` ni `.md`).
- Parser multipart propio acotado ([form_parser.py](form_parser.py)) y validación por firma binaria real ([media.py](media.py)) rechazando archivos disfrazados (`415`).
- Aislamiento estricto por usuario propietario en conversaciones, mensajes, adjuntos y calendario de pedidos.

## 5. Pruebas automatizadas y pruebas en vivo por webhook

### Suite unitaria offline (por defecto)

```powershell
python -m unittest discover -s UI/api/tests -v
```

Las pruebas offline verifican los 12 contratos salientes mediante [webhook_contracts.py](tests/webhook_contracts.py), desempaquetado automático de respuestas `{"respuesta": ...}`, rechazo de claves planas, `PBKDF2-HMAC-SHA256`, inventario/pedidos condicionados a `ticket_enviado`, subida interna protegida con `X-Webhook-Secret`, descuento progresivo y argumentos de `run.py` (omitiendo automáticamente las pruebas en vivo).

### Pruebas de contrato contra tus flujos reales de n8n (`test_n8n_webhooks_live.py`)

```powershell
# Probar todos los webhooks configurados en webhooks.json
$env:FE_RUN_LIVE_N8N_TESTS="1"
python -m unittest UI.api.tests.test_n8n_webhooks_live -v

# Probar un solo flujo en modo "Listen for test event" (/webhook-test/)
$env:FE_RUN_LIVE_N8N_TESTS="1"; $env:FE_N8N_TEST_MODE="1"; $env:FE_N8N_ONLY="catalogo_inventario"
python -m unittest UI.api.tests.test_n8n_webhooks_live -v
```

*(Nota: [n8n_client.py](n8n_client.py) también desempaqueta automáticamente respuestas `{"respuesta": {...}}` procedentes de nodos Postgres de n8n.)*
