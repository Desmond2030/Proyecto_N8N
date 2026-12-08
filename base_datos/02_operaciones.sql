-- Ejecutar después de 01_esquema.sql. Cada llamada es una transacción SQL.
-- n8n no debe mantener una transacción abierta durante el nodo SMTP.
BEGIN;

CREATE FUNCTION public.calcular_precio_item(
    p_precio NUMERIC,
    p_precio_set NUMERIC,
    p_piezas_set INTEGER,
    p_cantidad INTEGER
) RETURNS TABLE (
    precio_individual NUMERIC(12,2),
    descuento_pct NUMERIC(6,4),
    descuento_total NUMERIC(12,2),
    precio_unitario NUMERIC(12,2),
    subtotal NUMERIC(12,2),
    es_set_completo BOOLEAN
)
LANGUAGE plpgsql IMMUTABLE
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    v_base NUMERIC;
    v_d_full NUMERIC;
    v_ratio NUMERIC;
BEGIN
    IF p_precio IS NULL OR p_precio < 0 OR p_cantidad IS NULL OR p_cantidad <= 0 THEN
        RAISE EXCEPTION 'Precio o cantidad invalidos para calcular item' USING ERRCODE = '22023';
    END IF;

    precio_individual := round(p_precio, 2);
    v_base := round(p_precio * p_cantidad, 2);

    IF p_precio_set IS NULL OR p_piezas_set IS NULL OR p_piezas_set < 2 OR p_cantidad <= 1 OR p_precio = 0 THEN
        descuento_pct := 0;
        subtotal := v_base;
        descuento_total := 0;
        precio_unitario := precio_individual;
        es_set_completo := FALSE;
        RETURN NEXT;
        RETURN;
    END IF;

    v_d_full := (p_precio * p_piezas_set - p_precio_set) / (p_precio * p_piezas_set);

    IF (p_cantidad % p_piezas_set) = 0 THEN
        subtotal := round(p_precio_set * (p_cantidad / p_piezas_set), 2);
        descuento_pct := round(v_d_full * 100, 4);
        es_set_completo := TRUE;
    ELSE
        v_ratio := v_d_full * (least(p_cantidad, p_piezas_set) - 1)::NUMERIC / (p_piezas_set - 1)::NUMERIC;
        subtotal := round(v_base * (1 - v_ratio), 2);
        descuento_pct := round(v_ratio * 100, 4);
        es_set_completo := (p_cantidad >= p_piezas_set);
    END IF;

    descuento_total := greatest(0, round(v_base - subtotal, 2));
    precio_unitario := round(subtotal / p_cantidad, 2);
    RETURN NEXT;
END;
$$;

CREATE FUNCTION public.preparar_pedido(
    p_idempotency_key TEXT,
    p_email TEXT,
    p_nombre TEXT,
    p_items JSONB,
    p_cliente_id UUID DEFAULT NULL,
    p_moneda TEXT DEFAULT 'CRC',
    p_notas TEXT DEFAULT NULL,
    p_telefono TEXT DEFAULT NULL,
    p_latitud DOUBLE PRECISION DEFAULT NULL,
    p_longitud DOUBLE PRECISION DEFAULT NULL,
    p_direccion_detalle TEXT DEFAULT NULL
) RETURNS public.pedidos
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET lock_timeout = '5s'
AS $$
DECLARE
    v_pedido public.pedidos;
    v_id UUID := gen_random_uuid();
    v_item RECORD;
    v_producto public.catalogo_productos;
    v_cliente RECORD;
    v_email TEXT;
    v_nombre TEXT;
    v_telefono TEXT;
    v_items JSONB;
    v_items_guardados JSONB;
