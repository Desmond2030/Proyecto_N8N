# Especificación de la entrega PostgreSQL

Etapa: 2026-12-06. Carpeta raíz solicitada: `base_datos/`. Toda la entrega y su documentación se mantienen aquí, sin referencias añadidas en la API.

- **Solicitud / historias:** DDL mínimo de siete entidades y operaciones SQL para n8n; relacionado con catálogo, inventario, pedidos, calendario, solicitudes y cuentas (API-01, API-03, API-04, API-05, API-07, API-09 y API-10).
- **Estado:** scripts implementados y verificados localmente en PostgreSQL 18.1; despliegue PostgreSQL 17 e integración con servicios reales pendientes.
- **Historia:** como operador, quiero registrar pedidos y movimientos consistentes para sincronizar disponibilidad después de confirmar el correo del tiquete.
- **Alcance:** `clientes`, `catalogo_productos` (con sets, tamaños, rutas de imagen y 3 estados de stock), `movimientos_inventario`, `pedidos` (con teléfono y contacto vinculado o invitado), `pedido_items` (con descuento progresivo), `logistica_entregas` (con `telefono_contacto`, `latitud`, `longitud` y detalles de dirección) y `solicitudes_operador`; creación de base, seed inicial (`04_seed_catalogo.sql`), índices, funciones, once consultas parametrizadas, diagrama y pruebas SQL.
- **Decisiones:** UUID salvo slug TEXT del catálogo; pgcrypto; TIMESTAMPTZ y sesiones UTC; `stock = -1` para baja lógica (`removido`); precios progresivos entre compra individual y set completo en `calcular_precio_item()`; enrutamiento de categorías desconocidas en `upsert_producto()` hacia `novedades`.
- **Criterios:** preparación con bloqueo y stock suficiente, sin descuento; confirmación después de SMTP con nuevo bloqueo, descuento y kardex en una transacción; reintentos idénticos sin duplicar efectos; clave reutilizada con contenido distinto rechazada; fallo de stock revierte todos los cambios de la confirmación; rechazo de productos removidos y parejas incompletas de coordenadas.
- **Errores cubiertos:** items vacíos/repetidos, cantidades fraccionarias, moneda incompatible, stock insuficiente, reutilización conflictiva de claves, tiquete distinto en reintento, ajuste de signo inválido y zona horaria inexistente.
- **Límite:** no hay reservas entre nodos ni transacción distribuida SMTP/PostgreSQL; el flujo debe reconciliar correos aceptados cuyo pedido no pudo confirmarse.
- **Contratos / permisos:** conservar contratos de webhook existentes, credenciales/verificadores solo en servidor; rol dedicado de n8n sin escritura directa en pedidos/inventario; no se modifica la API Python.
- **Dependencias / reproducción:** PostgreSQL 17 objetivo; pruebas ejecutadas con 18.1 instalado. Extensión pgcrypto y Python estándar para el verificador; instalación y comandos en [README.md](README.md).
- **Fuera de alcance:** reservas, pagos, recepción de proveedores, migración SQLite, nuevos endpoints y flujos activos de Telegram/SMTP/Calendar.
- **Evidencia:** pruebas de integridad, atomicidad y concurrencia en [tests](tests/verificar.py); resultados y límites en [README.md](README.md). Registro de asistencia en [Uso de IA](Uso%20de%20IA.md).
