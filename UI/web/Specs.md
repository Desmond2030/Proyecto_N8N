# WEB — Tienda y asistente temático

Actualización: 2026-12-06. Estado ejecutable: inicio neutral (`index.html`), páginas temáticas (`categorias.html`) y chat multimodal autenticado (`asistente.html`) implementados en paleta Índigo Aizome y Plata Lunar, servidos mediante `UI/api/run.py` o el servicio Docker `web`. La auditoría completa de accesibilidad y la prueba física en Android quedan pendientes.

## Decisiones y límites

Esta carpeta contiene exclusivamente la interfaz web (`index.html`, `categorias.html`, `asistente.html`). La app Flet vive en `../app/` y ambas consumen la misma API FastAPI en `../api/` (sin lógica de negocio en JavaScript). Para ejecución completa con API y chat se utiliza `UI/api/run.py` o Docker Compose ([guía Docker](../DOCKER.md)).

La dirección visual elegida y las reglas de movimiento se centralizan en [UI/Specs.md](../Specs.md). Los [conceptos vigentes](conceptos/README.md) mantienen una sola referencia por pantalla o ambiente: inicio neutral, chat/acceso, catálogo, detalle y temas por categoría. Por instrucción del desarrollador, los recursos comerciales proceden de `Imagenes/Pagina`, incluido el logo de F&E Anime Figures. Se conservan las imágenes originales; los controles, títulos y descripciones de la página son HTML real.

## Historias del inicio implementado

### WEB-01 — Descubrir la colección desde el inicio

**Como visitante, quiero una portada con una figura protagonista y una selección visual, para descubrir el carácter de la tienda.**

- La portada presenta el mensaje, una figura completa y una acción que desplaza a la selección de la misma página.
- Las doce imágenes de figuras aportadas tienen nombre y descripción visual, con seis visibles inicialmente y un control para ampliar la selección en la misma página. No se afirman stock, precios, descuentos ni ventas reales.
- La sección editorial aporta contexto sobre las colecciones representadas en las imágenes del desarrollador, sin inventar garantías comerciales.

### WEB-02 — Recorrer una sola página

**Como visitante, quiero enlaces claros al inicio, la selección y la sección de colección, para orientarme sin encontrar páginas vacías.**

- Los enlaces resuelven a secciones existentes. El menú móvil puede abrirse/cerrarse y se cierra al elegir un destino o pulsar Escape.
- La navegación funciona con teclado; hay acceso directo al contenido, foco visible y títulos ordenados.
- No se añaden rutas de catálogo, pedidos, cuenta o compra que excedan esta entrega.

### WEB-03 — Explorar con el movimiento elegido

**Como visitante, quiero entradas suaves y revelado progresivo al desplazarme, para explorar sin perder legibilidad.**

- Anime.js conserva la entrada inicial escalonada y las transiciones de los diálogos. El scroll de portada, tarjetas y sección editorial responde continuamente a la posición: al bajar entran desde abajo y salen por arriba; al subir recorren los mismos estados en sentido inverso, incluso al cambiar de dirección a mitad de transición.
- El contenido queda completamente visible en la zona de lectura. El desplazamiento ornamental no supera 24 px y no captura la rueda, el tacto ni el teclado. Los elementos con foco permanecen estáticos y legibles.
- Expandir o contraer la selección, redimensionar y volver desde un diálogo recalcula el movimiento sin acumular animaciones ni perder la posición del control.
- Las tarjetas abren una vista previa con continuidad de posición y tamaño; al cerrar se recuperan scroll y foco.
- El panel inferior usa apertura/cierre de 500/450 ms y una atenuación progresiva; la vista previa usa 550/500 ms.
- Con movimiento reducido no hay desplazamientos ni animaciones ornamentales. Al cambiar la preferencia se detiene el movimiento activo.
- Si Anime.js falla, las interacciones básicas siguen funcionando. Sin JavaScript, la información principal y los enlaces de sección permanecen visibles.

**Refinamiento 2026-12-05:** sustituir el revelado de una sola ejecución por scroll reversible. **Refinamiento visual 2026-12-06:** conservar las [reglas de movimiento](conceptos/movimiento.md) y una única referencia visual por concepto. Umbral lunar / índigo propone un arco plateado con halo lunar para Inicio ↔ Chat; las categorías mantienen sus motivos propios y suman un marco ambiental animado continuo en esquinas/bordes, no interactivo (`pointer-events: none`), sin cubrir texto ni foco. Duración orientativa de 550 ms en transiciones; cancelar efectos pendientes al elegir otro destino. Con movimiento reducido, las transiciones ornamentales y el marco ambiental quedan estables.

