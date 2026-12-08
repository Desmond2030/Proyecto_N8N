# Proyecto 3: Tienda de figuras anime con agentes y automatización en n8n

**Estado:** definición inicial y desarrollo por etapas.

**Última actualización:** 2026-12-06.

**Contexto:** proyecto de inteligencia artificial aplicada y automatización.

**Curso:** BD-151 Inteligencia Artificial Aplicada — Colegio Universitario de Cartago

**Profesor:** Osvaldo González Chaves

**Año:** 2026

## Integrantes

| Nombre | Carné | Correo |
| --- | --- | --- |
| Desmond Akin Bermúdez Rodríguez | 305270891 | 305270891@cuc.cr |
## Descripción del problema

La venta de figuras anime requiere mantener coordinados el catálogo, la disponibilidad, los datos de clientes y los pedidos. La atención de consultas y la programación de pedidos también deben apoyarse en información consistente del negocio.

Este proyecto propone una tienda accesible desde la web y una aplicación Android, con una web independiente, una app Android en Flet y una API compartida en FastAPI. Los flujos de n8n coordinarán agentes para gestión de clientes, inventario, pedidos en calendario y un chatbot con generación aumentada por recuperación (RAG).

El desarrollo se realiza por partes: el desarrollador indica qué función se trabaja en cada etapa. Las especificaciones se refinan conforme evoluciona `UI/`.

## Objetivos

- Ofrecer una experiencia de consulta y compra de figuras anime en web y Android.
- Centralizar validaciones, reglas de negocio e integraciones en una API Python.
- Integrar agentes mediante n8n para asistir en la gestión de clientes e inventario.
- Coordinar los pedidos con un calendario y mostrar su estado de sincronización.
- Responder consultas con un chatbot respaldado por fuentes autorizadas de la tienda.
- Mantener una interfaz legible y adaptable, con transiciones entre páginas y animaciones durante el scroll.
- Conservar un repositorio útil y reproducible, sin credenciales ni archivos temporales versionados.

## Estado actual

| Componente | Evidencia disponible | Estado |
| --- | --- | --- |
| Documentación general | README, instrucciones para agentes y registro de uso de IA | Disponible |
| Especificaciones de WEB | 10 historias en `UI/web/Specs.md` | Inicio, categorías dinámicas y chat multimodal implementados en `UI/web/` |
| Especificaciones de APP | 11 historias en `UI/app/Specs.md` | Estilo y movimiento definidos; funciones sin implementar |
| Especificaciones de API | 10 historias de usuario en `UI/api/Specs.md` | Autenticación con sal + PBKDF2 cliente/servidor, inventario/pedidos condicionados a ticket, medios y 12 claves en `UI/api/webhooks.json` implementados |
| Infraestructura en Compose | PostgreSQL, Redis, n8n, Cloudflare Tunnel y servicio `web` (`UI/DOCKER.md`) | Servicio `web` (`fe-anime-web:local`) verificado en Docker Desktop; publicación HTTPS y flujos reales n8n pendientes |
| Inicio web y páginas temáticas | `UI/web/index.html`, `categorias.html`, `asistente.html`, CSS, JS y Anime.js local | Web multipágina en Índigo Aizome con marcos animados, transiciones y chat conectado a `UI/api/` |
| App Android Flet | Carpeta y especificaciones | Implementación pendiente |
| Componentes visuales Anime.js | Integración descrita en APP-11 mediante `flet-webview` | Implementación y validación multiplataforma pendientes |
| Conceptos web vigentes | [Inicio neutral, chat/acceso, catálogo, detalle y diez ambientes](UI/web/conceptos/README.md) | Una versión por concepto; base neutral actualizada a Índigo Aizome y Plata Lunar (Umbral lunar / índigo), marcos ambientales por tema y [video demostrativo](UI/web/conceptos/temas/demo-marcos-transiciones.mp4); lámina estática de Pokémon pendiente |
| Concepto móvil vigente | [Inicio, detalle y asistente](UI/app/conceptos/README.md) | Lámina móvil actualizada a Índigo Aizome y Plata Lunar (Umbral índigo), coherente con web, chat y marcos periféricos |
| Categorías y chat temático | [Plan vigente](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7), historias WEB-07 a WEB-10 y API-09/API-10 | Implementado en `UI/web/` y `UI/api/`; los endpoints se configuran en `UI/api/webhooks.json` |
| API FastAPI | [UI/api/main.py](UI/api/main.py), [run.py](UI/api/run.py), [webhooks.json](UI/api/webhooks.json) y [tests/test_api.py](UI/api/tests/test_api.py) | Implementada para cuentas (`PBKDF2` + sal), catálogo/existencias, pedidos con ticket previo, calendario, medios y 12 webhooks |
| Flujos de negocio y agentes | [UI/api/webhooks.json](UI/api/webhooks.json) y contratos en [UI/api/README.md](UI/api/README.md) | Arquitectura lista para pegar URLs reales de n8n; flujos n8n creados y conectados por el desarrollador |
| Calendario y chatbot RAG | Historias y criterios preliminares | Implementación pendiente |

