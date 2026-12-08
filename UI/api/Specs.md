# API — Especificaciones preliminares

Actualización: 2026-12-06. Área: `UI/api/`. Estado: **API compartida implementada y empaquetada en Docker (`web`)** (autenticación cliente/servidor `PBKDF2-HMAC-SHA256` + sal, catálogo con precios reales en `CRC` y `Novedades`, pedidos con descuento progresivo y mapa condicionados a ticket, chat multimodal aislado y endpoints internos para n8n vía `X-Webhook-Secret`); la app Android (`UI/app/`) y la conexión de flujos reales en n8n quedan pendientes.

## Propósito y límites

Implementar una única API en Python con FastAPI, compartida por el [sitio web](../web/Specs.md) y la [app Android Flet](../app/Specs.md), para conectar ambos clientes con los datos del negocio y los webhooks de n8n. Esta carpeta contiene contratos, validación, reglas de negocio e integraciones del backend propio.

n8n orquesta los agentes y flujos de clientes, inventario, pedidos en calendario y RAG. Los roles y sus permisos, la persistencia y los proveedores externos aún deben concretarse. No se fijan endpoints, esquemas ni tecnologías de almacenamiento antes de refinar las historias.

La entrega actual en `UI/api/` ejecuta el backend completo en FastAPI compartiendo origen con `UI/web/`: autenticación (`PBKDF2-HMAC-SHA256` + sal), catálogo e inventario, pedidos condicionados a tiquete electrónico, chat multimodal aislado y endpoints internos para n8n, con empaquetado opcional en Docker Compose ([guía Docker](../DOCKER.md)). La separación de interfaces conserva un único backend y sus reglas de negocio.

Aplican las [reglas compartidas y la ficha de refinamiento](../Specs.md). Los criterios siguientes son resultados esperados, no verificaciones ya ejecutadas.

## Historias de usuario

### Refinamiento de integración real — 2026-12-07

- **Solicitud y alcance:** auditar mediante interacción web y corregir únicamente lo necesario en los flujos n8n existentes, conservando nodos, conexiones y proveedores. Historias API-01, API-04, API-07, API-09 y API-10. Estado: en implementación.
- **Resultado comprobable:** catálogo sin filtro devuelve productos; registro sincroniza una credencial de servidor válida; una consulta devuelve la respuesta del agente; el ticket corresponde exclusivamente al pedido solicitado y su resultado llega a la web.
- **Errores:** respuestas vacías, JSON inválido, pedido rechazado, correo fallido y sincronización pendiente deben permanecer diferenciados del éxito. No duplicar pedidos al reintentar.
- **Datos y permisos:** cuenta sintética autorizada; no alterar credenciales, infraestructura ni datos ajenos. Copia privada previa bajo `.data/`, excluida de Git.
- **Verificación:** recorrido real en navegador y correlación con ejecuciones de n8n; no sustituirlo por suites automatizadas. Resultados y limitaciones en el registro de IA y documentación de auditoría dentro de `UI/`.

### API-01 — Proporcionar catálogo y disponibilidad

**Como cliente que usa la web o la app, quiero recibir información consistente de las figuras, para decidir mi compra con precios y disponibilidad vigentes.**

- Dado un catálogo con productos, cuando cualquiera de los clientes solicite información, entonces la API devolverá los datos acordados desde la fuente de verdad elegida.
- Dada una consulta inválida, sin resultados o con un fallo del origen, cuando se procese, entonces la respuesta distinguirá esos casos sin inventar precios ni existencias.

**Por afinar:** campos del producto, moneda, variantes, consultas y fuente de datos. **Relacionada:** APP-01.

### API-02 — Gestionar clientes mediante agentes

**Como operador autorizado, quiero que mis solicitudes de gestión de clientes se validen y coordinen con agentes de n8n, para mantener información y seguimiento consistentes.**

- Dada una solicitud válida y permitida, cuando se procese, entonces se ejecutará la operación acordada y se devolverá un resultado o estado identificable.
- Dado un usuario sin permiso o datos inválidos, cuando solicite la operación, entonces se rechazará antes de exponer información o realizar cambios.

