"""Authoritative progressive set pricing calculator (mirrors PostgreSQL calcular_precio_item)."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


Q2 = Decimal("0.01")
Q4 = Decimal("0.0001")


@dataclass(frozen=True, slots=True)
class ItemPricingBreakdown:
    precio_individual: float
    descuento_pct: float
    descuento_total: float
    precio_unitario: float
    subtotal: float
    es_set_completo: bool


def calculate_item_pricing(
    precio_individual: float | Decimal | None,
    precio_set: float | Decimal | None,
    piezas_set: int | None,
    cantidad: int,
) -> ItemPricingBreakdown:
    """Compute exact progressive discount per added figure up to full-set price."""
    if cantidad <= 0:
        raise ValueError("La cantidad debe ser positiva.")

    unit = Decimal(str(precio_individual or 0)).quantize(Q2, rounding=ROUND_HALF_UP)
    qty = Decimal(cantidad)
    base_total = (unit * qty).quantize(Q2, rounding=ROUND_HALF_UP)

    if (
        precio_set is None
        or piezas_set is None
        or piezas_set < 2
        or cantidad <= 1
        or unit <= Decimal("0")
    ):
        return ItemPricingBreakdown(
            precio_individual=float(unit),
            descuento_pct=0.0,
            descuento_total=0.0,
            precio_unitario=float(unit),
            subtotal=float(base_total),
            es_set_completo=False,
        )

    set_price = Decimal(str(precio_set)).quantize(Q2, rounding=ROUND_HALF_UP)
    pieces = Decimal(piezas_set)
    full_set_list = unit * pieces
    if set_price > full_set_list or full_set_list <= Decimal("0"):
        return ItemPricingBreakdown(
            precio_individual=float(unit),
            descuento_pct=0.0,
            descuento_total=0.0,
            precio_unitario=float(unit),
            subtotal=float(base_total),
            es_set_completo=False,
        )

    d_full = (full_set_list - set_price) / full_set_list

    if cantidad % piezas_set == 0:
        sets_count = Decimal(cantidad // piezas_set)
        subtotal = (set_price * sets_count).quantize(Q2, rounding=ROUND_HALF_UP)
        discount_pct = (d_full * Decimal("100")).quantize(Q4, rounding=ROUND_HALF_UP)
        es_set_completo = True
    else:
        capped_steps = Decimal(min(cantidad, piezas_set) - 1)
        ratio = d_full * capped_steps / Decimal(piezas_set - 1)
        subtotal = (base_total * (Decimal("1") - ratio)).quantize(Q2, rounding=ROUND_HALF_UP)
        discount_pct = (ratio * Decimal("100")).quantize(Q4, rounding=ROUND_HALF_UP)
        es_set_completo = cantidad >= piezas_set

    discount_total = max(Decimal("0.00"), (base_total - subtotal).quantize(Q2, rounding=ROUND_HALF_UP))
    eff_unit = (subtotal / qty).quantize(Q2, rounding=ROUND_HALF_UP)

    return ItemPricingBreakdown(
        precio_individual=float(unit),
        descuento_pct=float(discount_pct),
        descuento_total=float(discount_total),
        precio_unitario=float(eff_unit),
        subtotal=float(subtotal),
        es_set_completo=es_set_completo,
    )