La existencia de la configuración Docker y de volúmenes locales no demuestra que los servicios estén activos ni que los flujos de la tienda estén configurados.

## Componentes funcionales previstos

| Módulo | Función | Historias APP / API |
| --- | --- | --- |
| Catálogo | Consultar figuras, precios y disponibilidad | APP-01 / API-01 |
| Clientes | Gestionar información y seguimiento con asistencia de agentes | APP-02 / API-02 |
| Inventario | Consultar existencias y procesar ajustes permitidos | APP-03 / API-03 |
| Pedidos | Solicitar pedidos y consultar su estado | APP-04 / API-04 |
| Calendario | Programar pedidos y coordinar cambios de fecha | APP-05 / API-05 |
| Chatbot RAG | Responder consultas con información recuperada y referencias | APP-06 / API-06 |

Las historias restantes cubren navegación, contratos, experiencia visual, compatibilidad con web y Android y reproducción del entorno. Los criterios detallados pertenecen a los [Specs de APP](UI/app/Specs.md) y los [Specs de API](UI/api/Specs.md).

## Datos y fuentes de conocimiento

El esquema de base de datos está definido en `base_datos/` y los precios individuales/por set de las doce figuras iniciales proceden de `Imagenes/Pagina/Precios/` (sin inventar stock):

- Catálogo e inventario: [base_datos/01_esquema.sql](base_datos/01_esquema.sql) y [04_seed_catalogo.sql](base_datos/04_seed_catalogo.sql) con precios en `CRC`, sets, tamaños y 3 estados de inventario (`>0` disponible, `0` agotado, `<= -1` removido), actualizable vía API interna desde n8n.
- Clientes y pedidos: cuentas con correo, nombre, teléfono vinculado, hash+sal cliente/servidor, desglose de descuento progresivo, coordenadas de entrega en mapa (`latitud`/`longitud`) y detalles opcionales.
- Calendario: proveedor, zona horaria (`America/Costa_Rica`) y reglas de sincronización en `logistica_entregas` y webhook `calendario_pedido`.
- RAG: documentos autorizados sobre productos, políticas y servicios de la tienda (pendiente conectar flujos reales en n8n).

El chatbot deberá reconocer cuándo carece de evidencia. Los precios y existencias se consultarán en su fuente vigente; no dependerán de inferencias del modelo ni de documentos desactualizados. Para desarrollo se utilizarán datos sintéticos o saneados y recursos visuales con procedencia conocida.

## Tecnologías y arquitectura

| Tecnología | Uso |
| --- | --- |
| Python | Lenguaje base y único lenguaje del backend propio |
| Flet | App Android en `UI/app/`, pendiente |
| HTML/CSS/JavaScript | Presentación web en `UI/web/`; sin lógica de backend |
| Anime.js 4.2.2 | Animaciones del inicio web; copia local con licencia MIT. APP-11 conserva su integración móvil pendiente |
| flet-webview | Integración prevista de los componentes web animados en Flet; compatibilidad concreta pendiente de comprobar |
| FastAPI | API, validaciones, reglas de negocio y comunicación con n8n |
| n8n | Orquestación de flujos y agentes |
| Docker Compose | Configuración existente de servicios auxiliares |
| PostgreSQL y Redis | Servicios declarados en Compose; uso concreto por la tienda pendiente |
| Cloudflare Tunnel | Servicio declarado en Compose; publicación y configuración de acceso no verificadas |