### WEB-04 — Mirar una pieza sin salir del inicio

**Como visitante, quiero ampliar una pieza dentro de la portada, para apreciar su imagen y volver al mismo lugar.**

- La vista previa muestra solo imagen, nombre, colección y descripción ilustrativa, sin carrito ni pedido.
- El diálogo admite cierre por botón, Escape y fondo; mantiene el foco dentro mientras está abierto y lo devuelve al control de origen.
- Cierre rápido, cambios de tamaño y aperturas sucesivas no dejan clones, contenido duplicado ni scroll bloqueado.

### WEB-05 — Reconocer el acceso al futuro asistente

**Como visitante, quiero identificar dónde consultaré al asistente, para comprender el recorrido previsto.**

- El acceso abre un panel visual y avisa que el asistente estará disponible próximamente.
- Ofrece volver a la selección; no envía preguntas, no simula respuestas ni consume n8n/RAG.
- El panel comparte las reglas de foco, cierre y movimiento reducido de la vista previa.

### WEB-06 — Usar y reproducir el inicio

**Como visitante, quiero una página cómoda en escritorio y móvil; como desarrollador, quiero ejecutarla desde un clon limpio.**

- A 390, 768 y 1440 píxeles de ancho no debe aparecer scroll horizontal ni texto o controles superpuestos. Revisar también 320 px y aumento de texto.
- Texto sobre fondos tranquilos, controles distinguibles, foco visible y objetivos táctiles de al menos 44 px. Validar contraste de los colores utilizados.
- Imágenes, Anime.js con versión y licencia, estilos y scripts son locales. No se necesita CDN en ejecución.
- Vista previa estática con Python 3.11+ y biblioteca estándar; sitio completo con las dependencias fijadas de FastAPI. No versionar cachés, logs ni capturas temporales.

#### Refinamiento Docker — 2026-12-06

- **Historias:** WEB-06 y API-08. **Estado:** verificado localmente en Docker Desktop (`http://localhost:8000` `healthy`, montaje en vivo y `WEB_RELOAD`); cookies `Secure` en navegador y dominio Cloudflare pendientes.
- **Como desarrollador**, quiero ejecutar web, API y chat desde Compose con `UI/` montada, para editar desde el IDE del host.
- **Alcance:** servicio `web`, imagen Python, `.env.web` independiente, persistencia en el host y recarga Python configurable. App Android, nuevas funciones de negocio y publicación efectiva quedan fuera de esta entrega.
- **Criterios:** al iniciar `web`, páginas y API responden por localhost; editar un estático y refrescar refleja el cambio; editar Python recarga solo con `WEB_RELOAD=true`; recrear `web` conserva los datos del montaje.
- **Errores:** puerto ocupado, entorno inválido, Docker detenido y n8n no disponible se documentan sin simular éxito.
- **Decisiones:** acceso local y futura ruta Cloudflare; dominio diferido. Las credenciales permanecen en servidor y no se sirven archivos privados.
- **Contratos:** sin cambios de rutas ni contratos comerciales; configuración de arranque ampliada en API-08.
- **Datos/permisos:** `UI/` de lectura/escritura; pruebas sintéticas aisladas de los datos existentes.
- **Dependencias:** Python 3.11 y `api/requirements.txt`; Docker Compose.
- **Reproducción y verificaciones:** [guía Docker](../DOCKER.md); resultados reales al finalizar. Cloudflare y Android no se consideran validados por pruebas locales.
- **Registro:** [Uso de IA](../../Uso%20de%20IA.md).

## Ampliación en planificación — 2026-12-06

El [plan vigente](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7) reúne decisiones, propuestas técnicas, renders y preguntas abiertas. Estas historias amplían el alcance del inicio; no representan funciones ejecutables ni aprobación del plan completo.

### WEB-07 — Descubrir imágenes aleatorias con fondo coordinado

**Como visitante, quiero encontrar imágenes aleatorias en el inicio con un fondo acorde a cada una, para descubrir distintas colecciones en un ambiente coherente.**

