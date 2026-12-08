-- PostgreSQL 17. Instalación inicial sobre una base vacía.
-- Los campos derivados/históricos se conservan por requisito explícito.
BEGIN;
SET LOCAL TIME ZONE 'UTC';
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

CREATE TABLE public.clientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL
        CHECK (email = lower(btrim(email)) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+$'),
    nombre_visible TEXT NOT NULL CHECK (btrim(nombre_visible) <> ''),
    telefono TEXT CHECK (telefono IS NULL OR btrim(telefono) <> ''),
    password_hash TEXT NOT NULL CHECK (
        CASE WHEN password_hash ~ '^pbkdf2_sha256\$[1-9][0-9]{0,8}\$[0-9a-f]{32}\$[0-9a-f]{64}$'
        THEN split_part(password_hash, '$', 2)::INTEGER >= 310000
        ELSE FALSE END
    ),
    client_salt CHAR(32) NOT NULL CHECK (client_salt ~ '^[0-9a-f]{32}$'),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON COLUMN public.clientes.password_hash IS
    'Verificador PBKDF2 servidor, formato de security.py: esquema$iteraciones$sal_servidor$derivacion. La API aplica la segunda derivacion; SQL solo valida formato, no demuestra su origen.';

CREATE TABLE public.catalogo_productos (
    id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    sku TEXT UNIQUE NOT NULL CHECK (btrim(sku) <> '' AND sku = btrim(sku)),
    nombre TEXT NOT NULL CHECK (btrim(nombre) <> ''),
    categoria TEXT NOT NULL CHECK (btrim(categoria) <> ''),
    subtema TEXT NOT NULL CHECK (btrim(subtema) <> ''),
    descripcion TEXT NOT NULL DEFAULT '',
    tamano TEXT CHECK (tamano IS NULL OR btrim(tamano) <> ''),
    ruta_imagen TEXT NOT NULL DEFAULT '',
    ruta_fondo TEXT,
    precio NUMERIC(12,2) NOT NULL CHECK (precio >= 0 AND precio <> 'NaN'::NUMERIC),
    precio_set NUMERIC(12,2),
    piezas_set INTEGER,
    moneda CHAR(3) NOT NULL DEFAULT 'CRC' CHECK (moneda ~ '^[A-Z]{3}$'),
    stock INTEGER NOT NULL DEFAULT 0,
    agotado BOOLEAN GENERATED ALWAYS AS (stock = 0) STORED,
    removido BOOLEAN GENERATED ALWAYS AS (stock <= -1) STORED,
    estado_stock TEXT GENERATED ALWAYS AS (
        CASE
            WHEN stock <= -1 THEN 'removido'
            WHEN stock = 0 THEN 'agotado'
            ELSE 'disponible'
        END
    ) STORED,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT catalogo_set_coherente CHECK (
        (precio_set IS NULL AND piezas_set IS NULL)
        OR (
            precio_set IS NOT NULL
            AND piezas_set IS NOT NULL
            AND piezas_set >= 2
            AND precio_set >= 0
            AND precio_set <> 'NaN'::NUMERIC
            AND precio_set <= precio * piezas_set
        )
    )
);

CREATE TABLE public.pedidos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_pedido TEXT UNIQUE NOT NULL CHECK (btrim(codigo_pedido) <> ''),
    idempotency_key TEXT UNIQUE NOT NULL
        CHECK (idempotency_key = btrim(idempotency_key) AND idempotency_key <> ''),
    cliente_id UUID REFERENCES public.clientes(id) ON DELETE RESTRICT,
    email_cliente TEXT NOT NULL CHECK (
        email_cliente = lower(btrim(email_cliente))
        AND email_cliente ~ '^[^[:space:]@]+@[^[:space:]@]+$'
    ),
    nombre_cliente TEXT NOT NULL CHECK (btrim(nombre_cliente) <> ''),
    telefono_cliente TEXT CHECK (telefono_cliente IS NULL OR btrim(telefono_cliente) <> ''),
    moneda CHAR(3) NOT NULL DEFAULT 'CRC' CHECK (moneda ~ '^[A-Z]{3}$'),
    total NUMERIC(12,2) NOT NULL CHECK (total >= 0 AND total <> 'NaN'::NUMERIC),
    estado TEXT NOT NULL DEFAULT 'pendiente_ticket' CHECK (estado IN (
        'pendiente_ticket', 'confirmado', 'en_preparacion', 'en_ruta', 'entregado', 'cancelado'
    )),
    ticket_enviado BOOLEAN NOT NULL DEFAULT FALSE,
    ticket_numero TEXT UNIQUE CHECK (ticket_numero IS NULL OR btrim(ticket_numero) <> ''),
    ticket_enviado_en TIMESTAMPTZ,
    notas TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pedidos_ticket_coherente CHECK (
        (ticket_enviado AND ticket_numero IS NOT NULL AND ticket_enviado_en IS NOT NULL)
        OR (NOT ticket_enviado AND ticket_numero IS NULL AND ticket_enviado_en IS NULL)
    ),
    CONSTRAINT pedidos_estado_ticket CHECK (
        (ticket_enviado AND estado <> 'pendiente_ticket')
        OR (NOT ticket_enviado AND estado IN ('pendiente_ticket', 'cancelado'))
    )
);

