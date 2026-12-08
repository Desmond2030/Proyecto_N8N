"""Shared FastAPI application for F&E Anime Figures (web, app, and n8n webhook hub)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hmac
import json
from pathlib import Path
import re
import uuid

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import httpx

from .catalog_data import CATEGORIES, FIGURES, KNOWN_THEMED_CATEGORIES, SUBTHEMES
from .config import Settings, load_settings
from .database import Database, utc_now_iso
from .form_parser import parse_multipart_request
from .media import ValidatedMedia, save_validated_media, validate_media_upload
from .n8n_client import (
    check_stock_from_n8n,
    fetch_catalog_from_n8n,
    forward_auth_to_n8n,
    forward_calendar_to_n8n,
    forward_chat_history_to_n8n,
    forward_chat_to_n8n,
    forward_operator_request_to_n8n,
    forward_order_to_n8n,
    forward_orders_list_to_n8n,
    forward_ticket_email_to_n8n,
)
from .pricing import calculate_item_pricing
from .schemas import (
    CalendarSyncRequest,
    ConversationCreateRequest,
    InternalStockPatchRequest,
    InventoryCheckRequest,
    LoginRequest,
    OperatorSupportRequest,
    OrderCreateRequest,
    PasswordResetConfirmBody,
    PasswordResetRequestBody,
    RegisterRequest,
    SaltRequest,
)
from .security import (
    CLIENT_PBKDF2_ITERATIONS,
    RateLimiter,
    SecurityHeadersMiddleware,
    derive_client_salt,
    generate_token,
    hash_password,
    hash_token,
    validate_client_password_hash,
    verify_csrf,
    verify_password,
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
IMAGE_EXT_BY_MIME = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
FIGURES_BY_ID = {f["id"]: f for f in FIGURES}


def _slugify(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (raw or "").strip().lower()).strip("-")
    return cleaned[:48]


def _normalize_category_target(raw_category: str, raw_subtheme: str) -> tuple[str, str, str]:
    cat_clean = _slugify(raw_category)
    sub_clean = _slugify(raw_subtheme)
    if cat_clean in KNOWN_THEMED_CATEGORIES:
        valid_subs = [s["id"] for s in SUBTHEMES if s["category"] == cat_clean]
        chosen_sub = sub_clean if sub_clean in valid_subs else (valid_subs[0] if valid_subs else cat_clean)
        label = next((c["name"].upper() for c in CATEGORIES if c["slug"] == cat_clean), cat_clean.upper())
        return cat_clean, chosen_sub, label
    raw_label = (raw_category or "").strip()
    label = f"NOVEDADES · {raw_label.upper()}" if raw_label and cat_clean != "novedades" else "NOVEDADES"
    return "novedades", "novedades", label[:60]


def _normalize_email(raw: str) -> str:
    email = raw.strip().lower()
    if not EMAIL_RE.match(email) or len(email) > 160:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Correo electrónico inválido.")
    return email


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.session_ttl_seconds,
        path="/",
    )


def _compute_stock_state(stock: int | None) -> tuple[bool, bool, str]:
    if stock is None:
        return False, False, "por_confirmar"
    if stock <= -1:
        return False, True, "removido"
    if stock == 0:
        return True, False, "agotado"
    return False, False, "disponible"


def create_app(
    settings: Settings | None = None,
    n8n_transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    """Create a configured FastAPI application instance."""
    cfg = settings or load_settings()
    db = Database(cfg.db_path)
    auth_limiter = RateLimiter(max_requests=30, window_seconds=60)
    chat_limiter = RateLimiter(max_requests=40, window_seconds=60)

    app = FastAPI(
        title="F&E Anime Figures API",
        version="0.2.0",
        docs_url="/api/docs" if cfg.enable_api_docs else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if cfg.enable_api_docs else None,
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.state.settings = cfg
    app.state.db = db
    app.state.n8n_transport = n8n_transport

    def require_csrf(request: Request) -> None:
        verify_csrf(request, cfg)

    def require_internal_secret(request: Request) -> None:
        expected = cfg.n8n_webhook_secret.strip()
        if not expected:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Secreto interno de n8n no configurado (N8N_WEBHOOK_SECRET).",
            )
        provided = request.headers.get(cfg.n8n_webhook_header_name, "").strip()
        if not provided or not hmac.compare_digest(provided, expected):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credencial interna inválida.")

    def _try_get_user(request: Request) -> dict | None:
        token = request.cookies.get(cfg.session_cookie_name, "")
        if not token:
            return None
        token_digest = hash_token(token, cfg.session_secret)
        now = utc_now_iso()
        with db.connection() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.email, u.display_name, u.phone, s.expires_at
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ?
                """,
                (token_digest,),
            ).fetchone()
            if row is None or row["expires_at"] <= now:
                if row is not None:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_digest,))
                return None
            return {
                "id": row["id"],
                "email": row["email"],
                "display_name": row["display_name"],
                "phone": row["phone"] or "",
            }

    def get_current_user(request: Request) -> dict:
        user = _try_get_user(request)
        if user is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inicia sesión para continuar.")
        return user

    def _upsert_inventory_items(items: list[dict]) -> list[dict]:
        now = utc_now_iso()
        normalized: list[dict] = []
        with db.connection() as conn:
            for item in items:
                pid = str(item.get("id") or item.get("producto_id") or "").strip().lower()
                if not pid:
                    continue
                raw_stock = item.get("stock")
                stock_val = int(raw_stock) if raw_stock is not None else None
                raw_price = item.get("precio")
                price_val = float(raw_price) if raw_price is not None else None
                raw_set_price = item.get("precio_set")
                set_price_val = float(raw_set_price) if raw_set_price is not None else None
                raw_piezas = item.get("piezas_set")
                piezas_val = int(raw_piezas) if raw_piezas is not None else None
                tamano_val = str(item.get("tamano") or "").strip()[:40]
                moneda = str(item.get("moneda") or "CRC").strip()[:8] or "CRC"
                sku = str(item.get("sku") or FIGURES_BY_ID.get(pid, {}).get("sku", "")).strip()[:40]
                agotado, removido, estado = _compute_stock_state(stock_val)
                conn.execute(
                    """
                    INSERT INTO inventory_cache (producto_id, sku, precio, precio_set, piezas_set, tamano, moneda, stock, estado, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(producto_id) DO UPDATE SET
                        sku = CASE WHEN excluded.sku <> '' THEN excluded.sku ELSE inventory_cache.sku END,
                        precio = COALESCE(excluded.precio, inventory_cache.precio),
                        precio_set = COALESCE(excluded.precio_set, inventory_cache.precio_set),
                        piezas_set = COALESCE(excluded.piezas_set, inventory_cache.piezas_set),
                        tamano = CASE WHEN excluded.tamano <> '' THEN excluded.tamano ELSE inventory_cache.tamano END,
                        moneda = excluded.moneda,
                        stock = excluded.stock,
                        estado = excluded.estado,
                        updated_at = excluded.updated_at
                    """,
                    (pid, sku, price_val, set_price_val, piezas_val, tamano_val, moneda, stock_val, estado, now),
                )

                # If n8n catalog webhook returns a dynamically added product, upsert into catalog_products too
                nombre = str(item.get("nombre") or item.get("name") or "").strip()
                ruta_imagen = str(item.get("ruta_imagen") or item.get("image") or "").strip()
                if pid not in FIGURES_BY_ID and nombre and ruta_imagen and SLUG_RE.match(pid):
                    cat_slug, sub_id, cat_label = _normalize_category_target(
                        str(item.get("categoria") or item.get("category") or "novedades"),
                        str(item.get("subtema") or item.get("subtheme") or ""),
                    )
                    bg = str(item.get("ruta_fondo") or item.get("background") or ruta_imagen).strip()
                    desc = str(item.get("descripcion") or item.get("description") or "").strip()[:400]
                    conn.execute(
                        """
                        INSERT INTO catalog_products
                            (id, sku, name, category, category_label, subtheme, description, tamano, image, background, precio, precio_set, piezas_set, moneda, stock, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(id) DO UPDATE SET
                            sku = CASE WHEN excluded.sku <> '' THEN excluded.sku ELSE catalog_products.sku END,
                            name = excluded.name,
                            category = excluded.category,
                            category_label = excluded.category_label,
                            subtheme = excluded.subtheme,
                            description = CASE WHEN excluded.description <> '' THEN excluded.description ELSE catalog_products.description END,
                            tamano = CASE WHEN excluded.tamano <> '' THEN excluded.tamano ELSE catalog_products.tamano END,
                            image = excluded.image,
                            background = excluded.background,
                            precio = excluded.precio,
                            precio_set = excluded.precio_set,
                            piezas_set = excluded.piezas_set,
                            moneda = excluded.moneda,
                            stock = excluded.stock,
                            updated_at = excluded.updated_at
                        """,
                        (
                            pid,
                            sku or f"FE-NV-{pid.upper()[:8]}",
                            nombre[:120],
                            cat_slug,
                            cat_label,
                            sub_id,
                            desc,
                            tamano_val,
                            ruta_imagen,
                            bg,
                            price_val or 0.0,
                            set_price_val,
                            piezas_val,
                            moneda,
                            stock_val if stock_val is not None else 0,
                            now,
                        ),
                    )
                elif pid not in FIGURES_BY_ID and stock_val is not None:
                    conn.execute(
                        "UPDATE catalog_products SET stock = ?, updated_at = ? WHERE id = ?",
                        (stock_val, now, pid),
                    )

                normalized.append(
                    {
                        "id": pid,
                        "sku": sku,
                        "precio": price_val,
                        "precio_set": set_price_val,
                        "piezas_set": piezas_val,
                        "tamano": tamano_val,
                        "moneda": moneda,
                        "stock": stock_val,
                        "agotado": agotado,
                        "removido": removido,
                        "estado": estado,
                    }
                )
        return normalized

    def _load_merged_catalog() -> list[dict]:
        with db.connection() as conn:
            inv_rows = conn.execute(
                "SELECT producto_id, sku, precio, precio_set, piezas_set, tamano, moneda, stock, estado FROM inventory_cache"
            ).fetchall()
            dyn_rows = conn.execute(
                """
                SELECT id, sku, name, category, category_label, subtheme, description, tamano,
                       image, background, precio, precio_set, piezas_set, moneda, stock
                FROM catalog_products
                ORDER BY updated_at DESC, name ASC
                """
            ).fetchall()

        inv_map = {r["producto_id"]: dict(r) for r in inv_rows}
        dyn_map = {r["id"]: dict(r) for r in dyn_rows}
        merged: list[dict] = []
        seen: set[str] = set()

        for base in FIGURES:
            pid = base["id"]
            seen.add(pid)
            dyn = dyn_map.get(pid, {})
            ov = inv_map.get(pid, {})
            stock = ov.get("stock") if ov.get("stock") is not None else dyn.get("stock")
            agotado, removido, estado = _compute_stock_state(stock)
            merged.append(
                {
                    **base,
                    **{k: dyn[k] for k in ("name", "description", "image", "background", "category", "category_label", "subtheme") if dyn.get(k)},
                    "sku": ov.get("sku") or dyn.get("sku") or base["sku"],
                    "precio": ov["precio"] if ov.get("precio") is not None else dyn.get("precio", base.get("precio")),
                    "precio_set": ov["precio_set"] if ov.get("precio_set") is not None else dyn.get("precio_set", base.get("precio_set")),
                    "piezas_set": ov["piezas_set"] if ov.get("piezas_set") is not None else dyn.get("piezas_set", base.get("piezas_set")),
                    "tamano": ov.get("tamano") or dyn.get("tamano") or base.get("tamano", ""),
                    "moneda": ov.get("moneda") or dyn.get("moneda") or base.get("moneda", "CRC"),
                    "stock": stock,
                    "agotado": agotado,
                    "removido": removido,
                    "estado": estado,
                }
            )

        for pid, dyn in dyn_map.items():
            if pid in seen:
                continue
            ov = inv_map.get(pid, {})
            stock = ov.get("stock") if ov.get("stock") is not None else dyn.get("stock")
            agotado, removido, estado = _compute_stock_state(stock)
            merged.append(
                {
                    **dyn,
                    "precio": ov["precio"] if ov.get("precio") is not None else dyn.get("precio"),
                    "precio_set": ov["precio_set"] if ov.get("precio_set") is not None else dyn.get("precio_set"),
                    "piezas_set": ov["piezas_set"] if ov.get("piezas_set") is not None else dyn.get("piezas_set"),
                    "tamano": ov.get("tamano") or dyn.get("tamano", ""),
                    "moneda": ov.get("moneda") or dyn.get("moneda", "CRC"),
                    "stock": stock,
                    "agotado": agotado,
                    "removido": removido,
                    "estado": estado,
                }
            )
        return merged

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    @app.get("/api/catalog")
    async def catalog(categoria: str | None = None, solo_disponibles: bool = False) -> dict:
        if cfg.webhook_url("catalogo_inventario"):
            n8n_cat = await fetch_catalog_from_n8n(
                cfg,
                categoria=categoria,
                solo_disponibles=solo_disponibles,
                transport=app.state.n8n_transport,
            )
            if n8n_cat.status == "ok" and isinstance(n8n_cat.data.get("productos"), list):
                _upsert_inventory_items(n8n_cat.data["productos"])

        all_figures = _load_merged_catalog()
        visible_all = [f for f in all_figures if not f.get("removido")]
        has_novedades = any(f["category"] == "novedades" for f in visible_all)
        visible_categories = [c for c in CATEGORIES if c["slug"] != "novedades" or has_novedades]

        enriched_figures = []
        for fig in visible_all:
            if categoria and fig["category"] != categoria:
                continue
            stock = fig.get("stock")
            if solo_disponibles and (stock is None or stock <= 0):
                continue
            enriched_figures.append(fig)

        return {
            "categories": visible_categories,
            "subthemes": SUBTHEMES,
            "figures": enriched_figures,
            "inventory_source": "n8n" if cfg.webhook_url("catalogo_inventario") else "local",
            "disclaimer": "Precios en colones (CRC) según catálogo vigente; existencias y remociones gestionadas vía n8n.",
        }

    @app.post("/api/inventory/check", dependencies=[Depends(require_csrf)])
    async def check_inventory(body: InventoryCheckRequest) -> dict:
        ids = [pid.strip().lower() for pid in body.producto_ids if pid.strip()][:30]
        if cfg.webhook_url("cantidad_producto"):
            res = await check_stock_from_n8n(cfg, producto_ids=ids, transport=app.state.n8n_transport)
            if res.status == "ok" and isinstance(res.data.get("existencias"), list):
                updated = _upsert_inventory_items(res.data["existencias"])
                return {"ok": True, "source": "n8n", "existencias": updated}

        with db.connection() as conn:
            placeholders = ",".join("?" for _ in ids)
            rows = conn.execute(
                f"SELECT producto_id, stock, estado FROM inventory_cache WHERE producto_id IN ({placeholders})",
                tuple(ids),
            ).fetchall()
        by_id = {r["producto_id"]: dict(r) for r in rows}
        out = []
        for pid in ids:
            stock = by_id.get(pid, {}).get("stock")
            agotado, removido, estado = _compute_stock_state(stock)
            out.append({"id": pid, "stock": stock, "agotado": agotado, "removido": removido, "estado": estado})
        return {"ok": True, "source": "cache", "existencias": out}

    @app.post("/api/internal/products", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_internal_secret)])
    async def internal_upsert_product(request: Request) -> dict:
        ctype = request.headers.get("content-type", "").lower()
        fields: dict[str, str] = {}
        image_upload: ValidatedMedia | None = None

        if "multipart/form-data" in ctype:
            raw_fields, raw_files = await parse_multipart_request(request, cfg.max_image_bytes + 512 * 1024)
            fields = {k: (v[0] if v else "") for k, v in raw_fields.items()}
            img_part = next(
                (f for f in raw_files if f.field_name in {"image", "imagen", "file"}),
                raw_files[0] if raw_files else None,
            )
            if img_part is not None:
                image_upload = validate_media_upload(
                    img_part.filename,
                    img_part.content_type,
                    img_part.data,
                    cfg,
                )
                if image_upload.media_type != "image":
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Solo se admiten imágenes auténticas (PNG, JPG, WEBP, GIF) para productos.",
                    )
        elif "application/json" in ctype:
            raw_json = await request.json()
            if not isinstance(raw_json, dict):
                raise HTTPException(status_code=400, detail="Se esperaba un objeto JSON.")
            fields = {str(k): ("" if v is None else str(v)) for k, v in raw_json.items()}
        else:
            raise HTTPException(status_code=415, detail="Usa multipart/form-data o application/json.")

        nombre = fields.get("nombre", fields.get("name", "")).strip()
        raw_id = fields.get("id", fields.get("producto_id", "")).strip().lower()
        slug = _slugify(raw_id or nombre)
        if not slug or not SLUG_RE.match(slug):
            raise HTTPException(status_code=400, detail="Identificador (id/slug) o nombre inválido.")
        if not nombre:
            raise HTTPException(status_code=400, detail="El nombre del producto es obligatorio.")

        try:
            precio = float(fields.get("precio", "0"))
            stock = int(fields.get("stock", "0"))
            raw_ps = fields.get("precio_set", "").strip()
            precio_set = float(raw_ps) if raw_ps else None
            raw_piezas = fields.get("piezas_set", "").strip()
            piezas_set = int(raw_piezas) if raw_piezas else None
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Precio o stock con formato numérico inválido.") from exc

        if precio < 0:
            raise HTTPException(status_code=400, detail="El precio individual no puede ser negativo.")
        if (precio_set is None) != (piezas_set is None):
            raise HTTPException(status_code=400, detail="precio_set y piezas_set deben enviarse juntos.")
        if precio_set is not None and (piezas_set is None or piezas_set < 2 or precio_set < 0 or precio_set > precio * piezas_set):
            raise HTTPException(status_code=400, detail="Datos de set completo incoherentes.")

        cat_slug, sub_id, cat_label = _normalize_category_target(
            fields.get("categoria", fields.get("category", "novedades")),
            fields.get("subtema", fields.get("subtheme", "")),
        )
        sku = fields.get("sku", f"FE-NV-{slug.upper()[:8]}").strip()[:40]
        descripcion = fields.get("descripcion", fields.get("description", "")).strip()[:400]
        tamano = fields.get("tamano", "").strip()[:40]
        moneda = (fields.get("moneda", "CRC").strip()[:8] or "CRC").upper()

        ruta_imagen = fields.get("ruta_imagen", fields.get("image", "")).strip()
        if image_upload is not None:
            ext = IMAGE_EXT_BY_MIME.get(image_upload.mime_type, ".png")
            productos_dir = (Path(cfg.web_dir) / "assets" / "productos").resolve()
            productos_dir.mkdir(parents=True, exist_ok=True)
            target_file = (productos_dir / f"{slug}{ext}").resolve()
            if not target_file.is_relative_to(productos_dir):
                raise HTTPException(status_code=400, detail="Ruta de imagen inválida.")
            target_file.write_bytes(image_upload.data)
            ruta_imagen = f"assets/productos/{slug}{ext}"

        elif ruta_imagen:
            if not ruta_imagen.startswith("assets/") or ".." in ruta_imagen or "\\" in ruta_imagen:
                raise HTTPException(status_code=400, detail="ruta_imagen debe iniciar en assets/ sin secuencias '..'.")

        if not ruta_imagen:
            raise HTTPException(status_code=400, detail="Envía el archivo de imagen o ruta_imagen.")
        ruta_fondo = fields.get("ruta_fondo", fields.get("background", "")).strip() or ruta_imagen
        if not ruta_fondo.startswith("assets/") or ".." in ruta_fondo or "\\" in ruta_fondo:
            raise HTTPException(status_code=400, detail="ruta_fondo debe iniciar en assets/ sin secuencias '..'.")

        now = utc_now_iso()
        agotado, removido, estado = _compute_stock_state(stock)
        with db.connection() as conn:
            conn.execute(
                """
                INSERT INTO catalog_products
                    (id, sku, name, category, category_label, subtheme, description, tamano, image, background, precio, precio_set, piezas_set, moneda, stock, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    sku = excluded.sku,
                    name = excluded.name,
                    category = excluded.category,
                    category_label = excluded.category_label,
                    subtheme = excluded.subtheme,
                    description = excluded.description,
                    tamano = excluded.tamano,
                    image = excluded.image,
                    background = excluded.background,
                    precio = excluded.precio,
                    precio_set = excluded.precio_set,
                    piezas_set = excluded.piezas_set,
                    moneda = excluded.moneda,
                    stock = excluded.stock,
                    updated_at = excluded.updated_at
                """,
                (
                    slug, sku, nombre[:120], cat_slug, cat_label, sub_id, descripcion, tamano,
                    ruta_imagen, ruta_fondo, precio, precio_set, piezas_set, moneda, stock, now,
                ),
            )

        _upsert_inventory_items(
            [
                {
                    "id": slug,
                    "sku": sku,
                    "precio": precio,
                    "precio_set": precio_set,
                    "piezas_set": piezas_set,
                    "tamano": tamano,
                    "moneda": moneda,
                    "stock": stock,
                }
            ]
        )

        return {
            "ok": True,
            "producto": {
                "id": slug,
                "sku": sku,
                "name": nombre[:120],
                "category": cat_slug,
                "category_label": cat_label,
                "subtheme": sub_id,
                "description": descripcion,
                "tamano": tamano,
                "image": ruta_imagen,
                "ruta_imagen": ruta_imagen,
                "background": ruta_fondo,
                "precio": precio,
                "precio_set": precio_set,
                "piezas_set": piezas_set,
                "moneda": moneda,
                "stock": stock,
                "agotado": agotado,
                "removido": removido,
                "estado": estado,
            },
        }

    @app.patch("/api/internal/products/{producto_id}/stock", dependencies=[Depends(require_internal_secret)])
    def internal_patch_stock(producto_id: str, body: InternalStockPatchRequest) -> dict:
        pid = producto_id.strip().lower()
        all_by_id = {f["id"]: f for f in _load_merged_catalog()}
        target = all_by_id.get(pid)
        if not target:
            raise HTTPException(status_code=404, detail="Producto no encontrado.")
        updated = _upsert_inventory_items([{"id": pid, "sku": target["sku"], "stock": body.stock}])[0]
        return {"ok": True, **updated}

    @app.delete("/api/internal/products/{producto_id}", dependencies=[Depends(require_internal_secret)])
    def internal_remove_product(producto_id: str) -> dict:
        pid = producto_id.strip().lower()
        all_by_id = {f["id"]: f for f in _load_merged_catalog()}
        target = all_by_id.get(pid)
        if not target:
            raise HTTPException(status_code=404, detail="Producto no encontrado.")
        updated = _upsert_inventory_items([{"id": pid, "sku": target["sku"], "stock": -1}])[0]
        return {"ok": True, **updated}

    @app.post("/api/auth/salt", dependencies=[Depends(require_csrf)])
    def auth_salt(body: SaltRequest, request: Request) -> dict:
        auth_limiter.check(f"salt:{_client_ip(request)}")
        email = _normalize_email(body.email)
        return {
            "client_salt": derive_client_salt(email, cfg.session_secret),
            "algorithm": "PBKDF2-HMAC-SHA256",
            "iterations": CLIENT_PBKDF2_ITERATIONS,
        }

    @app.post("/api/auth/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_csrf)])
    async def register(body: RegisterRequest, request: Request, response: Response) -> dict:
        auth_limiter.check(f"reg:{_client_ip(request)}")
        email = _normalize_email(body.email)
        client_hash = validate_client_password_hash(body.password_hash, body.client_salt)
        display_name = body.display_name.strip() or email.split("@", 1)[0]
        phone = body.phone.strip()[:32]

        user_id = uuid.uuid4().hex
        pw_hash = hash_password(client_hash)
        now = utc_now_iso()
        raw_token = generate_token()
        token_digest = hash_token(raw_token, cfg.session_secret)
        expires = (datetime.now(timezone.utc) + timedelta(seconds=cfg.session_ttl_seconds)).isoformat()

        with db.connection() as conn:
            existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if existing is not None:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya existe una cuenta con ese correo.")
            conn.execute(
                "INSERT INTO users (id, email, display_name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, email, display_name[:80], phone, pw_hash, now),
            )
            conn.execute(
                "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
                (uuid.uuid4().hex, user_id, token_digest, expires, now),
            )
            conn.execute(
                "INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (uuid.uuid4().hex, user_id, "Consulta de figuras", now, now),
            )

        if cfg.webhook_url("auth_registro"):
            await forward_auth_to_n8n(
                cfg,
                "auth_registro",
                {
                    "evento": "auth_registro",
                    "user_id": user_id,
                    "email": email,
                    "display_name": display_name[:80],
                    "telefono": phone,
                    "password_hash": pw_hash,
                    "client_salt": body.client_salt.strip().lower(),
                },
                transport=app.state.n8n_transport,
            )

        _set_session_cookie(response, raw_token, cfg)
        return {"user": {"id": user_id, "email": email, "display_name": display_name[:80], "phone": phone}}

    @app.post("/api/auth/login", dependencies=[Depends(require_csrf)])
    async def login(body: LoginRequest, request: Request, response: Response) -> dict:
        auth_limiter.check(f"login:{_client_ip(request)}")
        email = _normalize_email(body.email)
        client_hash = validate_client_password_hash(body.password_hash, body.client_salt)
        now = utc_now_iso()

        with db.connection() as conn:
            user = conn.execute(
                "SELECT id, email, display_name, phone, password_hash FROM users WHERE email = ?",
                (email,),
            ).fetchone()
            if user is None or not verify_password(client_hash, user["password_hash"]):
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Correo o contraseña incorrectos.")

            raw_token = generate_token()
            token_digest = hash_token(raw_token, cfg.session_secret)
            expires = (datetime.now(timezone.utc) + timedelta(seconds=cfg.session_ttl_seconds)).isoformat()
            conn.execute(
                "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
                (uuid.uuid4().hex, user["id"], token_digest, expires, now),
            )

        if cfg.webhook_url("auth_login"):
            await forward_auth_to_n8n(
                cfg,
                "auth_login",
                {
                    "evento": "auth_login",
                    "email": email,
                    "password_hash": client_hash,
                    "client_salt": body.client_salt.strip().lower(),
                },
                transport=app.state.n8n_transport,
            )

        _set_session_cookie(response, raw_token, cfg)
        return {
            "user": {
                "id": user["id"],
                "email": user["email"],
                "display_name": user["display_name"],
                "phone": user["phone"] or "",
            }
        }

    @app.post("/api/auth/logout", dependencies=[Depends(require_csrf)])
    def logout(request: Request, response: Response) -> dict:
        token = request.cookies.get(cfg.session_cookie_name, "")
        if token:
            token_digest = hash_token(token, cfg.session_secret)
            with db.connection() as conn:
                conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_digest,))
        response.delete_cookie(cfg.session_cookie_name, path="/")
        return {"ok": True}

    @app.get("/api/auth/me")
    def me(user: dict = Depends(get_current_user)) -> dict:
        return {
            "user": user,
            "webhooks_configured": cfg.webhooks_configured_map(),
            "media_limits": {
                "max_image_bytes": cfg.max_image_bytes,
                "max_audio_bytes": cfg.max_audio_bytes,
                "max_video_bytes": cfg.max_video_bytes,
                "max_total_upload_bytes": cfg.max_total_upload_bytes,
                "max_files_per_message": cfg.max_files_per_message,
            },
        }

    @app.get("/api/auth/session")
    def auth_session(request: Request) -> dict:
        user = _try_get_user(request)
        if user is None:
            return {"authenticated": False, "user": None}
        return {
            "authenticated": True,
            "user": user,
            "webhooks_configured": cfg.webhooks_configured_map(),
            "media_limits": {
                "max_image_bytes": cfg.max_image_bytes,
                "max_audio_bytes": cfg.max_audio_bytes,
                "max_video_bytes": cfg.max_video_bytes,
                "max_total_upload_bytes": cfg.max_total_upload_bytes,
                "max_files_per_message": cfg.max_files_per_message,
            },
        }

    @app.post("/api/auth/password-reset/request", dependencies=[Depends(require_csrf)])
    async def password_reset_request(body: PasswordResetRequestBody, request: Request) -> dict:
        auth_limiter.check(f"reset:{_client_ip(request)}")
        email = _normalize_email(body.email)
        now = utc_now_iso()
        expires = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        dev_token = None
        raw_token = None

        with db.connection() as conn:
            user = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if user is not None:
                raw_token = generate_token()
                token_digest = hash_token(raw_token, cfg.session_secret)
                conn.execute(
                    "INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
                    (uuid.uuid4().hex, user["id"], token_digest, expires, now),
                )
                if cfg.expose_reset_token_for_local_dev:
                    dev_token = raw_token

        if raw_token is not None and cfg.webhook_url("auth_recuperar_clave"):
            await forward_auth_to_n8n(
                cfg,
                "auth_recuperar_clave",
                {"evento": "auth_recuperar_clave", "accion": "solicitar", "email": email, "token": raw_token},
                transport=app.state.n8n_transport,
            )

        out = {
            "message": "Si existe una cuenta asociada a ese correo, se preparó un enlace de recuperación válido por 15 minutos."
        }
        if dev_token is not None:
            out["local_dev_token"] = dev_token
        return out

    @app.post("/api/auth/password-reset/confirm", dependencies=[Depends(require_csrf)])
    async def password_reset_confirm(
        body: PasswordResetConfirmBody,
        request: Request,
        response: Response,
    ) -> dict:
        auth_limiter.check(f"reset_ok:{_client_ip(request)}")
        email = _normalize_email(body.email)
        client_hash = validate_client_password_hash(body.new_password_hash, body.client_salt)
        token_digest = hash_token(body.token.strip(), cfg.session_secret)
        now = utc_now_iso()
        new_hash = hash_password(client_hash)

        with db.connection() as conn:
            row = conn.execute(
                """
                SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at
                FROM password_resets pr
                JOIN users u ON u.id = pr.user_id
                WHERE pr.token_hash = ? AND u.email = ?
                """,
                (token_digest, email),
            ).fetchone()
            if row is None or row["used_at"] is not None or row["expires_at"] <= now:
                raise HTTPException(status_code=400, detail="Token de recuperación inválido o expirado.")

            conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, row["user_id"]))
            conn.execute("UPDATE password_resets SET used_at = ? WHERE id = ?", (now, row["id"]))
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (row["user_id"],))

        if cfg.webhook_url("auth_recuperar_clave"):
            await forward_auth_to_n8n(
                cfg,
                "auth_recuperar_clave",
                {
                    "evento": "auth_recuperar_clave",
                    "accion": "confirmar",
                    "email": email,
                    "new_password_hash": new_hash,
                    "client_salt": body.client_salt.strip().lower(),
                },
                transport=app.state.n8n_transport,
            )

        response.delete_cookie(cfg.session_cookie_name, path="/")
        return {"message": "Contraseña actualizada. Inicia sesión nuevamente con tu nueva clave."}

    def _assert_conversation_owner(conn, conversation_id: str, user_id: str):
        conv = conn.execute(
            "SELECT id, user_id, title, created_at, updated_at FROM conversations WHERE id = ? AND user_id = ?",
            (conversation_id, user_id),
        ).fetchone()
        if conv is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversación no encontrada.")
        return conv

    @app.get("/api/conversations")
    async def list_conversations(user: dict = Depends(get_current_user)) -> dict:
        with db.connection() as conn:
            rows = conn.execute(
                "SELECT id, title, created_at, updated_at FROM conversations WHERE user_id = ? ORDER BY updated_at DESC",
                (user["id"],),
            ).fetchall()
        convs = [dict(r) for r in rows]
        history_source = "local"
        if cfg.webhook_url("chat_historial"):
            res = await forward_chat_history_to_n8n(
                cfg,
                user_id=user["id"],
                action="listar",
                transport=app.state.n8n_transport,
            )
            if res.status == "ok":
                history_source = "n8n"
                remote_convs = res.data.get("conversaciones")
                if isinstance(remote_convs, list) and remote_convs:
                    convs = remote_convs
        return {"conversations": convs, "history_source": history_source}

    @app.post("/api/conversations", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_csrf)])
    def create_conversation(body: ConversationCreateRequest, user: dict = Depends(get_current_user)) -> dict:
        title = body.title.strip() or "Nueva consulta"
        cid = uuid.uuid4().hex
        now = utc_now_iso()
        with db.connection() as conn:
            conn.execute(
                "INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (cid, user["id"], title[:120], now, now),
            )
        return {"conversation": {"id": cid, "title": title[:120], "created_at": now, "updated_at": now}}

    @app.get("/api/conversations/{conversation_id}")
    async def get_conversation(conversation_id: str, user: dict = Depends(get_current_user)) -> dict:
        with db.connection() as conn:
            conv = _assert_conversation_owner(conn, conversation_id, user["id"])
            msgs = conn.execute(
                """
                SELECT id, role, content, client_message_id, webhook_status, sources_json, created_at
                FROM messages
                WHERE conversation_id = ? AND user_id = ?
                ORDER BY created_at ASC
                """,
                (conversation_id, user["id"]),
            ).fetchall()
            atts = conn.execute(
                """
                SELECT id, message_id, media_type, original_name, mime_type, size_bytes, created_at
                FROM attachments
                WHERE conversation_id = ? AND user_id = ?
                ORDER BY created_at ASC
                """,
                (conversation_id, user["id"]),
            ).fetchall()
            reqs = conn.execute(
                """
                SELECT id, reference_code, summary, status, email_notice_status, created_at
                FROM operator_requests
                WHERE conversation_id = ? AND user_id = ?
                ORDER BY created_at DESC
                """,
                (conversation_id, user["id"]),
            ).fetchall()

        att_by_msg: dict[str, list[dict]] = {}
        for a in atts:
            item = dict(a)
            item["url"] = f"/api/attachments/{a['id']}"
            att_by_msg.setdefault(a["message_id"], []).append(item)

        formatted_msgs = []
        for m in msgs:
            d = dict(m)
            d["sources"] = json.loads(d.pop("sources_json") or "[]")
            d["attachments"] = att_by_msg.get(m["id"], [])
            formatted_msgs.append(d)

        history_source = "local"
        if cfg.webhook_url("chat_historial"):
            res = await forward_chat_history_to_n8n(
                cfg,
                user_id=user["id"],
                action="detalle",
                conversation_id=conversation_id,
                transport=app.state.n8n_transport,
            )
            if res.status == "ok":
                history_source = "n8n"
                remote_msgs = res.data.get("mensajes")
                if isinstance(remote_msgs, list) and remote_msgs:
                    formatted_msgs = remote_msgs

        return {
            "conversation": dict(conv),
            "messages": formatted_msgs,
            "operator_requests": [dict(r) for r in reqs],
            "history_source": history_source,
        }

    @app.delete("/api/conversations/{conversation_id}", dependencies=[Depends(require_csrf)])
    def delete_conversation(conversation_id: str, user: dict = Depends(get_current_user)) -> dict:
        with db.connection() as conn:
            _assert_conversation_owner(conn, conversation_id, user["id"])
            att_rows = conn.execute(
                "SELECT storage_relpath FROM attachments WHERE conversation_id = ? AND user_id = ?",
                (conversation_id, user["id"]),
            ).fetchall()
            conn.execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user["id"]))

        for r in att_rows:
            fp = (cfg.uploads_dir / r["storage_relpath"]).resolve()
            if fp.parent == cfg.uploads_dir.resolve() and fp.exists():
                fp.unlink(missing_ok=True)
        return {"ok": True}

    @app.post("/api/conversations/{conversation_id}/messages", dependencies=[Depends(require_csrf)])
    async def send_message(
        conversation_id: str,
        request: Request,
        user: dict = Depends(get_current_user),
    ) -> dict:
        chat_limiter.check(f"msg:{user['id']}")
        fields, files = await parse_multipart_request(request, cfg.max_total_upload_bytes)

        text = (fields.get("message") or [""])[0].strip()
        client_msg_id = (fields.get("client_message_id") or [""])[0].strip() or uuid.uuid4().hex
        if len(text) > 4000:
            raise HTTPException(status_code=400, detail="El mensaje no puede superar 4000 caracteres.")
        if not text and not files:
            raise HTTPException(status_code=400, detail="Escribe una consulta o adjunta imagen, audio o video.")
        if len(files) > cfg.max_files_per_message:
            raise HTTPException(
                status_code=400,
                detail=f"Máximo {cfg.max_files_per_message} archivos adjuntos por mensaje.",
            )

        with db.connection() as conn:
            _assert_conversation_owner(conn, conversation_id, user["id"])
            dup = conn.execute(
                """
                SELECT id, role, content, webhook_status, sources_json, created_at
                FROM messages
                WHERE conversation_id = ? AND user_id = ? AND client_message_id = ?
                """,
                (conversation_id, user["id"], client_msg_id),
            ).fetchone()
            if dup is not None:
                return {"deduplicated": True, "user_message": dict(dup), "assistant_message": None}

        validated_media: list[ValidatedMedia] = [
            validate_media_upload(part.filename, part.content_type, part.data, cfg) for part in files
        ]
        if sum(1 for m in validated_media if m.media_type == "image") > 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Solo se permite subir una imagen por mensaje.",
            )

        now = utc_now_iso()
        user_msg_id = uuid.uuid4().hex
        stored_atts: list[dict] = []

        with db.connection() as conn:
            _assert_conversation_owner(conn, conversation_id, user["id"])
            hist_rows = conn.execute(
                """
                SELECT role, content, created_at
                FROM messages
                WHERE conversation_id = ? AND user_id = ?
                ORDER BY created_at ASC
                """,
                (conversation_id, user["id"]),
            ).fetchall()
            recent_history = [dict(h) for h in hist_rows]

            conn.execute(
                """
                INSERT INTO messages (id, conversation_id, user_id, role, content, client_message_id, webhook_status, created_at)
                VALUES (?, ?, ?, 'user', ?, ?, 'accepted', ?)
                """,
                (user_msg_id, conversation_id, user["id"], text, client_msg_id, now),
            )
            for media in validated_media:
                att_id, rel_name = save_validated_media(media, cfg)
                conn.execute(
                    """
                    INSERT INTO attachments
                        (id, message_id, conversation_id, user_id, media_type, original_name, mime_type, size_bytes, sha256, storage_relpath, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        att_id,
                        user_msg_id,
                        conversation_id,
                        user["id"],
                        media.media_type,
                        media.original_name,
                        media.mime_type,
                        media.size_bytes,
                        media.sha256,
                        rel_name,
                        now,
                    ),
                )
                stored_atts.append(
                    {
                        "id": att_id,
                        "message_id": user_msg_id,
                        "media_type": media.media_type,
                        "original_name": media.original_name,
                        "mime_type": media.mime_type,
                        "size_bytes": media.size_bytes,
                        "url": f"/api/attachments/{att_id}",
                        "created_at": now,
                    }
                )
            conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))

        n8n_res = await forward_chat_to_n8n(
            cfg,
            user_id=user["id"],
            conversation_id=conversation_id,
            message_id=user_msg_id,
            idempotency_key=client_msg_id,
            message_text=text,
            attachments=validated_media,
            recent_history=recent_history,
            transport=app.state.n8n_transport,
        )

        assistant_msg = None
        reply_now = utc_now_iso()
        with db.connection() as conn:
            conn.execute(
                "UPDATE messages SET webhook_status = ? WHERE id = ? AND user_id = ?",
                (n8n_res.status, user_msg_id, user["id"]),
            )
            if n8n_res.status == "ok" and n8n_res.reply:
                a_id = uuid.uuid4().hex
                sources_str = json.dumps(n8n_res.sources, ensure_ascii=False)
                conn.execute(
                    """
                    INSERT INTO messages (id, conversation_id, user_id, role, content, webhook_status, sources_json, created_at)
                    VALUES (?, ?, ?, 'assistant', ?, 'ok', ?, ?)
                    """,
                    (a_id, conversation_id, user["id"], n8n_res.reply, sources_str, reply_now),
                )
                conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (reply_now, conversation_id))
                assistant_msg = {
                    "id": a_id,
                    "role": "assistant",
                    "content": n8n_res.reply,
                    "webhook_status": "ok",
                    "sources": n8n_res.sources,
                    "attachments": [],
                    "created_at": reply_now,
                }

        return {
            "deduplicated": False,
            "webhook_status": n8n_res.status,
            "webhook_detail": n8n_res.detail,
            "sentimiento": n8n_res.sentimiento,
            "user_message": {
                "id": user_msg_id,
                "role": "user",
                "content": text,
                "client_message_id": client_msg_id,
                "webhook_status": n8n_res.status,
                "sources": [],
                "attachments": stored_atts,
                "created_at": now,
            },
            "assistant_message": assistant_msg,
        }

    @app.get("/api/attachments/{attachment_id}")
    def download_attachment(attachment_id: str, user: dict = Depends(get_current_user)) -> FileResponse:
        with db.connection() as conn:
            row = conn.execute(
                """
                SELECT original_name, mime_type, storage_relpath
                FROM attachments
                WHERE id = ? AND user_id = ?
                """,
                (attachment_id, user["id"]),
            ).fetchone()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Adjunto no encontrado.")

        target = (cfg.uploads_dir / row["storage_relpath"]).resolve()
        if target.parent != cfg.uploads_dir.resolve() or not target.exists():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo no disponible.")

        return FileResponse(
            path=target,
            media_type=row["mime_type"],
            filename=row["original_name"],
            content_disposition_type="inline" if row["mime_type"].startswith(("image/", "audio/", "video/")) else "attachment",
            headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
        )

    @app.post(
        "/api/conversations/{conversation_id}/requests",
        status_code=status.HTTP_201_CREATED,
        dependencies=[Depends(require_csrf)],
    )
    async def create_operator_request(
        conversation_id: str,
        body: OperatorSupportRequest,
        user: dict = Depends(get_current_user),
    ) -> dict:
        chat_limiter.check(f"req:{user['id']}")
        summary = body.summary.strip()
        req_id = uuid.uuid4().hex
        ref_code = f"SOL-{req_id[:6].upper()}"
        now = utc_now_iso()

        with db.connection() as conn:
            _assert_conversation_owner(conn, conversation_id, user["id"])
            existing = conn.execute(
                """
                SELECT id, reference_code, summary, status, email_notice_status, created_at
                FROM operator_requests
                WHERE user_id = ? AND idempotency_key = ?
                """,
                (user["id"], body.idempotency_key),
            ).fetchone()
            if existing is not None:
                return {"deduplicated": True, "request": dict(existing)}

            conn.execute(
                """
                INSERT INTO operator_requests
                    (id, reference_code, user_id, conversation_id, summary, idempotency_key, status, email_notice_status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'recibida', 'pendiente', ?)
                """,
                (req_id, ref_code, user["id"], conversation_id, summary, body.idempotency_key, now),
            )

        notice_status = await forward_operator_request_to_n8n(
            cfg,
            reference_code=ref_code,
            user_id=user["id"],
            email_cliente=user["email"],
            conversation_id=conversation_id,
            summary=summary,
            idempotency_key=body.idempotency_key,
            transport=app.state.n8n_transport,
        )

        with db.connection() as conn:
            conn.execute(
                "UPDATE operator_requests SET email_notice_status = ? WHERE id = ? AND user_id = ?",
                (notice_status, req_id, user["id"]),
            )
            saved = conn.execute(
                """
                SELECT id, reference_code, summary, status, email_notice_status, created_at
                FROM operator_requests
                WHERE id = ? AND user_id = ?
                """,
                (req_id, user["id"]),
            ).fetchone()

        return {"deduplicated": False, "request": dict(saved)}

    @app.post("/api/orders", dependencies=[Depends(require_csrf)])
    async def create_order(body: OrderCreateRequest, request: Request) -> dict:
        chat_limiter.check(f"ord:{_client_ip(request)}")
        if (body.latitud is None) != (body.longitud is None):
            raise HTTPException(status_code=400, detail="Las coordenadas deben incluir latitud y longitud.")

        session_user = _try_get_user(request)
        if session_user is not None:
            email = _normalize_email(session_user["email"])
            nombre = (session_user["display_name"] or email.split("@", 1)[0]).strip()[:80]
            telefono = (session_user.get("phone") or "").strip()[:32]
            if not telefono and body.telefono.strip():
                telefono = body.telefono.strip()[:32]
                with db.connection() as conn:
                    conn.execute("UPDATE users SET phone = ? WHERE id = ?", (telefono, session_user["id"]))
        else:
            email = _normalize_email(body.email)
            nombre = body.nombre.strip()[:80]
            telefono = body.telefono.strip()[:32]
            if not nombre:
                raise HTTPException(status_code=400, detail="Ingresa el nombre del cliente.")
        if not telefono:
            raise HTTPException(status_code=400, detail="Ingresa un número de contacto válido.")

        with db.connection() as conn:
            dup = conn.execute(
                """
                SELECT pedido_id, estado, ticket_enviado, ticket_numero, calendario_sincronizado, total, moneda
                FROM orders
                WHERE idempotency_key = ?
                """,
                (body.idempotency_key,),
            ).fetchone()
            if dup is not None:
                d = dict(dup)
                d["ticket_enviado"] = bool(d["ticket_enviado"])
                d["calendario_sincronizado"] = bool(d["calendario_sincronizado"])
                return {
                    "ok": bool(d["ticket_enviado"]),
                    "deduplicated": True,
                    "stock_updated": False,
                    **d,
                    "inventario_actualizado": [],
                    "mensaje": "Pedido ya procesado anteriormente.",
                }

        catalog_by_id = {f["id"]: f for f in _load_merged_catalog()}
        order_items = []
        total = 0.0
        moneda = "CRC"
        for item in body.items:
            fig = catalog_by_id.get(item.producto_id.strip().lower())
            if not fig:
                raise HTTPException(status_code=400, detail=f"Producto desconocido: {item.producto_id}")
            stock = fig.get("stock")
            if fig.get("removido") or (stock is not None and stock <= -1):
                raise HTTPException(status_code=410, detail=f"'{fig['name']}' fue retirado del catálogo.")
            if stock is not None and stock <= 0:
                raise HTTPException(status_code=409, detail=f"'{fig['name']}' se encuentra agotado.")
            if stock is not None and item.cantidad > stock:
                raise HTTPException(status_code=409, detail=f"Solo quedan {stock} unidades de '{fig['name']}'.")

            calc = calculate_item_pricing(
                fig.get("precio"),
                fig.get("precio_set"),
                fig.get("piezas_set"),
                item.cantidad,
            )
            moneda = fig.get("moneda") or moneda
            total += calc.subtotal
            order_items.append(
                {
                    "producto_id": fig["id"],
                    "sku": fig["sku"],
                    "nombre": fig["name"],
                    "modalidad": "set_completo" if calc.es_set_completo else "individual",
                    "cantidad": item.cantidad,
                    "precio_individual": calc.precio_individual,
                    "descuento_pct": calc.descuento_pct,
                    "descuento_total": calc.descuento_total,
                    "es_set_completo": calc.es_set_completo,
                    "precio_unitario": calc.precio_unitario,
                    "subtotal": calc.subtotal,
                }
            )
        total = round(total, 2)
        detalles_dir = body.detalles_direccion.strip()[:400]

        n8n_payload = {
            "evento": "pedido_compra",
            "idempotency_key": body.idempotency_key,
            "usuario": {
                "id": session_user["id"] if session_user else None,
                "email": email,
                "nombre": nombre,
                "telefono": telefono,
                "autenticado": session_user is not None,
            },
            "entrega": {
                "latitud": body.latitud,
                "longitud": body.longitud,
                "detalles_direccion": detalles_dir,
            },
            "items": order_items,
            "moneda": moneda,
            "total": total,
            "notas": body.notas.strip()[:400],
            "fecha_preferida": body.fecha_preferida.strip()[:32],
        }

        n8n_res = await forward_order_to_n8n(cfg, n8n_payload, transport=app.state.n8n_transport)
        if n8n_res.status != "ok":
            return {
                "ok": False,
                "status": n8n_res.status,
                "ticket_enviado": False,
                "stock_updated": False,
                "inventario_actualizado": [],
                "detail": n8n_res.detail,
            }

        data = dict(n8n_res.data)
        ticket_sent = bool(data.get("ticket_enviado"))
        if not ticket_sent and cfg.webhook_url("ticket_correo"):
            ticket_res = await forward_ticket_email_to_n8n(
                cfg,
                {
                    "evento": "ticket_correo",
                    "pedido_id": str(data.get("pedido_id") or ""),
                    "idempotency_key": body.idempotency_key,
                    "usuario": n8n_payload["usuario"],
                    "entrega": n8n_payload["entrega"],
                    "items": order_items,
                    "moneda": moneda,
                    "total": total,
                    "notas": n8n_payload["notas"],
                },
                transport=app.state.n8n_transport,
            )
            if ticket_res.status == "ok":
                for k in ("ticket_enviado", "ticket_numero", "inventario_actualizado", "mensaje", "pedido_id", "estado"):
                    if k in ticket_res.data:
                        data[k] = ticket_res.data[k]
                ticket_sent = bool(data.get("ticket_enviado"))

        if not ticket_sent:
            return {
                "ok": False,
                "status": "ticket_pending",
                "ticket_enviado": False,
                "stock_updated": False,
                "pedido_id": data.get("pedido_id", ""),
                "inventario_actualizado": [],
                "detail": str(
                    data.get("mensaje")
                    or data.get("message")
                    or "El tiquete electrónico por correo aún no se confirmó; las cifras de inventario no se actualizaron."
                ),
            }

        # ONLY after n8n confirms ticket_enviado == True do we update inventory figures and persist the order!
        updated_inv = []
        raw_inv = data.get("inventario_actualizado")
        if isinstance(raw_inv, list):
            updated_inv = _upsert_inventory_items(raw_inv)

        pedido_id = str(data.get("pedido_id") or f"PED-{uuid.uuid4().hex[:8].upper()}")
        ticket_numero = str(data.get("ticket_numero") or f"TCK-{pedido_id}")
        estado = str(data.get("estado") or "completado")
        cal_sync = bool(data.get("calendario_sincronizado", False))
        now = utc_now_iso()

        with db.connection() as conn:
            conn.execute(
                """
                INSERT INTO orders
                    (id, pedido_id, user_id, email, nombre, telefono, latitud, longitud, detalles_direccion, items_json, total, moneda, estado, ticket_enviado, ticket_numero, calendario_sincronizado, idempotency_key, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
                """,
                (
                    uuid.uuid4().hex,
                    pedido_id,
                    session_user["id"] if session_user else None,
                    email,
                    nombre,
                    telefono,
                    body.latitud,
                    body.longitud,
                    detalles_dir,
                    json.dumps(order_items, ensure_ascii=False),
                    total,
                    moneda,
                    estado,
                    ticket_numero,
                    1 if cal_sync else 0,
                    body.idempotency_key,
                    now,
                ),
            )

        return {
            "ok": True,
            "status": "ok",
            "deduplicated": False,
            "pedido_id": pedido_id,
            "estado": estado,
            "ticket_enviado": True,
            "ticket_numero": ticket_numero,
            "calendario_sincronizado": cal_sync,
            "stock_updated": True,
            "inventario_actualizado": updated_inv,
            "total": total,
            "moneda": moneda,
            "mensaje": str(data.get("mensaje") or "Compra registrada y tiquete electrónico enviado al correo."),
        }

    @app.get("/api/orders")
    async def list_orders(user: dict = Depends(get_current_user)) -> dict:
        if cfg.webhook_url("estado_pedidos"):
            res = await forward_orders_list_to_n8n(cfg, user["id"], transport=app.state.n8n_transport)
            if res.status == "ok" and isinstance(res.data.get("pedidos"), list):
                normalized_orders = []
                for row in res.data["pedidos"]:
                    if not isinstance(row, dict):
                        continue
                    item = dict(row)
                    item["pedido_id"] = str(row.get("pedido_id") or row.get("id") or "")
                    item["estado"] = str(row.get("estado") or "pendiente")
                    item["moneda"] = str(row.get("moneda") or "CRC")
                    item["ticket_enviado"] = bool(row.get("ticket_enviado"))
                    item["ticket_numero"] = str(row.get("ticket_numero") or "")
                    item["calendario_sincronizado"] = bool(row.get("calendario_sincronizado"))
                    normalized_orders.append(item)
                return {"ok": True, "source": "n8n", "pedidos": normalized_orders}

        with db.connection() as conn:
            rows = conn.execute(
                """
                SELECT pedido_id, email, nombre, items_json, total, moneda, estado, ticket_enviado, ticket_numero, calendario_sincronizado, created_at
                FROM orders
                WHERE user_id = ?
                ORDER BY created_at DESC
                """,
                (user["id"],),
            ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["items"] = json.loads(d.pop("items_json"))
            d["ticket_enviado"] = bool(d["ticket_enviado"])
            d["calendario_sincronizado"] = bool(d["calendario_sincronizado"])
            out.append(d)
        return {"ok": True, "source": "local", "pedidos": out}

    @app.post("/api/orders/{pedido_id}/calendar", dependencies=[Depends(require_csrf)])
    async def sync_order_calendar(
        pedido_id: str,
        body: CalendarSyncRequest,
        user: dict = Depends(get_current_user),
    ) -> dict:
        with db.connection() as conn:
            order = conn.execute(
                "SELECT pedido_id FROM orders WHERE pedido_id = ? AND user_id = ?",
                (pedido_id, user["id"]),
            ).fetchone()
            if order is None:
                raise HTTPException(status_code=404, detail="Pedido no encontrado.")

        res = await forward_calendar_to_n8n(
            cfg,
            {
                "evento": "calendario_pedido",
                "pedido_id": pedido_id,
                "fecha": body.fecha,
                "zona_horaria": body.zona_horaria,
                "idempotency_key": body.idempotency_key,
            },
            transport=app.state.n8n_transport,
        )
        if res.status != "ok":
            return {"ok": False, "status": res.status, "sincronizado": False, "detail": res.detail}

        synced = bool(res.data.get("sincronizado", True))
        with db.connection() as conn:
            conn.execute(
                "UPDATE orders SET calendario_sincronizado = ? WHERE pedido_id = ? AND user_id = ?",
                (1 if synced else 0, pedido_id, user["id"]),
            )
        return {"ok": True, "sincronizado": synced, "evento_calendario_id": res.data.get("evento_calendario_id", "")}

    @app.post("/api/orders/{pedido_id}/ticket", dependencies=[Depends(require_csrf)])
    async def trigger_order_ticket(pedido_id: str, user: dict = Depends(get_current_user)) -> dict:
        with db.connection() as conn:
            order = conn.execute(
                """
                SELECT pedido_id, email, nombre, items_json, total, moneda, ticket_numero, idempotency_key
                FROM orders
                WHERE pedido_id = ? AND user_id = ?
                """,
                (pedido_id, user["id"]),
            ).fetchone()
            if order is None:
                raise HTTPException(status_code=404, detail="Pedido no encontrado.")

        res = await forward_ticket_email_to_n8n(
            cfg,
            {
                "evento": "ticket_correo",
                "pedido_id": order["pedido_id"],
                "idempotency_key": order["idempotency_key"],
                "usuario": {"id": user["id"], "email": order["email"], "nombre": order["nombre"]},
                "items": json.loads(order["items_json"]),
                "moneda": order["moneda"],
                "total": order["total"],
                "ticket_numero": order["ticket_numero"],
            },
            transport=app.state.n8n_transport,
        )
        if res.status != "ok":
            return {"ok": False, "status": res.status, "ticket_enviado": False, "detail": res.detail}

        ticket_sent = bool(res.data.get("ticket_enviado", True))
        ticket_num = str(res.data.get("ticket_numero") or order["ticket_numero"] or "")
        with db.connection() as conn:
            conn.execute(
                "UPDATE orders SET ticket_enviado = ?, ticket_numero = ? WHERE pedido_id = ? AND user_id = ?",
                (1 if ticket_sent else 0, ticket_num, pedido_id, user["id"]),
            )
        return {
            "ok": True,
            "status": "ok",
            "pedido_id": pedido_id,
            "ticket_enviado": ticket_sent,
            "ticket_numero": ticket_num,
            "mensaje": str(res.data.get("mensaje") or "Tiquete procesado por ticket_correo."),
        }

    web_root = Path(cfg.web_dir).resolve()
    allowed_web_files = {
        "/": ("index.html", "text/html; charset=utf-8"),
        "/index.html": ("index.html", "text/html; charset=utf-8"),
        "/categorias.html": ("categorias.html", "text/html; charset=utf-8"),
        "/asistente.html": ("asistente.html", "text/html; charset=utf-8"),
        "/styles.css": ("styles.css", "text/css; charset=utf-8"),
        "/frames.css": ("frames.css", "text/css; charset=utf-8"),
        "/catalog-data.js": ("catalog-data.js", "application/javascript; charset=utf-8"),
        "/frames.js": ("frames.js", "application/javascript; charset=utf-8"),
        "/map-picker.js": ("map-picker.js", "application/javascript; charset=utf-8"),
        "/media-capture.js": ("media-capture.js", "application/javascript; charset=utf-8"),
        "/main.js": ("main.js", "application/javascript; charset=utf-8"),
        "/categorias.js": ("categorias.js", "application/javascript; charset=utf-8"),
        "/asistente.js": ("asistente.js", "application/javascript; charset=utf-8"),
    }

    if web_root.exists():
        for route_path, (filename, media_type) in allowed_web_files.items():
            file_path = web_root / filename

            def _make_handler(fp: Path, mtype: str):
                def _serve_file() -> FileResponse:
                    if not fp.exists():
                        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archivo no encontrado.")
                    return FileResponse(path=fp, media_type=mtype)

                return _serve_file

            app.add_api_route(route_path, _make_handler(file_path, media_type), methods=["GET"], include_in_schema=False)

        if (web_root / "assets").exists():
            app.mount("/assets", StaticFiles(directory=str(web_root / "assets")), name="assets")
        if (web_root / "vendor").exists():
            app.mount("/vendor", StaticFiles(directory=str(web_root / "vendor")), name="vendor")

    return app


app = create_app()