- Cada imagen tiene una asociación explícita con categoría, fondo y paleta; figura y fondo cambian de manera coordinada.
- Dado el inicio neutral, mantener una base índigo aizome, pizarra nocturna, perla y plata lunar reconocible en cabecera y controles, mientras el ambiente del hero se adapta a la imagen. El [render de inicio](conceptos/inicio-neutral.png) representa ese estado neutral, sin limitar las siete categorías previstas.
- Al volver desde el chat, recuperar la imagen realmente vista, su pausa, el foco y el scroll, con el gesto neutral inverso cuando el movimiento esté habilitado.
- La carga del siguiente recurso no muestra combinaciones incorrectas ni vacía el contenido actual. Un fallo conserva una alternativa legible.
- Se mantienen movimiento reducido, navegación por teclado y presupuesto orientado a Android de gama media. No se descargan todos los fondos al iniciar.
- **Decisión confirmada 2026-12-06:** rotación automática de la secuencia aleatoria, con pausa/reanudación y controles de avance/retroceso. La pausa explícita se conserva hasta reanudar; los cambios no desplazan el foco.
- Con movimiento reducido, iniciar sin rotación automática y mantener controles manuales sin efectos ornamentales. La portada y la pestaña no visibles suspenden el temporizador, sin acumular cambios al volver.
- **Propuesta técnica:** 8 segundos de lectura entre cambios, ajustables al revisar; barajar sin repetición inmediata y hacer que Anterior recupere la imagen realmente vista. Preparar solo el próximo par imagen/fondo; conservar el actual si el destino tarda o falla. La interacción manual pausa hasta reanudación explícita.
- **Relacionadas:** WEB-01, WEB-03 y WEB-06.

### WEB-08 — Recorrer páginas y subtemáticas por categoría

**Como visitante, quiero una página por anime o categoría, con su tema y transición, para explorar sus figuras sin perder la orientación.**

- Conservar el inicio general y páginas propias para One Piece, Demon Slayer, Pokémon, Naruto, Digimon, Toy Story y Disney.
- Dentro de cada página, recorrer las subtemáticas mediante scroll y accesos directos. Avanzar o retroceder por el mismo punto produce el mismo progreso visual.
- Usar colores de los fondos aportados y motivos propios —hojas, brasas, rayos, ondas o nubes— en transiciones breves y expresivas. El rango de 450–650 ms es una propuesta para cambios de categoría, no una duración impuesta al scroll.
- Mantener en cada tema un marco ambiental animado continuo y puramente estético en esquinas o bordes exteriores (como ramas con hojas o glicinas movidas por el viento, llamas en esquinas inferiores, nodos digitales, olas o chispas), no interactivo (`pointer-events: none`, `aria-hidden="true"`), sin solapar la lectura ni controles y detenido con movimiento reducido.
- Enlaces directos, Atrás/Adelante, foco y cancelación de cambios rápidos siguen funcionando; no se acumulan capas.
- Organizar originales por categoría en `assets/` y generar derivados reproducibles sin modificar la fuente. Comentar el cálculo del progreso, la carga y la limpieza de efectos.
- **Relacionadas:** WEB-02, WEB-03 y WEB-06. [Renders disponibles](conceptos/temas/README.md) y [video demostrativo de marcos y transiciones](conceptos/temas/demo-marcos-transiciones.mp4); el render estático de Pokémon sigue pendiente.

### WEB-09 — Consultar al asistente temático con medios

**Como cliente, quiero una página propia de asistencia y gestión donde enviar texto, audio, imágenes y videos, para explicar mi consulta a modelos multimodales mediante n8n.**

