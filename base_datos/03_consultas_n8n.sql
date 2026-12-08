-- Plantillas: ejecutar cada bloque en un nodo Postgres separado.
-- $1, $2, ... son Query Parameters, nunca concatenación de texto del usuario.
-- No ejecutar este archivo completo con psql: sus parámetros los aporta n8n.

-- 1. Preparar pedido: clave, email, nombre, items JSON, cliente UUID o NULL,
--    moneda, notas, teléfono contacto, latitud, longitud y detalles dirección.
SELECT * FROM public.preparar_pedido(
    $1::TEXT, $2::TEXT, $3::TEXT, $4::JSONB, $5::UUID, $6::TEXT, $7::TEXT,
    $8::TEXT, $9::DOUBLE PRECISION, $10::DOUBLE PRECISION, $11::TEXT
);

-- 2. Solo después de aceptación SMTP: UUID de pedido, número estable de
--    tiquete y fecha original de aceptación con offset/Z.
SELECT * FROM public.confirmar_ticket($1::UUID, $2::TEXT, $3::TIMESTAMPTZ);

-- 3. Respuesta del webhook pedido_compra: $1 = UUID de pedido.
--    Devolver ok/ticket_enviado true solamente si la confirmación SQL terminó.
SELECT jsonb_build_object(
    'ok', p.ticket_enviado,
    'ticket_enviado', p.ticket_enviado,
    'pedido_id', p.id,
    'ticket_numero', p.ticket_numero,
    'inventario_actualizado', CASE WHEN p.ticket_enviado THEN (
        SELECT jsonb_agg(jsonb_build_object(
            'id', c.id, 'stock', c.stock, 'precio', c.precio, 'precio_set', c.precio_set,
            'piezas_set', c.piezas_set, 'moneda', c.moneda, 'estado_stock', c.estado_stock
        ) ORDER BY c.id)
        FROM public.pedido_items i JOIN public.catalogo_productos c ON c.id = i.producto_id
        WHERE i.pedido_id = p.id
    ) ELSE '[]'::JSONB END,
    'mensaje', CASE WHEN p.ticket_enviado THEN 'Pedido confirmado'
        ELSE 'Pedido pendiente de confirmacion' END
) AS respuesta
FROM public.pedidos p WHERE p.id = $1::UUID;

-- 4. Catálogo público: categoría opcional (NULL = todas), solo_disponibles.
--    Excluye siempre productos removidos (stock <= -1).
SELECT jsonb_build_object('ok', TRUE, 'productos', coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id), '[]'::JSONB))
AS respuesta FROM (
    SELECT id, sku, nombre, categoria, subtema, descripcion, tamano, ruta_imagen, ruta_fondo,
           precio, precio_set, piezas_set, moneda, stock, agotado, estado_stock
    FROM public.catalogo_productos
    WHERE activo AND stock >= 0
        AND ($1::TEXT IS NULL OR categoria = $1)
        AND (NOT coalesce($2::BOOLEAN, FALSE) OR stock > 0)
) c;

-- 5. Cantidades: $1 = array JSON de slugs, por ejemplo ["luffy","rengoku"].
SELECT jsonb_build_object('ok', TRUE, 'existencias', coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id), '[]'::JSONB))
AS respuesta FROM (
    SELECT id, sku, precio, precio_set, piezas_set, moneda, stock, agotado, removido, estado_stock
    FROM public.catalogo_productos
    WHERE activo AND id = ANY(string_to_array(NULLIF(btrim($1::TEXT), ''), '|'))
) c;

-- 6. Reposición Telegram: UUID estable de operación, slug, delta positivo, nota.
--    El flujo debe conservar el UUID para reintentos del mismo evento de Telegram.
SELECT * FROM public.ajustar_inventario($1::UUID, $2::TEXT, 'reposicion', $3::INTEGER, $4::TEXT);

-- 7. Historial de un cliente autenticado (UUID derivado por FastAPI).
SELECT jsonb_build_object('ok', TRUE, 'pedidos', coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.creado_en DESC), '[]'::JSONB))
AS respuesta FROM (
    SELECT id, codigo_pedido, estado, total, moneda, ticket_enviado, creado_en
    FROM public.pedidos WHERE cliente_id = $1::UUID
) p;

-- 8. Agenda por intervalo UTC semiabierto; $1 inicio, $2 fin.
SELECT l.pedido_id, p.codigo_pedido, p.nombre_cliente, l.telefono_contacto, l.direccion_entrega,
    l.latitud, l.longitud, l.fecha_programada, l.zona_horaria, l.estado_envio,
    l.calendario_sincronizado, l.evento_calendario_id
FROM public.logistica_entregas l JOIN public.pedidos p ON p.id = l.pedido_id
WHERE l.fecha_programada >= $1::TIMESTAMPTZ AND l.fecha_programada < $2::TIMESTAMPTZ
    AND l.estado_envio <> 'entregado' AND p.estado <> 'cancelado'
ORDER BY l.fecha_programada;

-- 9. Confirmar sincronización SOLO si no cambió la agenda durante la llamada
--    a Calendar. $1 pedido, $2 evento, $3 actualizado_en leído antes de enviar.
UPDATE public.logistica_entregas
SET evento_calendario_id = $2::TEXT, calendario_sincronizado = TRUE
WHERE pedido_id = $1::UUID AND actualizado_en = $3::TIMESTAMPTZ
RETURNING pedido_id, calendario_sincronizado, evento_calendario_id;
-- Cero filas: volver a leer y sincronizar; no confirmar una fecha desactualizada.

-- 10. Alta o edición de producto desde n8n tras guardar la imagen en UI/web/assets/.
SELECT * FROM public.upsert_producto(
    $1::TEXT, $2::TEXT, $3::TEXT, $4::TEXT, $5::TEXT, $6::NUMERIC, $7::INTEGER,
    $8::TEXT, $9::TEXT, $10::TEXT, $11::NUMERIC, $12::INTEGER, $13::TEXT, $14::TEXT
);

-- 11. Remoción de producto desde n8n (fija stock = -1 y estado_stock = 'removido').
SELECT * FROM public.remover_producto($1::UUID, $2::TEXT, $3::TEXT);