CREATE TABLE public.pedido_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id UUID NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
    producto_id TEXT NOT NULL REFERENCES public.catalogo_productos(id) ON DELETE RESTRICT,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_individual NUMERIC(12,2) NOT NULL
        CHECK (precio_individual >= 0 AND precio_individual <> 'NaN'::NUMERIC),
    descuento_pct NUMERIC(6,4) NOT NULL DEFAULT 0
        CHECK (descuento_pct >= 0 AND descuento_pct <= 100),
    es_set_completo BOOLEAN NOT NULL DEFAULT FALSE,
    precio_unitario NUMERIC(12,2) NOT NULL
        CHECK (precio_unitario >= 0 AND precio_unitario <> 'NaN'::NUMERIC),
    subtotal NUMERIC(12,2) NOT NULL
        CHECK (subtotal >= 0 AND subtotal <> 'NaN'::NUMERIC),
    UNIQUE (pedido_id, producto_id)
);

CREATE TABLE public.movimientos_inventario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    producto_id TEXT NOT NULL REFERENCES public.catalogo_productos(id) ON DELETE RESTRICT,
    tipo TEXT NOT NULL CHECK (tipo IN (
        'compra_confirmada', 'reposicion', 'ajuste_manual', 'devolucion', 'remocion'
    )),
    delta INTEGER NOT NULL CHECK (delta <> 0),
    stock_resultante INTEGER NOT NULL,
    referencia_pedido_id UUID REFERENCES public.pedidos(id) ON DELETE RESTRICT,
    nota TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT movimientos_stock_valido CHECK (
        (tipo = 'remocion' AND stock_resultante <= -1)
        OR (tipo <> 'remocion' AND stock_resultante >= 0)
    ),
    CONSTRAINT movimientos_signo CHECK (
        (tipo = 'compra_confirmada' AND delta < 0 AND referencia_pedido_id IS NOT NULL)
        OR (tipo IN ('reposicion', 'devolucion') AND delta > 0)
        OR (tipo = 'remocion' AND delta < 0)
        OR tipo = 'ajuste_manual'
    )
);

CREATE TABLE public.logistica_entregas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id UUID UNIQUE NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
    telefono_contacto TEXT CHECK (telefono_contacto IS NULL OR btrim(telefono_contacto) <> ''),
    direccion_entrega TEXT,
    latitud DOUBLE PRECISION CHECK (latitud IS NULL OR (latitud >= -90 AND latitud <= 90)),
    longitud DOUBLE PRECISION CHECK (longitud IS NULL OR (longitud >= -180 AND longitud <= 180)),
    transportista_o_metodo TEXT NOT NULL DEFAULT 'por_definir'
        CHECK (btrim(transportista_o_metodo) <> ''),
    numero_guia TEXT,
    fecha_programada TIMESTAMPTZ,
    zona_horaria TEXT NOT NULL DEFAULT 'America/Costa_Rica' CHECK (btrim(zona_horaria) <> ''),
    calendario_sincronizado BOOLEAN NOT NULL DEFAULT FALSE,
    evento_calendario_id TEXT CHECK (
        evento_calendario_id IS NULL OR btrim(evento_calendario_id) <> ''
    ),
    estado_envio TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado_envio IN (
        'pendiente', 'agendado', 'despachado', 'entregado', 'incidencia'
    )),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT logistica_coords_pareja CHECK ((latitud IS NULL) = (longitud IS NULL)),
    CHECK (NOT calendario_sincronizado OR
        (evento_calendario_id IS NOT NULL AND fecha_programada IS NOT NULL)),
    CHECK (estado_envio <> 'agendado' OR fecha_programada IS NOT NULL)
);