- La página comparte la identidad neutral del inicio y la app. El [chat y acceso](conceptos/chat-acceso.jfif) es su referencia única; la transición Inicio ↔ Chat está representada en el [inicio](conceptos/inicio-neutral.png). Al llegar, retirar el arco y mantener estable la conversación, sin desplazar el texto al redactar ni ocultar controles al abrir el teclado móvil. El cambio visual conserva cuenta, borrador e historial.
- Permitir revisar y retirar adjuntos antes de enviar; indicar tipo, tamaño y estados de carga, procesamiento, respuesta y fallo. Conservar el borrador cuando sea posible.
- La web usa la API FastAPI compartida; esta valida y comunica con el webhook de n8n. Las credenciales y decisiones de negocio permanecen en el servidor.
- Distinguir una solicitud aceptada de una respuesta terminada. Las respuestas tardías se vinculan al mensaje y conversación de origen; los reintentos no duplican envíos.
- Mostrar integración no configurada o no disponible sin inventar respuestas ni afirmar gestiones completadas.
- **Decisión confirmada 2026-12-06:** primera versión de consultas y solicitudes para revisión de un operador. El chatbot no ejecuta cambios en pedidos, inventario o clientes. Una solicitud recibida no equivale a una gestión resuelta.
- Al registrar una solicitud, mostrar referencia y estado de recepción solo después de que el backend confirme su almacenamiento. Un fallo o reintento no debe producir solicitudes duplicadas.
- **Propuesta de interacción:** presentar un resumen editable y pedir confirmación para registrar la solicitud; una consulta sobre una posible gestión no genera por sí sola una solicitud.
- **Decisión confirmada 2026-12-06:** n8n avisa por correo al operador de cada solicitud registrada. La UI distingue recepción de solicitud, aviso al operador y resolución; un fallo del correo no pierde el registro ni debe invitar a crear otro duplicado.
- **Pendientes:** configuración del correo, formatos/tamaños/duración, modelos, retención y borrado. Adjuntar audio no confirma grabación en vivo ni llamadas. No se presupone salida de audio/video del modelo por admitirlos como entrada.
- **Relacionadas:** WEB-05 (sustituir su acceso provisional cuando exista integración), API-06, API-07 y API-09.

### WEB-10 — Mantener mi conversación independiente

**Como usuario, quiero que mis mensajes, adjuntos y respuestas estén separados de los demás usuarios, para recibir atención en mi propio contexto.**

- El aislamiento incluye historial, archivos, trabajos pendientes, memoria del agente y recuperación de documentos privados.
- **Decisión confirmada 2026-12-06:** el chat requiere cuenta propia con correo y contraseña, registro y recuperación de acceso por correo. El historial pertenece a la cuenta y se recupera entre visitas y dispositivos dentro de la retención que se acuerde.
- No compartir una conversación global ni confiar el control de acceso a filtros del navegador. La API verifica propiedad en cada operación.
- Cerrar sesión, expirar la sesión o cambiar de cuenta retira los datos privados anteriores de la pantalla. Se solicita iniciar sesión para consultar o enviar mensajes; una respuesta tardía no se inserta en otra identidad o conversación activa.
- Comprobar dos usuarios simultáneos e intentos de acceso cruzado a mensajes, resultados y archivos.
- Incluir vistas de registro, entrada, solicitud de recuperación y nueva contraseña. Mantener campos y acciones accesibles con teclado móvil visible; un fallo de acceso no expone conversaciones.
- **Propuesta de interacción:** permitir mostrar/ocultar la contraseña y usar gestores de contraseñas; presentar mensajes de recuperación sin revelar si un correo pertenece a una cuenta.
- **Actualización 2026-12-06 (implementada):** el chat en `asistente.html` permanece estrictamente oculto (`[hidden]`) y desmontado (`#chat-root` vacío) hasta validar la sesión; el navegador solicita `client_salt` (`/api/auth/salt`) y deriva `PBKDF2-HMAC-SHA256` (`150 000` iteraciones) antes de enviar credenciales, eliminando cualquier envío en texto plano; en `categorias.html` cada subtema aplica la paleta íntegra de su render (`--bg`, `--surface`, `--cta-*`, `--veil-rgb`, fondo vívido), marcos perimetrales completos y transición Anime.js al cambiar de categoría o subtemática; y la ficha de figura muestra estado `Disponible` / `Agotado` y formulario de compra cuya actualización de existencias espera `ticket_enviado: true` desde n8n.
- **Relacionadas:** WEB-09 y API-10.

## Verificación

Refinamiento 2026-12-07 (WEB-03, WEB-04, WEB-06, WEB-09 y WEB-10): comprobar por interacción real imágenes, navegación, temas, mapa, pedidos y asistente; corregir únicamente los fallos reproducidos. Conservar diseño y flujos existentes, mensajes pendientes/fallidos claros e identidad estable al reintentar un pedido. Cuenta y pedidos sintéticos autorizados. No declarar validados Android, recepción efectiva de correo ni funciones bloqueadas por proveedores. Estado: en revisión; resultados en la auditoría de `UI/` y registro de IA.

Revisar navegación, ambas vistas superpuestas, Escape, retorno de foco, scroll, tamaño móvil, movimiento reducido y fallback de la biblioteca. Registrar lo comprobado y sus límites en [README.md](README.md). La app móvil (`../app/`) y los flujos reales de n8n quedan pendientes.