BEGIN
    IF p_idempotency_key IS NULL OR btrim(p_idempotency_key) = ''
        OR p_idempotency_key <> btrim(p_idempotency_key) THEN
        RAISE EXCEPTION 'Clave de idempotencia vacia o con espacios externos' USING ERRCODE = '22023';
    END IF;
    IF (p_latitud IS NULL) <> (p_longitud IS NULL) THEN
        RAISE EXCEPTION 'Latitud y longitud deben enviarse juntas' USING ERRCODE = '22023';
    END IF;
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'items debe ser un arreglo JSON' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El pedido debe incluir al menos un producto' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_items) AS j(item)
        WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
           OR jsonb_typeof(item->'producto_id') IS DISTINCT FROM 'string'
           OR btrim(item->>'producto_id') = ''
           OR jsonb_typeof(item->'cantidad') IS DISTINCT FROM 'number'
           OR (item->>'cantidad') !~ '^[1-9][0-9]*$'
    ) THEN
        RAISE EXCEPTION 'Cada item requiere producto_id y cantidad entera positiva' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_to_recordset(p_items) AS x(producto_id TEXT, cantidad INTEGER)
        GROUP BY x.producto_id HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'No se admiten productos repetidos' USING ERRCODE = '22023';
    END IF;
    SELECT jsonb_agg(jsonb_build_object('producto_id', x.producto_id, 'cantidad', x.cantidad)
                     ORDER BY x.producto_id)
      INTO v_items
      FROM jsonb_to_recordset(p_items) AS x(producto_id TEXT, cantidad INTEGER);

    IF p_cliente_id IS NOT NULL THEN
        SELECT email, nombre_visible, telefono INTO v_cliente
        FROM public.clientes WHERE id = p_cliente_id AND activo;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Cliente inexistente o inactivo' USING ERRCODE = '22023';
        END IF;
        v_email := v_cliente.email;
        v_nombre := v_cliente.nombre_visible;
        v_telefono := COALESCE(NULLIF(btrim(COALESCE(v_cliente.telefono, '')), ''), NULLIF(btrim(COALESCE(p_telefono, '')), ''));
    ELSE
        v_email := lower(btrim(COALESCE(p_email, '')));
        v_nombre := btrim(COALESCE(p_nombre, ''));
        v_telefono := NULLIF(btrim(COALESCE(p_telefono, '')), '');
    END IF;

    -- Serializa reintentos de la misma clave, incluso antes de existir el pedido.
    PERFORM pg_advisory_xact_lock(hashtextextended('pedido:' || p_idempotency_key, 0));
    SELECT * INTO v_pedido FROM public.pedidos
      WHERE idempotency_key = p_idempotency_key FOR UPDATE;
    IF FOUND THEN
        SELECT jsonb_agg(jsonb_build_object('producto_id', producto_id, 'cantidad', cantidad)
                         ORDER BY producto_id)
          INTO v_items_guardados FROM public.pedido_items WHERE pedido_id = v_pedido.id;
        IF v_pedido.cliente_id IS DISTINCT FROM p_cliente_id
            OR v_pedido.email_cliente IS DISTINCT FROM v_email
            OR v_pedido.nombre_cliente IS DISTINCT FROM v_nombre
            OR v_pedido.telefono_cliente IS DISTINCT FROM v_telefono
            OR v_pedido.moneda::TEXT IS DISTINCT FROM p_moneda
            OR v_pedido.notas IS DISTINCT FROM p_notas
            OR v_items_guardados IS DISTINCT FROM v_items THEN
            RAISE EXCEPTION 'Idempotency key reutilizada con otro contenido' USING ERRCODE = '22023';
        END IF;
        RETURN v_pedido;
    END IF;

    -- Orden fijo para evitar deadlocks entre pedidos de varios productos.
    FOR v_item IN SELECT * FROM jsonb_to_recordset(v_items)
        AS x(producto_id TEXT, cantidad INTEGER) ORDER BY producto_id
    LOOP
        SELECT * INTO v_producto FROM public.catalogo_productos
          WHERE id = v_item.producto_id FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto inexistente: %', v_item.producto_id USING ERRCODE = '22023';
        END IF;
        IF NOT v_producto.activo OR v_producto.removido THEN
            RAISE EXCEPTION 'Producto removido o inactivo: %', v_item.producto_id USING ERRCODE = '23514';
        END IF;
        IF v_producto.moneda::TEXT IS DISTINCT FROM p_moneda THEN
            RAISE EXCEPTION 'Moneda incompatible: %', v_item.producto_id USING ERRCODE = '22023';
        END IF;
        IF v_producto.stock < v_item.cantidad THEN
            RAISE EXCEPTION 'Stock insuficiente: %', v_item.producto_id USING ERRCODE = '23514';
        END IF;
    END LOOP;

    INSERT INTO public.pedidos (
        id, codigo_pedido, idempotency_key, cliente_id, email_cliente,
        nombre_cliente, telefono_cliente, moneda, total, estado, notas
    ) VALUES (
        v_id, 'PED-' || to_char(CURRENT_TIMESTAMP, 'YYYY') || '-' || upper(replace(v_id::TEXT, '-', '')),
        p_idempotency_key, p_cliente_id, v_email, v_nombre,
        v_telefono, p_moneda, 0, 'pendiente_ticket', p_notas
    );

    -- Precio, descuento progresivo y total autoritativos del catálogo.
    INSERT INTO public.pedido_items (
        pedido_id, producto_id, cantidad, precio_individual, descuento_pct, es_set_completo, precio_unitario, subtotal
    )
    SELECT
        v_id, p.id, x.cantidad, calc.precio_individual, calc.descuento_pct, calc.es_set_completo,
        calc.precio_unitario, calc.subtotal
    FROM jsonb_to_recordset(v_items) AS x(producto_id TEXT, cantidad INTEGER)
    JOIN public.catalogo_productos p ON p.id = x.producto_id
    CROSS JOIN LATERAL public.calcular_precio_item(p.precio, p.precio_set, p.piezas_set, x.cantidad) AS calc;

    UPDATE public.pedidos SET total = (
        SELECT sum(subtotal) FROM public.pedido_items WHERE pedido_id = v_id
    ) WHERE id = v_id RETURNING * INTO v_pedido;

    IF v_telefono IS NOT NULL OR p_latitud IS NOT NULL OR NULLIF(btrim(COALESCE(p_direccion_detalle, '')), '') IS NOT NULL THEN
        INSERT INTO public.logistica_entregas (
            pedido_id, telefono_contacto, direccion_entrega, latitud, longitud
        ) VALUES (
            v_id, v_telefono, NULLIF(btrim(COALESCE(p_direccion_detalle, '')), ''), p_latitud, p_longitud
        );
    END IF;

    RETURN v_pedido;
