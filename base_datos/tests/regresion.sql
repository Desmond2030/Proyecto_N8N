-- Solo en una base de pruebas vacía. Todos los datos son sintéticos.
BEGIN;
SET LOCAL TIME ZONE 'UTC';

DO $$
DECLARE
    v_a public.pedidos;
    v_b public.pedidos;
    v_c public.pedidos;
    v_cliente UUID;
    v_mov UUID := gen_random_uuid();
    v_cantidad INTEGER;
BEGIN
    INSERT INTO public.clientes (email, nombre_visible, password_hash, client_salt)
    VALUES ('prueba@example.invalid', 'Prueba',
        'pbkdf2_sha256$310000$' || repeat('a',32) || '$' || repeat('b',64), repeat('c',32))
    RETURNING id INTO v_cliente;
    BEGIN
        INSERT INTO public.clientes (email, nombre_visible, password_hash, client_salt)
        VALUES ('MAYUSCULA@example.invalid', 'Prueba', 'texto', repeat('c',32));
        RAISE EXCEPTION 'Se acepto email/hash invalidos';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO public.catalogo_productos (id, sku, nombre, categoria, subtema, precio, stock)
    VALUES ('test-a','TEST-A','Figura A','prueba','prueba',100,3),
           ('test-b','TEST-B','Figura B','prueba','prueba',200,1);

    SELECT * INTO v_a FROM public.preparar_pedido('test-1', 'PRUEBA@example.invalid', 'Prueba',
        '[{"producto_id":"test-a","cantidad":2}]', v_cliente);
    ASSERT v_a.total = 200 AND v_a.estado = 'pendiente_ticket' AND NOT v_a.ticket_enviado;
    ASSERT (SELECT stock = 3 FROM public.catalogo_productos WHERE id = 'test-a');
    SELECT * INTO v_b FROM public.preparar_pedido('test-1', 'prueba@example.invalid', 'Prueba',
        '[{"producto_id":"test-a","cantidad":2}]', v_cliente);
    ASSERT v_a.id = v_b.id;
    BEGIN
        PERFORM public.preparar_pedido('test-1', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-a","cantidad":1}]', v_cliente);
        RAISE EXCEPTION 'Se acepto otra carga con la misma clave';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.preparar_pedido('test-duplicado', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-a","cantidad":1},{"producto_id":"test-a","cantidad":1}]');
        RAISE EXCEPTION 'Se aceptaron productos repetidos';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.preparar_pedido('test-vacio', 'prueba@example.invalid', 'Prueba', '[]');
        RAISE EXCEPTION 'Se acepto pedido vacio';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.preparar_pedido('test-fraccion', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-a","cantidad":1.5}]');
        RAISE EXCEPTION 'Se acepto cantidad fraccionaria';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.preparar_pedido('test-stock', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-a","cantidad":4}]');
        RAISE EXCEPTION 'Se acepto stock insuficiente';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.preparar_pedido('test-moneda', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-a","cantidad":1}]', NULL, 'USD');
        RAISE EXCEPTION 'Se acepto moneda incompatible';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        UPDATE public.catalogo_productos SET precio = 'NaN' WHERE id = 'test-a';
        RAISE EXCEPTION 'Se acepto precio NaN';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    SELECT * INTO v_a FROM public.confirmar_ticket(v_a.id, 'TICKET-TEST-1', CURRENT_TIMESTAMP);
    ASSERT v_a.ticket_enviado AND v_a.estado = 'confirmado';
    ASSERT (SELECT stock = 1 AND NOT agotado FROM public.catalogo_productos WHERE id = 'test-a');
    PERFORM public.confirmar_ticket(v_a.id, 'TICKET-TEST-1', CURRENT_TIMESTAMP);
    ASSERT (SELECT count(*) = 1 FROM public.movimientos_inventario WHERE referencia_pedido_id = v_a.id);
    BEGIN
        PERFORM public.confirmar_ticket(v_a.id, 'OTRO-TICKET', CURRENT_TIMESTAMP);
        RAISE EXCEPTION 'Se acepto otro ticket en reintento';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;

    -- Ambas preparaciones ven disponibilidad; la primera confirmación consume B.
    SELECT * INTO v_b FROM public.preparar_pedido('test-2', 'prueba@example.invalid', 'Prueba',
        '[{"producto_id":"test-b","cantidad":1}]');
    SELECT * INTO v_c FROM public.preparar_pedido('test-3', 'prueba@example.invalid', 'Prueba',
        '[{"producto_id":"test-a","cantidad":1},{"producto_id":"test-b","cantidad":1}]');
    PERFORM public.confirmar_ticket(v_b.id, 'TICKET-TEST-2', CURRENT_TIMESTAMP);
    ASSERT (SELECT stock = 0 AND agotado FROM public.catalogo_productos WHERE id = 'test-b');
    BEGIN
        PERFORM public.confirmar_ticket(v_c.id, 'TICKET-TEST-3', CURRENT_TIMESTAMP);
        RAISE EXCEPTION 'Se confirmo sin stock';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    -- Aunque A se procesó primero, el fallo en B revierte A, kardex y ticket.
    ASSERT (SELECT stock = 1 FROM public.catalogo_productos WHERE id = 'test-a');
    ASSERT (SELECT NOT ticket_enviado AND estado = 'pendiente_ticket' FROM public.pedidos WHERE id = v_c.id);
    ASSERT NOT EXISTS (SELECT 1 FROM public.movimientos_inventario WHERE referencia_pedido_id = v_c.id);

    PERFORM public.ajustar_inventario(v_mov, 'test-b', 'reposicion', 2, 'Entrada sintetica');
    PERFORM public.ajustar_inventario(v_mov, 'test-b', 'reposicion', 2, 'Entrada sintetica');
    ASSERT (SELECT stock = 2 AND NOT agotado FROM public.catalogo_productos WHERE id = 'test-b');
    BEGIN
        PERFORM public.ajustar_inventario(v_mov, 'test-b', 'reposicion', 3, 'Entrada sintetica');
        RAISE EXCEPTION 'Se acepto otro delta con el mismo UUID';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.ajustar_inventario(gen_random_uuid(), 'test-b', 'reposicion', -1, 'Invalida');
        RAISE EXCEPTION 'Se acepto reposicion negativa';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    ASSERT (SELECT stock = 2 FROM public.catalogo_productos WHERE id = 'test-b');
    BEGIN
        PERFORM public.ajustar_inventario(gen_random_uuid(), 'test-b', 'ajuste_manual', -3, 'Invalida');
        RAISE EXCEPTION 'Se acepto stock negativo';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO public.logistica_entregas (pedido_id, fecha_programada, estado_envio)
    VALUES (v_a.id, '2026-12-20T09:00:00-06:00', 'agendado');
    ASSERT (SELECT fecha_programada = '2026-12-20T15:00:00Z'::TIMESTAMPTZ
            FROM public.logistica_entregas WHERE pedido_id = v_a.id);
    UPDATE public.logistica_entregas SET evento_calendario_id = 'evento-prueba',
        calendario_sincronizado = TRUE WHERE pedido_id = v_a.id;
    UPDATE public.logistica_entregas SET fecha_programada = '2026-12-21T15:00:00Z'
        WHERE pedido_id = v_a.id;
    ASSERT (SELECT NOT calendario_sincronizado FROM public.logistica_entregas WHERE pedido_id = v_a.id);
    BEGIN
        UPDATE public.logistica_entregas SET zona_horaria = 'No/Existe' WHERE pedido_id = v_a.id;
        RAISE EXCEPTION 'Se acepto zona inexistente';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    SELECT stock INTO v_cantidad FROM public.catalogo_productos WHERE id = 'test-a';
    INSERT INTO public.solicitudes_operador (codigo_referencia, idempotency_key, cliente_id, resumen)
    VALUES ('SOL-TEST', 'sol-test', v_cliente, 'Consultar disponibilidad');
    ASSERT (SELECT stock = v_cantidad FROM public.catalogo_productos WHERE id = 'test-a');

    -- Descuento progresivo por figura hasta el precio exacto de set completo.
    ASSERT (SELECT subtotal = 3000.00 AND descuento_pct = 0 AND NOT es_set_completo FROM public.calcular_precio_item(3000, 12000, 5, 1));
    ASSERT (SELECT subtotal = 5700.00 AND descuento_pct = 5.0000 AND NOT es_set_completo FROM public.calcular_precio_item(3000, 12000, 5, 2));
    ASSERT (SELECT subtotal = 8100.00 AND descuento_pct = 10.0000 AND NOT es_set_completo FROM public.calcular_precio_item(3000, 12000, 5, 3));
    ASSERT (SELECT subtotal = 10200.00 AND descuento_pct = 15.0000 AND NOT es_set_completo FROM public.calcular_precio_item(3000, 12000, 5, 4));
    ASSERT (SELECT subtotal = 12000.00 AND descuento_pct = 20.0000 AND es_set_completo FROM public.calcular_precio_item(3000, 12000, 5, 5));
    ASSERT (SELECT subtotal = 3500.00 AND es_set_completo FROM public.calcular_precio_item(1000, 3500, 4, 4));
    ASSERT (SELECT subtotal = 20000.00 AND es_set_completo FROM public.calcular_precio_item(3500, 20000, 7, 7));
    ASSERT (SELECT subtotal = 25000.00 AND es_set_completo FROM public.calcular_precio_item(4000, 25000, 8, 8));
    ASSERT (SELECT subtotal = 17500.00 AND es_set_completo FROM public.calcular_precio_item(2000, 17500, 10, 10));
    ASSERT (SELECT subtotal = 15000.00 AND es_set_completo FROM public.calcular_precio_item(2500, 15000, 8, 8));

    -- Alta en Novedades, coordenadas en logistica y remoción con stock = -1.
    PERFORM public.upsert_producto(
        'test-mina', 'FE-NV-001', 'Mina Kaiju', 'kaiju-8', 'kaiju-8',
        4500.00, 4, 'assets/productos/test-mina.jfif', 'Figura de prueba', '15 cm', NULL, NULL
    );
    ASSERT (SELECT categoria = 'novedades' AND subtema = 'novedades' AND estado_stock = 'disponible'
            FROM public.catalogo_productos WHERE id = 'test-mina');

    UPDATE public.clientes SET telefono = '+506 8888-9999' WHERE id = v_cliente;
    SELECT * INTO v_a FROM public.preparar_pedido(
        'test-linked-coords', 'otro@invalido.test', 'Otro', '[{"producto_id":"test-mina","cantidad":1}]',
        v_cliente, 'CRC', NULL, NULL, 9.8644, -83.9194, 'Casa porton negro'
    );
    ASSERT v_a.email_cliente = 'prueba@example.invalid' AND v_a.telefono_cliente = '+506 8888-9999';
    ASSERT (SELECT latitud = 9.8644 AND longitud = -83.9194 AND direccion_entrega = 'Casa porton negro'
            AND telefono_contacto = '+506 8888-9999'
            FROM public.logistica_entregas WHERE pedido_id = v_a.id);

    PERFORM public.remover_producto(gen_random_uuid(), 'test-mina', 'Retiro de catalogo');
    ASSERT (SELECT stock = -1 AND removido AND NOT agotado AND estado_stock = 'removido'
            FROM public.catalogo_productos WHERE id = 'test-mina');
    BEGIN
        PERFORM public.preparar_pedido('test-removido', 'prueba@example.invalid', 'Prueba',
            '[{"producto_id":"test-mina","cantidad":1}]');
        RAISE EXCEPTION 'Se permitio pedir un producto removido';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    RAISE NOTICE 'Regresion SQL completada: integridad, atomicidad, descuentos set, coordenadas, remocion y solicitudes';
END;
$$;
ROLLBACK;
