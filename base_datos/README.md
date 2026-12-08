# Base de datos — F&E Anime Figures

Entrega SQL del 2026-12-06, ubicada en la raíz por indicación del desarrollador. Siete tablas para catálogo, inventario, cuentas, pedidos, logística y solicitudes del chat. PostgreSQL 17 es la versión objetivo del Compose existente. No se agregan proveedores, pagos, almacenes ni tablas de chat.

## Archivos y ejecución

| Archivo | Uso |
| --- | --- |
| [00_crear_base.sql](00_crear_base.sql) | Crear `fe_anime_figures` y establecer UTC para conexiones nuevas. |
| [01_esquema.sql](01_esquema.sql) | pgcrypto, siete tablas, restricciones (incluyendo sets, coordenadas, teléfono y baja lógica `stock = -1`), índices y triggers. |
| [02_operaciones.sql](02_operaciones.sql) | `calcular_precio_item`, `preparar_pedido`, `confirmar_ticket`, `ajustar_inventario`, `upsert_producto` y `remover_producto`. |
| [03_consultas_n8n.sql](03_consultas_n8n.sql) | Once plantillas parametrizadas para nodos Postgres, catálogo vivo, alta/baja de productos y respuestas de webhook. |
| [04_seed_catalogo.sql](04_seed_catalogo.sql) | Seed idempotente de las 12 figuras oficiales con precios reales en `CRC`, sets, tamaños y `stock = 0`. |
| [tests/regresion.sql](tests/regresion.sql) | Pruebas con datos sintéticos y rollback, solo en una base de pruebas. |
| [tests/verificar.py](tests/verificar.py) | Clúster temporal aislado, regresión, concurrencia y permisos; solo Python estándar. |
| [Specs.md](Specs.md) | Alcance, decisiones y criterios de la entrega. |
| [Uso de IA.md](Uso%20de%20IA.md) | Registro de asistencia y evidencia de verificación. |

Para instalar, usar un rol de despliegue con permisos suficientes, distinto al rol de ejecución de n8n. Desde la raíz, con `psql` disponible y las credenciales configuradas fuera del repositorio:

```powershell
psql -X -v ON_ERROR_STOP=1 -d postgres -f base_datos/00_crear_base.sql
psql -X -v ON_ERROR_STOP=1 -d fe_anime_figures -f base_datos/01_esquema.sql
psql -X -v ON_ERROR_STOP=1 -d fe_anime_figures -f base_datos/02_operaciones.sql
psql -X -v ON_ERROR_STOP=1 -d fe_anime_figures -f base_datos/04_seed_catalogo.sql
```