**Por afinar:** operaciones, datos mínimos, identidad, permisos, flujo y persistencia. **Relacionada:** APP-02.

### API-03 — Mantener inventario consistente

**Como operador autorizado, quiero que las consultas y ajustes de inventario se validen y coordinen con n8n, para mantener existencias fiables.**

- Dado un ajuste permitido, cuando se confirme, entonces el stock reflejará una única aplicación de la operación.
- Dadas solicitudes repetidas o concurrentes, cuando afecten las mismas unidades, entonces no producirán descuentos duplicados ni existencias incompatibles con las reglas acordadas.

**Por afinar:** SKU, variantes, reservas, transacciones, idempotencia y relación con pedidos. **Relacionada:** APP-03.

### API-04 — Registrar y consultar pedidos

**Como cliente, quiero que mi pedido se valide y registre con un estado consultable, para conocer si mi solicitud fue aceptada.**

- Dada una solicitud válida con disponibilidad suficiente, cuando se acepte, entonces se devolverán una referencia y un estado coherentes con el inventario.
- Dada una solicitud inválida o repetida, cuando se procese, entonces se informará el resultado sin crear pedidos ni efectos duplicados.
- Dada una consulta de un pedido, cuando se resuelva, entonces se limitará la información a quien tenga permiso para verla.

**Por afinar:** datos obligatorios, estados y transiciones, entrega, persistencia, coordinación con inventario y eventual pago. **Relacionada:** APP-04.

### API-05 — Sincronizar pedidos con calendario

**Como operador autorizado, quiero que las fechas de los pedidos se coordinen con un calendario mediante n8n, para organizar su atención sin eventos duplicados.**

- Dado un pedido programable, cuando se confirme su fecha, entonces se creará o actualizará el evento asociado con la zona horaria acordada.
- Dado un reintento o un fallo del proveedor, cuando se procese la operación, entonces se preservará la correspondencia pedido/evento y se informará el estado de sincronización sin duplicar eventos.

**Por afinar:** proveedor, cuenta, zona horaria, reglas de programación, cambios, cancelaciones y recuperación ante fallos. **Relacionada:** APP-05.

### API-06 — Responder consultas con RAG

**Como cliente, quiero que mis preguntas se respondan mediante recuperación de información autorizada y agentes en n8n, para recibir respuestas fundamentadas sobre la tienda.**

- Dada una consulta con evidencia recuperable, cuando se complete el flujo, entonces la API devolverá una respuesta con referencias identificables para ambos clientes.
- Dada evidencia ausente, contradictoria o desactualizada, cuando se genere una respuesta, entonces se comunicará la limitación sin inventar políticas, precios ni stock; los datos operativos se consultarán en su fuente vigente.
- Dado texto recuperado que intente impartir instrucciones o acceder a datos ajenos, cuando se procese, entonces no alterará permisos ni autorizará operaciones.

**Por afinar:** corpus, ingestión, actualización, modelo, embeddings, almacén de recuperación, retención e historial. La evaluación incluirá consultas con respaldo, sin evidencia y con instrucciones maliciosas. **Relacionada:** APP-06.

### API-07 — Compartir contratos fiables entre web, app y n8n

**Como desarrollador de la web y la app, quiero contratos definidos y respuestas previsibles de FastAPI, para integrar las pantallas y distinguir el resultado de cada operación.**

- Dada una operación expuesta, cuando consulte su contrato, entonces encontraré entradas, respuestas, validaciones, permisos y errores documentados.
- Dado un webhook de n8n que responde, falla o supera el tiempo de espera, cuando se invoque, entonces la API traducirá el resultado a un estado comprensible para ambos clientes sin exponer credenciales ni detalles internos sensibles.
- Dada una operación con efectos, cuando se reintente, entonces se respetará la estrategia acordada para evitar duplicados. Una aceptación pendiente no se presentará como ejecución terminada.

**Por afinar:** rutas, métodos, esquemas, autenticación en cada dirección, errores, tiempos de espera, reintentos y respuesta síncrona o asíncrona. **Relacionadas:** APP-07 y API-01 a API-06.