END;
$$;

CREATE FUNCTION public.confirmar_ticket(
    p_pedido_id UUID,
    p_ticket_numero TEXT,
    p_enviado_en TIMESTAMPTZ
) RETURNS public.pedidos
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET lock_timeout = '5s'
AS $$
DECLARE
    v_pedido public.pedidos;
    v_item RECORD;
    v_producto public.catalogo_productos;
    v_stock INTEGER;
    v_total NUMERIC;
BEGIN
    IF p_ticket_numero IS NULL OR btrim(p_ticket_numero) = '' OR p_enviado_en IS NULL THEN
        RAISE EXCEPTION 'Confirmacion SMTP requiere numero de ticket y fecha' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_pedido FROM public.pedidos WHERE id = p_pedido_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pedido inexistente' USING ERRCODE = '22023';
    END IF;
    IF v_pedido.ticket_enviado THEN
        IF v_pedido.ticket_numero IS DISTINCT FROM p_ticket_numero THEN
            RAISE EXCEPTION 'Pedido ya confirmado con otro ticket' USING ERRCODE = '22023';
        END IF;
        RETURN v_pedido; -- Reintento: conserva fecha original y nunca descuenta otra vez.
    END IF;
    IF v_pedido.estado <> 'pendiente_ticket' THEN
        RAISE EXCEPTION 'Pedido no confirmable: %', v_pedido.estado USING ERRCODE = '22023';
    END IF;
    SELECT sum(subtotal) INTO v_total FROM public.pedido_items WHERE pedido_id = p_pedido_id;
    IF v_total IS NULL OR v_total <> v_pedido.total THEN
        RAISE EXCEPTION 'Pedido sin items o total inconsistente' USING ERRCODE = '23514';
    END IF;

    -- Nueva comprobación: los locks de preparar_pedido ya fueron liberados.
    FOR v_item IN SELECT * FROM public.pedido_items
        WHERE pedido_id = p_pedido_id ORDER BY producto_id
    LOOP
        SELECT * INTO v_producto FROM public.catalogo_productos
          WHERE id = v_item.producto_id FOR UPDATE;
        IF NOT FOUND OR NOT v_producto.activo OR v_producto.removido OR v_producto.moneda <> v_pedido.moneda THEN
            RAISE EXCEPTION 'Producto no disponible: %', v_item.producto_id USING ERRCODE = '23514';
        END IF;
        IF v_producto.stock < v_item.cantidad THEN
            RAISE EXCEPTION 'Stock insuficiente tras SMTP: %; requiere reconciliacion', v_item.producto_id
                USING ERRCODE = '23514';
        END IF;
        UPDATE public.catalogo_productos SET stock = stock - v_item.cantidad
          WHERE id = v_item.producto_id RETURNING stock INTO v_stock;
        INSERT INTO public.movimientos_inventario (
            producto_id, tipo, delta, stock_resultante, referencia_pedido_id, nota
        ) VALUES (
            v_item.producto_id, 'compra_confirmada', -v_item.cantidad,
            v_stock, p_pedido_id, 'Ticket SMTP: ' || p_ticket_numero
        );
    END LOOP;
    UPDATE public.pedidos SET ticket_enviado = TRUE, ticket_numero = p_ticket_numero,
        ticket_enviado_en = p_enviado_en, estado = 'confirmado'
      WHERE id = p_pedido_id RETURNING * INTO v_pedido;
    RETURN v_pedido;