CREATE TABLE public.solicitudes_operador (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_referencia TEXT UNIQUE NOT NULL CHECK (btrim(codigo_referencia) <> ''),
    idempotency_key TEXT UNIQUE NOT NULL
        CHECK (idempotency_key = btrim(idempotency_key) AND idempotency_key <> ''),
    cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
    resumen TEXT NOT NULL CHECK (btrim(resumen) <> ''),
    estado TEXT NOT NULL DEFAULT 'recibida'
        CHECK (estado IN ('recibida', 'en_revision', 'resuelta', 'cerrada')),
    correo_aviso_estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (correo_aviso_estado IN (
        'pendiente', 'enviado', 'error_temporal', 'omitido_sin_webhook', 'incierto'
    )),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Índices solicitados. PK y UNIQUE ya generan sus propios índices.
CREATE INDEX catalogo_categoria_stock_idx ON public.catalogo_productos (categoria, stock);
CREATE INDEX pedidos_cliente_fecha_idx ON public.pedidos (cliente_id, creado_en DESC);
CREATE INDEX pedidos_estado_ticket_idx ON public.pedidos (estado, ticket_enviado);
CREATE INDEX logistica_fecha_estado_idx ON public.logistica_entregas (fecha_programada, estado_envio);
-- Acceso al kardex, referencias y listados de solicitudes por propietario.
CREATE INDEX movimientos_producto_fecha_idx ON public.movimientos_inventario (producto_id, creado_en DESC);
CREATE INDEX movimientos_pedido_idx ON public.movimientos_inventario (referencia_pedido_id)
    WHERE referencia_pedido_id IS NOT NULL;
CREATE UNIQUE INDEX movimientos_compra_unica_idx
    ON public.movimientos_inventario (referencia_pedido_id, producto_id)
    WHERE tipo = 'compra_confirmada';
CREATE INDEX pedido_items_producto_idx ON public.pedido_items (producto_id);
CREATE INDEX solicitudes_cliente_fecha_idx ON public.solicitudes_operador (cliente_id, creado_en DESC);

CREATE FUNCTION public.actualizar_marca_temporal() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    NEW.actualizado_en := clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE TRIGGER clientes_actualizado BEFORE UPDATE ON public.clientes
    FOR EACH ROW EXECUTE FUNCTION public.actualizar_marca_temporal();
CREATE TRIGGER catalogo_actualizado BEFORE UPDATE ON public.catalogo_productos
    FOR EACH ROW EXECUTE FUNCTION public.actualizar_marca_temporal();
CREATE TRIGGER pedidos_actualizado BEFORE UPDATE ON public.pedidos
    FOR EACH ROW EXECUTE FUNCTION public.actualizar_marca_temporal();
CREATE TRIGGER logistica_actualizado BEFORE UPDATE ON public.logistica_entregas
    FOR EACH ROW EXECUTE FUNCTION public.actualizar_marca_temporal();

-- La zona IANA se valida contra los nombres reconocidos por este servidor.
CREATE FUNCTION public.validar_zona_logistica() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.zona_horaria) THEN
        RAISE EXCEPTION 'Zona horaria desconocida: %', NEW.zona_horaria USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.fecha_programada, NEW.zona_horaria, NEW.direccion_entrega, NEW.latitud, NEW.longitud)
            IS DISTINCT FROM (OLD.fecha_programada, OLD.zona_horaria, OLD.direccion_entrega, OLD.latitud, OLD.longitud) THEN
            NEW.calendario_sincronizado := FALSE;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER logistica_validar BEFORE INSERT OR UPDATE ON public.logistica_entregas
    FOR EACH ROW EXECUTE FUNCTION public.validar_zona_logistica();

COMMIT;