Son scripts de instalación inicial; no migraciones repetibles. Fallan si ya existen la base o las tablas, sin borrarlas. `CREATE DATABASE` se ejecuta con autocommit, fuera de una transacción. Si se usa pgAdmin, ejecutar el archivo 00 conectado a `postgres`, abrir una conexión a `fe_anime_figures` y ejecutar 01 y 02. No ejecutar el archivo 03 completo: elegir su bloque en cada nodo y proporcionar parámetros. [Referencia de CREATE DATABASE](https://www.postgresql.org/docs/17/sql-createdatabase.html).

## Normalización y atributos exigidos

Se preservan exactamente las entidades y columnas solicitadas. `catalogo_productos.id` es la excepción TEXT a las PK UUID; las otras seis usan `gen_random_uuid()` con pgcrypto instalado. No se incluyen precios ni existencias comerciales inventados.

No se afirma una 3FN estricta sin redundancia: el requisito incluye columnas generadas `agotado` y `subtotal`, un total de cabecera y un saldo de auditoría. Las generadas no aceptan escritura manual; las funciones calculan `total` y `stock_resultante`. Los contactos y precios del pedido son instantáneas históricas, no duplicados que deban actualizarse al cambiar la cuenta o el catálogo. Categoría y subtema permanecen como TEXT según lo solicitado; no se presupone una dependencia global `subtema -> categoria`. Si esa dependencia se establece, habrá que revisar la normalización.

`TIMESTAMPTZ` representa instantes almacenados internamente en UTC. La zona de la sesión determina su presentación; la base nueva usa UTC por defecto. Enviar fechas ISO 8601 con `Z` u offset, por ejemplo `2026-12-20T09:00:00-06:00`, equivalente a `2026-12-20T15:00:00Z`. No convertir `now()` a timestamp sin zona antes de insertarlo. `zona_horaria` conserva la zona IANA de agenda y se valida contra el servidor. [Referencia de fechas PostgreSQL](https://www.postgresql.org/docs/17/datatype-datetime.html).

Las restricciones protegen cantidades, saldos, formatos, estados, moneda de tres letras, coherencia del tiquete y relaciones. El CHECK de moneda verifica formato, no pertenencia al catálogo ISO. `actualizado_en` se mantiene mediante triggers. Un cambio de fecha, zona o dirección invalida la sincronización de Calendar, conservando el ID para actualizar el mismo evento.

## Flujo pedido → SMTP → confirmación

1. FastAPI autentica y valida la petición y llama al webhook `pedido_compra` existente. Para invitados, el modelo admite `cliente_id = NULL`; esto no habilita por sí solo un endpoint público nuevo.
2. Nodo Postgres: llamar a `preparar_pedido` en una sola sentencia. Recibe items como `[{"producto_id":"luffy","cantidad":1}]`; acepta metadatos adicionales, pero toma precio y moneda del catálogo. Bloquea productos en orden estable con `SELECT ... FOR UPDATE`, comprueba stock, guarda `pendiente_ticket` e items y calcula el total. No descuenta existencias.
3. La misma clave y contenido devuelven el pedido existente; contenido diferente se rechaza. El número de pedido se genera con año y UUID para evitar contadores vulnerables a concurrencia. Si ya tiene `ticket_enviado = true`, omitir SMTP y devolver el resultado persistido. Si está cancelado, no enviar.
4. Enviar el correo mediante el nodo SMTP usando las cantidades y precios persistidos. Mantener un número de tiquete estable ligado al pedido. Registrar la fecha real de aceptación del servidor SMTP en la ejecución del flujo.
5. Solo tras la aceptación SMTP, llamar a `confirmar_ticket(pedido_id, ticket_numero, enviado_en)`. Bloquea pedido y productos, vuelve a comprobar stock, descuenta, inserta kardex y marca tiquete/estado dentro de una sola transacción. Cualquier fallo revierte todos esos cambios. Reintentar con el mismo pedido/tiquete no descuenta otra vez.
6. Responder con el bloque 3 de `03_consultas_n8n.sql`. El campo `respuesta` es un objeto JSON: configurarlo como cuerpo del nodo Respond to Webhook, sin envolverlo en el arreglo de filas del nodo Postgres. El contrato conserva los campos que consume FastAPI.

Cada llamada libera sus locks al terminar la transacción. No mantener un `BEGIN` abierto entre nodos ni confiar en que estos compartan conexión. Los bloqueos solo cubren su transacción. [Referencia de locks](https://www.postgresql.org/docs/17/explicit-locking.html).

**Límite del orden solicitado:** entre preparar y confirmar no existe una reserva. Dos pedidos pueden superar la comprobación inicial de la última unidad; solo una confirmación podrá descontarla. Si SMTP ya aceptó el correo del otro pedido, su confirmación falla y hay que reconciliarlo con el operador. En ese caso `ticket_enviado = false` significa que no se completó la confirmación SQL, aunque haya salido un correo. No presentar el correo inicial como garantía irrevocable de disponibilidad. Resolverlo plenamente exigiría reservas/cambio de secuencia, fuera de estas siete entidades.

SMTP y PostgreSQL no comparten una transacción: ni `idempotency_key` ni `FOR UPDATE` garantizan un único correo. Evitar ejecuciones simultáneas del envío para el mismo pedido y conservar la evidencia SMTP en n8n; ante timeout o caída después de enviar, reconciliar antes de reenviar. Para un fallo SQL transitorio, reintentar solo la confirmación con el mismo tiquete y fecha; para stock insuficiente, informar al operador, sin responder éxito ni descontar el caché. La aceptación SMTP no demuestra entrega al buzón ni lectura.

Las cancelaciones, devoluciones y transiciones posteriores requieren un flujo autorizado; no hay devolución automática por cambiar `estado`. La función de ajustes registra cantidades explícitas y no implementa por sí sola la política de devoluciones.

## Parámetros, roles y Telegram

Usar **Execute Query → Query Parameters**, con `$1`, `$2`, etc., como en el archivo 03. No insertar expresiones con texto del usuario directamente en SQL. Los nombres de funciones/tablas son fijos. [Documentación del nodo Postgres](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.postgres/).

Las funciones de negocio usan `SECURITY DEFINER`, objetos calificados y `search_path` limitado; se revoca su ejecución a PUBLIC. Para un rol existente y dedicado llamado `fe_n8n`, el propietario puede conceder:

```sql
GRANT CONNECT ON DATABASE fe_anime_figures TO fe_n8n;
GRANT USAGE ON SCHEMA public TO fe_n8n;
GRANT SELECT ON public.catalogo_productos, public.pedidos,
    public.pedido_items, public.logistica_entregas TO fe_n8n;
GRANT EXECUTE ON FUNCTION public.preparar_pedido(TEXT,TEXT,TEXT,JSONB,UUID,TEXT,TEXT) TO fe_n8n;
GRANT EXECUTE ON FUNCTION public.confirmar_ticket(UUID,TEXT,TIMESTAMPTZ) TO fe_n8n;
GRANT EXECUTE ON FUNCTION public.ajustar_inventario(UUID,TEXT,TEXT,INTEGER,TEXT,UUID) TO fe_n8n;
```

El rol n8n no debe ser superusuario, propietario ni miembro del rol propietario; no conceder escritura directa sobre pedidos, items, stock o kardex, ni lectura de `clientes.password_hash`. Las invariantes entre tablas dependen de estas funciones y permisos, no de un CHECK entre tablas. [Restricciones PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html), [seguridad de funciones](https://www.postgresql.org/docs/17/sql-createfunction.html).

Los permisos de cuentas, solicitudes y actualización de agenda se concederán por separado según cada flujo, limitando columnas. El ejemplo anterior solo habilita catálogo/pedidos/ajustes y lectura de agenda; la consulta 9 requiere permiso específico sobre las columnas de sincronización. El flujo de chatbot no debe tener acceso a las funciones de escritura; el bot Telegram de operador sí debe validar una lista de usuarios autorizados. No dar un ejecutor SQL arbitrario al agente.

Para «reponer 5 del SKU FE-OP-001», resolver el SKU mediante una consulta parametrizada y llamar a `ajustar_inventario` con el slug, delta `5`, tipo `reposicion` y nota del operador. Generar un UUID de operación antes del primer intento y conservarlo ligado al evento de Telegram; usar el mismo UUID en todos sus reintentos. Reutilizarlo con otro contenido produce error. La actualización y el kardex son atómicos; `agotado` cambia automáticamente.

## Integración y autenticación existentes

El DDL y las consultas se entregan exclusivamente en esta carpeta; no cambian el adaptador SQLite actual, los endpoints ni las URLs de webhooks. Los contratos `catalogo_inventario`, `cantidad_producto`, `pedido_compra` y `estado_pedidos` tienen ejemplos compatibles en el archivo 03. Para producción falta configurar los nodos n8n, mapear sus respuestas y probarlos con FastAPI.

`clientes.password_hash` guarda **el verificador final del servidor**, con sal de servidor e iteraciones incluidas, compatible con el módulo de autenticación existente. `client_salt` guarda la sal hexadecimal de la primera derivación. El CHECK valida el formato y un mínimo compatible con las 310 000 iteraciones existentes; no calcula PBKDF2 ni puede demostrar que hubo doble derivación. El valor de primera derivación recibido del navegador o en un webhook de autenticación no debe copiarse directamente a esta columna. La autenticación y comparación constante siguen en FastAPI; no enviar verificadores a modelos, Telegram ni registros del flujo. La derivación cliente no reemplaza HTTPS.

La migración de `users`/sesiones de SQLite no forma parte de este DDL. Antes de habilitar las FK de cuentas, persistir el mismo UUID de usuario en PostgreSQL; no crear otro UUID independiente. El webhook de solicitudes usa `reference_code`, que se mapea a `codigo_referencia`, y `user_id`, que se mapea a `cliente_id`. La referencia de conversación no se guarda aquí porque no está en los atributos solicitados; el historial sigue en su almacenamiento actual.

## Verificación

Comando reproducible con los binarios locales de PostgreSQL (ajustar ruta si se usa otra instalación):

```powershell
python base_datos/tests/verificar.py --pg-bin 'C:\Program Files\PostgreSQL\18\bin'
```

El verificador crea una instancia temporal solo en loopback, puerto efímero y datos sintéticos; detiene y elimina su propio clúster al terminar. No conecta a Compose, a SQLite ni a la base real de la tienda. La autenticación `trust` se limita al clúster temporal de pruebas; no es configuración de despliegue.

Resultado: **correcto en PostgreSQL 18.1**, con código de salida 0. Se comprobaron creación de base, siete tablas, carga inicial del catálogo (`04_seed_catalogo.sql`), preparación SQL de las once consultas parametrizadas, UTC, restricciones de 3 estados (`disponible`, `agotado`, `removido`), precios progresivos por set, pareja de coordenadas en logística, rollback ante fallo después de descontar el primer producto, preparación idempotente y concurrente, dos confirmaciones compitiendo por la última unidad, reintentos sin movimientos duplicados, alta/remoción vía `upsert_producto` / `remover_producto`, agenda y permisos de un rol n8n sin acceso a verificadores ni escritura directa de stock. La instancia temporal fue detenida y eliminada. La ejecución con PostgreSQL 17, SMTP, Telegram, Calendar y n8n reales sigue pendiente; no se presume por comprobar el SQL local.

## Diagrama entidad-relación

```mermaid
erDiagram
    clientes o|--o{ pedidos : realiza
    clientes ||--o{ solicitudes_operador : registra
    pedidos ||--|{ pedido_items : contiene
    catalogo_productos ||--o{ pedido_items : figura
    catalogo_productos ||--o{ movimientos_inventario : registra
    pedidos o|--o{ movimientos_inventario : referencia
    pedidos ||--o| logistica_entregas : programa
```

La función exige al menos un item por pedido. El rol propietario podría crear una cabecera vacía con SQL directo: esa regla entre tablas se protege con la ruta de escritura y los permisos descritos, no solo con la FK.