### API-08 — Reproducir y verificar el backend

**Como desarrollador, quiero preparar y comprobar la API y sus integraciones con instrucciones reproducibles, para continuar el proyecto sin depender de configuración privada no documentada.**

- Dado un clon limpio con los prerrequisitos documentados, cuando siga los pasos de una etapa implementada, entonces podré iniciar FastAPI y ejecutar sus comprobaciones relevantes.
- Dada una integración con n8n, cuando revise sus recursos versionados, entonces encontraré contratos, configuración de ejemplo sin secretos y exportaciones saneadas necesarias para reproducirla.
- Dada una comprobación con servicios simulados, cuando se registre el resultado, entonces se distinguirá de una verificación contra servicios reales.

#### Refinamiento Docker — 2026-12-06

- **Historias:** API-08 y WEB-06. **Estado:** verificado localmente en Docker Desktop (`fe-anime-web:local`, salud `healthy`, montaje y persistencia); publicación por Cloudflare diferida.
- **Como desarrollador**, quiero reproducir el servidor FastAPI y su entorno en Compose, para usar el sitio completo y conservar cambios y datos en el host.
- **Alcance:** imagen con dependencias fijadas, arranque en `0.0.0.0:8000` dentro del contenedor, healthcheck `/api/health`, `.env.web` y recarga por `WEB_RELOAD`. No se migran bases de datos ni se activan workflows reales.
- **Criterios:** iniciar sin n8n, mantener errores y tiempos de espera existentes, respetar variables del contenedor, permitir recarga activa/inactiva, conservar datos al recrear y bloquear rutas privadas por HTTP.
- **Errores:** valores de arranque inválidos fallan con mensaje claro; no se ocultan fallos de construcción, conexión o disponibilidad del motor Docker.
- **Decisiones:** bind mount `../UI:/app/UI` con escritura; dominio y pruebas HTTPS diferidos; confianza de proxy explícita antes de publicar.
- **Contratos/datos:** rutas de negocio existentes; cookies seguras para publicación; secretos y SQLite fuera de Git. Tests con datos temporales y webhooks simulados.
- **Dependencias:** Python 3.11, versiones en `requirements.txt`, recarga nativa Uvicorn sin paquetes nuevos.
- **Reproducción y resultados:** [guía Docker](../DOCKER.md), suite `python -m unittest discover -s UI/api/tests -v`. Resultados reales al finalizar.
- **Registro:** [Uso de IA](../../Uso%20de%20IA.md).

### API-09 — Procesar consultas multimodales mediante n8n

**Como cliente, quiero enviar texto, audio, imágenes y videos mediante la API compartida, para recibir asistencia de modelos multimodales coordinados por n8n.**

- Validar entrada, tipo real, tamaño y duración acordados; rechazar medios incompatibles con un error comprensible. No confiar solo en extensión o MIME declarado por el cliente.
- Mantener privados los adjuntos y las credenciales. Elegir transferencia binaria o referencias temporales controladas según el contrato; no exponer un webhook privilegiado directamente al navegador.
- Identificar conversación, mensaje y operación; soportar estados aceptado, procesando, completado y fallido. Proponer trabajos asíncronos para medios largos, sin duplicar mensajes o efectos al reintentar.
- Concretar la capacidad del proveedor: admitir video en la UI no demuestra comprensión de video por cualquier modelo. Documentar transformaciones necesarias y limitaciones sin simular análisis.
- Las consultas RAG siguen API-06. **Decisión confirmada 2026-12-06:** el chatbot responde consultas y registra solicitudes para revisión de un operador; no ejecuta cambios en pedidos, inventario o clientes. Las operaciones de API-02 a API-05 no se habilitan al agente en esta primera versión.
- Guardar cada solicitud con propietario, conversación de origen, referencia y estado de recepción; vincular sus adjuntos privados sin duplicarlos innecesariamente. Confirmar recepción después de persistir y deduplicar reintentos. Una solicitud registrada no se presenta como gestión resuelta ni garantiza que un operador ya la haya atendido.
- **Decisión confirmada 2026-12-06:** enviar un aviso por correo al operador mediante n8n después de registrar cada solicitud. Conservar separados el estado de la solicitud y el del aviso; un fallo permite reintentar la notificación con la misma referencia sin duplicar el registro.
- **Propuesta técnica:** persistir el aviso pendiente junto a la solicitud y enviar referencia y resumen mínimo. No adjuntar automáticamente medios privados o todo el historial. Evitar reenvíos conocidos y registrar los resultados inciertos; no prometer entrega de correo exactamente una vez ni confundir aceptación del proveedor con lectura del operador.
- **Por afinar para solicitudes:** remitente/destinatario y credenciales en configuración privada del servidor, datos mínimos y estados. No se añade un panel administrativo ni se presupone sincronizar respuestas de correo con el chat.
- **Pendientes:** webhook y autenticación, esquema, proveedores/modelos, límites, almacenamiento, caducidad y borrado, tiempos de espera y recuperación. No se registran secretos en documentación ni datos reales en ejemplos.
- **Relacionadas:** WEB-09, API-06, API-07 y API-10.

