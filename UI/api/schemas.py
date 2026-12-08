"""Pydantic request schemas for the shared F&E Anime Figures API."""

from __future__ import annotations

from pydantic import BaseModel, Field


class SaltRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)
    password_hash: str = Field(min_length=64, max_length=160)
    client_salt: str = Field(min_length=32, max_length=64)
    display_name: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=32)


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)
    password_hash: str = Field(min_length=64, max_length=160)
    client_salt: str = Field(min_length=32, max_length=64)


class PasswordResetRequestBody(BaseModel):
    email: str = Field(min_length=5, max_length=160)


class PasswordResetConfirmBody(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    email: str = Field(min_length=5, max_length=160)
    new_password_hash: str = Field(min_length=64, max_length=160)
    client_salt: str = Field(min_length=32, max_length=64)


class ConversationCreateRequest(BaseModel):
    title: str = Field(default="Nueva consulta", max_length=120)


class OperatorSupportRequest(BaseModel):
    summary: str = Field(min_length=5, max_length=1200)
    idempotency_key: str = Field(min_length=6, max_length=120)


class InventoryCheckRequest(BaseModel):
    producto_ids: list[str] = Field(min_length=1, max_length=30)


class OrderItemInput(BaseModel):
    producto_id: str = Field(min_length=1, max_length=64)
    cantidad: int = Field(ge=1, le=50)
    modalidad: str = Field(default="individual", max_length=20)


class OrderCreateRequest(BaseModel):
    items: list[OrderItemInput] = Field(min_length=1, max_length=20)
    email: str = Field(default="", max_length=160)
    nombre: str = Field(default="", max_length=80)
    telefono: str = Field(default="", max_length=32)
    latitud: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitud: float | None = Field(default=None, ge=-180.0, le=180.0)
    detalles_direccion: str = Field(default="", max_length=400)
    notas: str = Field(default="", max_length=400)
    fecha_preferida: str = Field(default="", max_length=32)
    idempotency_key: str = Field(min_length=6, max_length=120)


class InternalStockPatchRequest(BaseModel):
    stock: int = Field(ge=-1000, le=100000)
    nota: str = Field(default="", max_length=240)


class CalendarSyncRequest(BaseModel):
    fecha: str = Field(min_length=8, max_length=32)
    zona_horaria: str = Field(default="America/Costa_Rica", max_length=64)
    idempotency_key: str = Field(min_length=6, max_length=120)
