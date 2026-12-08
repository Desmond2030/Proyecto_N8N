"""SQLite persistence layer with strictly parameterized queries and user isolation."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
import sqlite3
from typing import Iterator


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    client_message_id TEXT,
    webhook_status TEXT NOT NULL DEFAULT 'none',
    sources_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (conversation_id, client_message_id)
);

CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'audio', 'video')),
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    storage_relpath TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS operator_requests (
    id TEXT PRIMARY KEY,
    reference_code TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    summary TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('recibida', 'en_revision', 'resuelta')),
    email_notice_status TEXT NOT NULL CHECK (email_notice_status IN ('pendiente', 'enviado', 'omitido_sin_webhook', 'error_temporal')),
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS catalog_products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    category_label TEXT NOT NULL,
    subtheme TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    tamano TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    background TEXT NOT NULL DEFAULT '',
    precio REAL NOT NULL DEFAULT 0,
    precio_set REAL,
    piezas_set INTEGER,
    moneda TEXT NOT NULL DEFAULT 'CRC',
    stock INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory_cache (
    producto_id TEXT PRIMARY KEY,
    sku TEXT NOT NULL DEFAULT '',
    precio REAL,
    precio_set REAL,
    piezas_set INTEGER,
    tamano TEXT NOT NULL DEFAULT '',
    moneda TEXT NOT NULL DEFAULT 'CRC',
    stock INTEGER,
    estado TEXT NOT NULL DEFAULT 'por_confirmar',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL UNIQUE,
    user_id TEXT,
    email TEXT NOT NULL,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL DEFAULT '',
    latitud REAL,
    longitud REAL,
    detalles_direccion TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    total REAL NOT NULL DEFAULT 0,
    moneda TEXT NOT NULL DEFAULT 'CRC',
    estado TEXT NOT NULL,
    ticket_enviado INTEGER NOT NULL DEFAULT 0,
    ticket_numero TEXT NOT NULL DEFAULT '',
    calendario_sincronizado INTEGER NOT NULL DEFAULT 0,
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_conv_user ON conversations(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_att_msg ON attachments(message_id);
CREATE INDEX IF NOT EXISTS idx_req_conv ON operator_requests(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
"""


class Database:
    """Thread-safe SQLite wrapper using explicit per-operation transactions."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init_schema(self) -> None:
        migrations = {
            "users": [("phone", "TEXT NOT NULL DEFAULT ''")],
            "inventory_cache": [
                ("precio_set", "REAL"),
                ("piezas_set", "INTEGER"),
                ("tamano", "TEXT NOT NULL DEFAULT ''"),
            ],
            "orders": [
                ("telefono", "TEXT NOT NULL DEFAULT ''"),
                ("latitud", "REAL"),
                ("longitud", "REAL"),
                ("detalles_direccion", "TEXT NOT NULL DEFAULT ''"),
            ],
        }
        with self._connect() as conn:
            conn.executescript(SCHEMA_SQL)
            for table, cols in migrations.items():
                existing = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
                for col_name, col_def in cols:
                    if col_name not in existing:
                        conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}")

    @contextmanager
    def connection(self) -> Iterator[sqlite3.Connection]:
        conn = self._connect()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