Flujo de interacción previsto:

```text
WEB HTML/CSS/JS      APP Android Flet
       |                    |
       +---------+----------+
                 v
API FastAPI: contratos, permisos y reglas de negocio
          |
          v
Webhooks de n8n: agentes y automatización
          |
          +-- Clientes e inventario
          +-- Pedidos y calendario
          +-- Recuperación documental y chatbot RAG
```

La vista previa web requiere Python 3.11 o posterior y usa solo su biblioteca estándar. Las versiones de Flet y FastAPI se fijarán al implementar esas áreas. Se podrán incorporar bibliotecas visuales adicionales y otros lenguajes únicamente para presentación, comprobando su compatibilidad con el destino correspondiente.

El inicio web usa Anime.js para entrada por capas y paneles. El scroll de portada, tarjetas y sección editorial responde a la posición en ambos sentidos mediante JavaScript de presentación y CSS, con alternativa de movimiento reducido. Flet conservará la navegación y animaciones de la app. La integración móvil de Anime.js requiere un componente pequeño validado en Android antes de ampliar su uso.

La animación de Anime.js actúa dentro del contenido web; seguir el scroll exterior de Flet requiere integración explícita. La etapa deberá definir versiones y carga reproducible de recursos, manejar las diferencias entre iframe web y WebView Android y ofrecer movimiento reducido o una alternativa estática. Los criterios se detallan en APP-11 de los [Specs de APP](UI/app/Specs.md).

## API y webhooks

La API FastAPI en `UI/api/` expone endpoints para catálogo sincronizado (`/api/catalog`, `/api/inventory/check`), autenticación con derivación `PBKDF2-HMAC-SHA256` + sal cliente (`/api/auth/salt`, `/register`, `/login`, `/me`, `/password-reset/*`), conversaciones/medios/solicitudes (`/api/conversations/*`), compras condicionadas a tiquete electrónico (`/api/orders`) y calendario (`/api/orders/{pedido_id}/calendar`).

Todas las direcciones de los flujos de n8n se centralizan en **[UI/api/webhooks.json](UI/api/webhooks.json)** (12 claves listas para completar por el desarrollador, detalladas junto con sus contratos JSON en [UI/api/README.md](UI/api/README.md)). Ninguna URL de n8n, secreto o credencial se expone al navegador ni se sirve por HTTP (`/webhooks.json` devuelve `404`).

La integración con n8n deberá definir autenticación, tiempos de espera, reintentos y prevención de efectos duplicados. Una operación pendiente no se presentará como terminada. Las credenciales de n8n, calendario, modelos y almacenamiento permanecerán en el servidor.

## Estructura del proyecto

```text
Practicas/
├── README.md                    # Presentación y estado del proyecto
├── AGENTS.md                    # Instrucciones para agentes de desarrollo
├── Uso de IA.md                 # Registro de asistencia de IA
├── .gitignore                   # Exclusiones de versionado
├── UI/
│   ├── Specs.md                 # Índice y reglas de refinamiento
│   ├── web/                    # Web multipágina (inicio, categorías y chat) y recursos locales
│   │   ├── Specs.md            # Historias y alcance de la web
│   │   ├── index.html          # Inicio neutral aleatorio
│   │   ├── categorias.html     # Páginas temáticas y marcos ambientales
│   │   └── asistente.html      # Chat multimodal autenticado
│   ├── app/
│   │   └── Specs.md            # Historias de la app Android Flet
│   └── api/
│       ├── Specs.md            # Historias de backend FastAPI
│       ├── webhooks.json       # Archivo exclusivo de endpoints n8n (12 claves)
│       ├── webhooks.example.json # Plantilla de referencia de webhooks
│       ├── main.py             # API FastAPI y rutas estáticas permitidas
│       └── run.py              # Arranque unificado (API + web)
├── N8N-Compose/
│   ├── .env.web.example        # Plantilla de entorno del servicio web
│   └── docker-compose.yml       # Servicios Compose (incluye web, postgres, redis, n8n y cloudflared)
├── Imagenes/                    # Recursos locales; excluidos de Git
├── N8N_Vol/                     # Datos locales persistentes; excluidos de Git
└── PostgreSQL_Vol/              # Datos locales persistentes; excluidos de Git
```