END;
$$;

-- Reposición/ajuste desde Telegram/n8n: reutilizar el mismo UUID al reintentar.
CREATE FUNCTION public.ajustar_inventario(
    p_operacion_id UUID,
    p_producto_id TEXT,
    p_tipo TEXT,
    p_delta INTEGER,
    p_nota TEXT,
    p_pedido_id UUID DEFAULT NULL
) RETURNS public.movimientos_inventario
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET lock_timeout = '5s'
AS $$
DECLARE
    v_movimiento public.movimientos_inventario;
    v_stock INTEGER;
BEGIN
    IF p_operacion_id IS NULL OR p_tipo IS NULL
        OR p_tipo NOT IN ('reposicion', 'ajuste_manual', 'devolucion') THEN
        RAISE EXCEPTION 'UUID y tipo de ajuste requeridos' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('movimiento:' || p_operacion_id::TEXT, 0));
    SELECT * INTO v_movimiento FROM public.movimientos_inventario WHERE id = p_operacion_id;
    IF FOUND THEN
        IF (v_movimiento.producto_id, v_movimiento.tipo, v_movimiento.delta,
            v_movimiento.nota, v_movimiento.referencia_pedido_id)
            IS DISTINCT FROM (p_producto_id, p_tipo, p_delta, p_nota, p_pedido_id) THEN
            RAISE EXCEPTION 'UUID de movimiento reutilizado con otro contenido' USING ERRCODE = '22023';
        END IF;
        RETURN v_movimiento;
    END IF;
    SELECT stock INTO v_stock FROM public.catalogo_productos WHERE id = p_producto_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto inexistente' USING ERRCODE = '22023';
    END IF;
    UPDATE public.catalogo_productos SET stock = stock + p_delta
      WHERE id = p_producto_id RETURNING stock INTO v_stock;
    INSERT INTO public.movimientos_inventario (
        id, producto_id, tipo, delta, stock_resultante, nota, referencia_pedido_id
    ) VALUES (p_operacion_id, p_producto_id, p_tipo, p_delta, v_stock, p_nota, p_pedido_id)
      RETURNING * INTO v_movimiento;
    RETURN v_movimiento;
END;
$$;

CREATE FUNCTION public.upsert_producto(
    p_id TEXT,
    p_sku TEXT,
    p_nombre TEXT,
    p_categoria TEXT,
    p_subtema TEXT,
    p_precio NUMERIC,
    p_stock INTEGER,
    p_ruta_imagen TEXT,
    p_descripcion TEXT DEFAULT '',
    p_tamano TEXT DEFAULT NULL,
    p_precio_set NUMERIC DEFAULT NULL,
    p_piezas_set INTEGER DEFAULT NULL,
    p_ruta_fondo TEXT DEFAULT NULL,
    p_moneda TEXT DEFAULT 'CRC'
) RETURNS public.catalogo_productos
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET lock_timeout = '5s'
AS $$
DECLARE
    v_categoria TEXT;
    v_subtema TEXT;
    v_producto public.catalogo_productos;