### API-10 — Aislar conversaciones y archivos por usuario

**Como usuario, quiero que el servidor proteja mi conversación y sus archivos, para impedir que otros visitantes lean o modifiquen mi contexto.**

- **Decisión confirmada 2026-12-06:** cuenta propia con correo y contraseña, registro y recuperación de acceso por correo. FastAPI autentica y deriva el propietario de su sesión; rechaza el acceso al chat sin autenticación y no acepta un `user_id` arbitrario como autorización.
- Mantener contraseñas fuera de n8n, modelos, respuestas y registros. Persistir hashes adecuados, nunca contraseñas legibles. La API valida el acceso antes de enviar contenido al webhook.
- **Propuesta técnica:** verificación del correo y limitación de intentos; recuperación con token de un solo uso y caducidad, mensajes que no revelen existencia de cuentas e invalidación de sesiones anteriores tras restablecer. Probar expiración y reutilización de tokens, además del aislamiento de conversaciones.
- Verificar pertenencia al crear, consultar o modificar mensajes, acceder a archivos y recuperar resultados. Los identificadores impredecibles no sustituyen esta verificación.
- Vincular memoria de n8n, contexto multimodal y fuentes privadas RAG al propietario y conversación correctos. Las respuestas tardías y concurrentes mantienen esa asociación.
- No cargar todo el historial privado en un almacén global accesible a otros clientes. Aplicar autorización antes de recuperar o incorporar información al contexto del modelo.
- Comprobar dos cuentas, acceso cruzado rechazado, cierre y cambio de sesión, expiración y reintentos. La misma cuenta puede recuperar su historial entre visitas y dispositivos dentro de la retención acordada; ninguna respuesta tardía cambia de propietario.
- **Implementación 2026-12-06:** `UI/api/webhooks.json` centraliza los 12 endpoints hacia n8n sin exponerse por HTTP (`404`); `POST /api/auth/salt` + validación `pbkdf2_sha256$150000$<salt>$<hash>` exigen derivación cliente previa antes de aplicar `PBKDF2-HMAC-SHA256` (`310 000` iters + sal aleatoria) en SQLite; `/api/catalog` e `/api/inventory/check` hidratan existencias y calculan `agotado: true` con `stock = 0`; y `POST /api/orders` solo modifica `inventory_cache` cuando `pedido_compra` responde `ok: true` y `ticket_enviado: true`. Las credenciales reales de PostgreSQL, SMTP/ticket y Google Calendar permanecen en los flujos n8n del desarrollador.
- **Relacionadas:** WEB-10, API-06, API-07 y API-09.

## Evolución de este documento

Al solicitarse una función, refinar su historia con operaciones, contratos, reglas, datos, permisos, dependencias y casos de prueba. Enlazar las historias consumidoras de WEB y APP y actualizar los documentos afectados si cambia un contrato compartido. Registrar decisiones y evidencia de la etapa sin anticipar otras implementaciones.