Los directorios locales excluidos no forman parte de un clon limpio. Los catorce archivos indicados en `Imagenes/Pagina` se copiaron íntegros a `UI/web/assets/`, que sí forma parte de la entrega. La página no depende de la carpeta excluida.

## Instalación y configuración

### Inicio web completo + API FastAPI y webhook de n8n

Desde la raíz, con Python 3.11+ y los paquetes de `UI/api/requirements.txt`:

1. Ingresa las URLs de tus flujos de n8n en **`UI/api/webhooks.json`** (12 claves: `chat_bot`, `catalogo_inventario`, `cantidad_producto`, `pedido_compra`, `ticket_correo`, `calendario_pedido`, etc.). Para ejecución en contenedor o secretos compartidos (`N8N_WEBHOOK_SECRET`, `FE_SESSION_SECRET`), copia [N8N-Compose/.env.web.example](N8N-Compose/.env.web.example) como `N8N-Compose/.env.web` (o define `UI/api/.env` en local).
2. Inicia el servidor unificado (API + páginas web):

```powershell
python UI/api/run.py
```

Abrir [http://127.0.0.1:8000](http://127.0.0.1:8000) (o `--port 8010`). Para ejecutar el sitio completo en contenedor mediante Compose (`N8N-Compose/.env.web`, `WEB_RELOAD`, persistencia en `UI/api/.data` y ruta futura en Cloudflare), consulta [UI/DOCKER.md](UI/DOCKER.md). Más detalles en [UI/api/README.md](UI/api/README.md) y [UI/web/README.md](UI/web/README.md).

### Pruebas automatizadas de API

```powershell
python -m unittest discover -s UI/api/tests -v
```

### App Android (Flet)

La implementación móvil en `UI/app/` sigue pendiente; sus contratos consumirán la misma API en `UI/api/`.

### Infraestructura existente

El archivo [docker-compose.yml](N8N-Compose/docker-compose.yml) declara los siguientes servicios:

| Servicio | Imagen declarada | Puerto publicado en el host | Archivo de entorno local requerido |
| --- | --- | --- | --- |
| Web + API (`web`) | `fe-anime-web:local` (`UI/Dockerfile.web`) | `127.0.0.1:8000` | `N8N-Compose/.env.web` (plantilla [.env.web.example](N8N-Compose/.env.web.example)) |
| PostgreSQL | `postgres:17` | `5432` | `N8N-Compose/.env.postgres` |
| Redis | `redis:latest` | `6379` | `N8N-Compose/.env.redis` |
| n8n | `n8nio/n8n:latest` | `5678` | `N8N-Compose/.env.n8n` |
| Cloudflare Tunnel | `cloudflare/cloudflared:latest` | Sin puerto publicado en Compose | `N8N-Compose/.env.cloudflare` |

Para reproducir esta infraestructura se necesitan Docker con Compose y los archivos de entorno locales de cada servicio (excluidos de Git). Para el servicio `web`, la plantilla versionable está en [N8N-Compose/.env.web.example](N8N-Compose/.env.web.example); el arranque local de `web` fue verificado en Docker Desktop (`fe-anime-web:local`).

La preparación reproducible de los servicios restantes deberá completar plantillas sin secretos en `N8N-Compose/` y fijar las imágenes que hoy utilizan `latest`. La persistencia declarada corresponde a `N8N_Vol/`, `PostgreSQL_Vol/` y `UI/api/.data/` + `UI/web/assets/productos/`; Redis no tiene un volumen persistente declarado.

## Ejecución y uso

El sitio web completo (inicio neutral, categorías temáticas, catálogo con precios reales en `CRC`, detalle apilado con mapa de entrega, cuenta vinculada y chat multimodal autenticado) corre mediante FastAPI (`UI/api/run.py` o servicio `web` de Compose) en [http://localhost:8000](http://localhost:8000). El puerto `5678` pertenece a n8n para ejecutar los flujos que responden a [UI/api/webhooks.json](UI/api/webhooks.json).

La publicación HTTPS en Cloudflare Tunnel, los flujos reales de n8n (SMTP, RAG, Telegram, Calendar) y el paquete Android siguen pendientes de conexión y verificación integral.

## Entregables y validación

- [x] Instrucciones de desarrollo en `AGENTS.md`.
- [x] Historias preliminares separadas para APP y API.
- [x] Registro de uso de IA y documentación general.
- [x] Inicio web independiente con estilo oscuro, recursos del desarrollador y animaciones.
- [x] Web multipágina con temas fieles por categoría, marcos perimetrales, transiciones, chat oculto hasta login y estado **Agotado**/disponible.
- [ ] App Android Flet con la misma dirección visual y movimiento.
- [ ] Componente visual con Anime.js integrado mediante `flet-webview` y validado en web y Android (APP-11).
- [x] API FastAPI con contratos, validación binaria, hash+sal cliente/servidor, inventario/pedidos condicionados a ticket y `UI/api/webhooks.json` (verificada con pruebas automatizadas simuladas).
- [ ] Conectar workflows reales en n8n (PostgreSQL, RAG, correo de ticket y Google Calendar) pegando sus URLs en `UI/api/webhooks.json` y probar extremo a extremo.
- [ ] Instalación reproducible de la aplicación e integraciones, con ejemplos sin secretos.
- [ ] Verificaciones de comportamiento, integración y experiencia visual en ambos destinos.

La validación se realizará contra los criterios de cada historia. Se revisarán estados vacíos y de error, solicitudes repetidas, consistencia de inventario y pedidos, permisos, respuestas del RAG y layouts sin solapamientos. Las pruebas con simulaciones se distinguirán de las realizadas con servicios reales.

## Resultados y próximos pasos

El resultado actual incluye la web multipágina en `UI/web/`, el backend compartido FastAPI en `UI/api/`, su empaquetado verificado en Docker (`UI/DOCKER.md`) y el esquema PostgreSQL verificado en `base_datos/`.

El siguiente paso es implementar y conectar los flujos reales en n8n sobre `UI/api/webhooks.json` (catálogo vivo, pedidos/SMTP, calendario, RAG y altas/bajas por API interna), configurar la ruta HTTPS pública en Cloudflare cuando se elija dominio, y luego retomar la app móvil Flet en `UI/app/`.

## Documentación relacionada

- [WEB/README.md](UI/web/README.md): ejecución del inicio, recursos y verificación.
- [WEB/Specs.md](UI/web/Specs.md): alcance e historias de la web independiente.

- [Conceptos web vigentes](UI/web/conceptos/README.md): inicio neutral, chat, catálogo, detalle y temas; una versión por concepto.
- [Concepto móvil vigente](UI/app/conceptos/README.md): inicio, detalle y asistente con la misma identidad neutral.
- [Reglas de movimiento](UI/web/conceptos/movimiento.md): entrada, scroll reversible, expansión, panel y transición neutral compartida.
- [AGENTS.md](AGENTS.md): instrucciones de trabajo y cuidado del repositorio.
- [UI/Specs.md](UI/Specs.md): índice, relaciones entre áreas y ficha de refinamiento.
- [APP/Specs.md](UI/app/Specs.md): historias de interfaz y experiencia de usuario.
- [API/Specs.md](UI/api/Specs.md): historias de negocio e integración.
- [Uso de IA.md](Uso%20de%20IA.md): aportaciones de IA, verificaciones y limitaciones.

Este README adapta la organización del ejemplo de `Proyecto_Abandono_Clientes` proporcionado por el desarrollador. Los datos académicos, integrantes, modelos, resultados e instrucciones específicos de aquel proyecto no se trasladan automáticamente a este.