BEGIN
    v_categoria := lower(btrim(COALESCE(p_categoria, '')));
    v_subtema := lower(btrim(COALESCE(p_subtema, '')));
    IF v_categoria NOT IN ('demon-slayer', 'digimon', 'naruto', 'one-piece', 'pokemon', 'toy-story', 'disney', 'novedades') THEN
        v_categoria := 'novedades';
        v_subtema := 'novedades';
    ELSIF v_subtema = '' THEN
        v_subtema := v_categoria;
    END IF;

    INSERT INTO public.catalogo_productos (
        id, sku, nombre, categoria, subtema, descripcion, tamano,
        ruta_imagen, ruta_fondo, precio, precio_set, piezas_set, moneda, stock, activo
    ) VALUES (
        lower(btrim(p_id)), btrim(p_sku), btrim(p_nombre), v_categoria, v_subtema,
        COALESCE(btrim(p_descripcion), ''), NULLIF(btrim(COALESCE(p_tamano, '')), ''),
        btrim(COALESCE(p_ruta_imagen, '')), NULLIF(btrim(COALESCE(p_ruta_fondo, '')), ''),
        p_precio, p_precio_set, p_piezas_set, COALESCE(NULLIF(upper(btrim(COALESCE(p_moneda, ''))), ''), 'CRC'),
        COALESCE(p_stock, 0), TRUE
    )
    ON CONFLICT (id) DO UPDATE SET
        sku = EXCLUDED.sku,
        nombre = EXCLUDED.nombre,
        categoria = EXCLUDED.categoria,
        subtema = EXCLUDED.subtema,
        descripcion = CASE WHEN EXCLUDED.descripcion <> '' THEN EXCLUDED.descripcion ELSE public.catalogo_productos.descripcion END,
        tamano = COALESCE(EXCLUDED.tamano, public.catalogo_productos.tamano),
        ruta_imagen = CASE WHEN EXCLUDED.ruta_imagen <> '' THEN EXCLUDED.ruta_imagen ELSE public.catalogo_productos.ruta_imagen END,
        ruta_fondo = COALESCE(EXCLUDED.ruta_fondo, public.catalogo_productos.ruta_fondo),
        precio = EXCLUDED.precio,
        precio_set = EXCLUDED.precio_set,
        piezas_set = EXCLUDED.piezas_set,
        moneda = EXCLUDED.moneda,
        stock = EXCLUDED.stock,
        activo = TRUE
    RETURNING * INTO v_producto;
    RETURN v_producto;
END;
$$;

CREATE FUNCTION public.remover_producto(
    p_operacion_id UUID,
    p_producto_id TEXT,
    p_nota TEXT DEFAULT 'Removido desde n8n'
) RETURNS public.catalogo_productos
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET lock_timeout = '5s'
AS $$
DECLARE
    v_producto public.catalogo_productos;
    v_mov public.movimientos_inventario;
    v_delta INTEGER;
BEGIN
    IF p_operacion_id IS NULL OR p_producto_id IS NULL OR btrim(p_producto_id) = '' THEN
        RAISE EXCEPTION 'UUID de operacion y producto_id requeridos' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('remocion:' || p_operacion_id::TEXT, 0));
    SELECT * INTO v_mov FROM public.movimientos_inventario WHERE id = p_operacion_id;
    IF FOUND THEN
        SELECT * INTO v_producto FROM public.catalogo_productos WHERE id = v_mov.producto_id;
        RETURN v_producto;
    END IF;

    SELECT * INTO v_producto FROM public.catalogo_productos WHERE id = p_producto_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto inexistente: %', p_producto_id USING ERRCODE = '22023';
    END IF;
    IF v_producto.stock <= -1 THEN
        RETURN v_producto;
    END IF;
    v_delta := -1 - v_producto.stock;
    UPDATE public.catalogo_productos SET stock = -1 WHERE id = p_producto_id RETURNING * INTO v_producto;
    INSERT INTO public.movimientos_inventario (
        id, producto_id, tipo, delta, stock_resultante, nota
    ) VALUES (
        p_operacion_id, p_producto_id, 'remocion', v_delta, -1, COALESCE(NULLIF(btrim(COALESCE(p_nota, '')), ''), 'Removido desde n8n')
    );
    RETURN v_producto;
END;
$$;

REVOKE ALL ON FUNCTION public.calcular_precio_item(NUMERIC, NUMERIC, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.preparar_pedido(TEXT, TEXT, TEXT, JSONB, UUID, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.confirmar_ticket(UUID, TEXT, TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ajustar_inventario(UUID, TEXT, TEXT, INTEGER, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_producto(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, INTEGER, TEXT, TEXT, TEXT, NUMERIC, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remover_producto(UUID, TEXT, TEXT) FROM PUBLIC;
COMMIT;
