# Inicio web — F&E Anime Figures

Sitio web multipágina (`index.html`, `categorias.html`, `asistente.html`), adaptable, implementado con la dirección **Índigo Aizome y Plata Lunar** (`#0D1322`, `#172036`, `#F4F6FA`, `#8EB2E6`, `#DCE3F0`), marcos ambientales animados no interactivos por tema y transiciones con Anime.js 4.2.2 local. Se conecta con la API compartida en `UI/api/` para cuentas de usuario, historial aislado, adjuntos de imagen/audio/video y reenvío al webhook de n8n. La app Flet vive separadamente en `UI/app/`.

## Ejecutar

Para usar el sitio completo junto con el chat multimodal y el API, desde la raíz del repositorio (Python 3.11+):

```powershell
python UI/api/run.py
```

Abrir [http://127.0.0.1:8000](http://127.0.0.1:8000). Tanto este arranque local como el contenedor Docker sirven la web y la API en el mismo origen con lista blanca de archivos públicos y cabeceras defensivas.

Para ejecutar el sitio completo en contenedor desde `N8N-Compose/docker-compose.yml` con recarga configurable (`WEB_RELOAD`), montaje `../UI:/app/UI` y futura publicación por Cloudflare, consulta la [guía Docker](../DOCKER.md).

## Recorrido disponible

1. **Inicio (`index.html`):** portada aleatoria con intercambio animado, controles **Anterior**, **Pausar/Reanudar** y **Siguiente**, tarjetas de 7 categorías vinculadas siempre en modo aleatorio (sin fijar `&sub=` en URL), ensamblaje/desensamblaje 3D bidireccional durante el scroll (`createTimeline` + `onScroll`), selección ampliable de 6/12 figuras con insignia dinámica de inventario (**Disponible**, **Agotado** cuando `stock === 0` o **Existencias por confirmar**), subventana modal con resorte físico (`spring`) y compra condicionada a ticket por correo vía n8n.
2. **Categorías (`categorias.html`):** selector de los 7 universos y pestañas individuales por subtema únicamente (sin botón extra de «Aleatorio»); por defecto opera en **modo aleatorio** al entrar o cambiar de categoría, permitiendo fijar un subtema al pulsarlo y volver automáticamente al modo aleatorio al deseleccionarlo (pulsándolo nuevamente); reproduce fielmente la paleta de cada render (`--bg`, `--bg-deep`, `--surface`, `--cta-*`, `--veil-rgb`, fondo escénico vívido), **marcos ambientales anclados en HD** (SVGs laterales/superior sin deformación con `<linearGradient>` y `<filter>` de brillo + lienzo `<canvas class="ambient-canvas">` de partículas periféricas), ensamblaje/desensamblaje reversible al hacer scroll y transición multicapa con brillo (`createTimeline` + `svg.createDrawable` + ráfaga con `stagger`).
3. **Asistente (`asistente.html`):** formulario de acceso con obtención previa de `client_salt` (`/api/auth/salt`) y hash `PBKDF2-HMAC-SHA256` (`150 000` iteraciones) en el navegador antes del envío; la sección `#chat-root` permanece vacía y oculta (`[hidden]`) mientras no exista sesión verificada. Tras autenticarse, despliega una interfaz minimalista de chat de IA con barra lateral de historial ocultable (`Ocultar historial` / `Mostrar historial`), bienvenida personalizada con sugerencias enfocadas en pedidos, compras, entregas, mercadería y reclamos, hilo central limpio con botón copiar, **un único cuadro de consulta** inferior con acceso rápido de micrófono y menú `+` para elegir entre subir archivo o capturar en el momento mediante cámara/micrófono ([media-capture.js](media-capture.js)), aplicando topes de **1 imagen por mensaje**, **audio máx. 2 min (120 s)** y **video máx. 1 min (60 s)**. Desde la barra lateral se abren en modal (`#assistant-tool-dialog`) tanto **Mis pedidos y entregas** (`GET /api/orders` + `POST /api/orders/{pedido_id}/calendar`) como **Solicitud al operador**. Al cerrar sesión todo se desmonta y se detienen pista/grabaciones activas.
4. En todo el sitio, **Reducir movimiento** (y `prefers-reduced-motion`) detiene las rotaciones automáticas, los desplazamientos y los marcos ambientales animados.

## Archivos y recursos

| Archivo | Responsabilidad |
| --- | --- |
| [index.html](index.html) | Inicio neutral con carrusel aleatorio, categorías con transición, galería, estado de stock y modal de compra/ticket |
| [categorias.html](categorias.html) | Páginas por categoría y subtemática con paletas por render, marcos perimetrales y modal de compra/ticket |
| [asistente.html](asistente.html) | Acceso autenticado, contenedor `#chat-root` vacío hasta iniciar sesión y modales `#media-capture-dialog` / `#assistant-tool-dialog` |
| [styles.css](styles.css) | Paleta Índigo Aizome + variables dinámicas por tema, layout de chat IA y sidebar ocultable, `[hidden]` estricto, tarjetas, insignias de stock y modal |
| [frames.css](frames.css) | Animaciones GPU perimetrales de marcos ambientales y pausa en movimiento reducido |
| [catalog-data.js](catalog-data.js) | Catálogo local con precios reales en `CRC`, sets, tamaños, `Novedades`, cálculo progresivo, verificación en vivo (`POST /api/inventory/check`) y controlador `#piece-dialog` |
| [map-picker.js](map-picker.js) | Selector interactivo de coordenadas en `<canvas>` con teselas OpenStreetMap y respaldo sin red |
| [media-capture.js](media-capture.js) | Captura multimedia en vivo (`getUserMedia` + `MediaRecorder`) para foto, audio (máx. 2 min) y video (máx. 1 min) con respaldo por archivo |
| [frames.js](frames.js) | Constructor DOM seguro (`textContent`), marcos anclados HD + `<canvas>` periférico, transiciones con brillo, ensamblaje `onScroll` y modales Anime.js 4.2.2 |
| [main.js](main.js) | Portada aleatoria con cambio animado, categorías dinámicas (incluyendo `Novedades`), `onScroll` y vista ampliada conectada al catálogo vivo |
| [categorias.js](categorias.js) | Paletas completas por subtema, modo aleatorio por defecto con fijación/deselección por clic, `onScroll`, modales y transiciones Anime.js |
| [asistente.js](asistente.js) | `PBKDF2-HMAC-SHA256` + `client_salt` en navegador, interfaz de chat IA con barra lateral ocultable, 1 imagen máx. por mensaje, menú `+` archivo/captura y modales de solicitudes y calendario |
| [Specs.md](Specs.md) | Historias y alcance de esta etapa |
| `assets/` | 14 recursos originales más los 9 fondos temáticos copiados en `assets/fondos/` |
| `vendor/` | Anime.js 4.2.2 y su licencia MIT |

Por instrucción del desarrollador, `assets/` contiene exactamente los **catorce archivos** de `Imagenes/Pagina`: doce imágenes de figuras y dos archivos en `Logo/`. Se mantienen nombres, bytes y formatos PNG/JFIF/JPG, incluidos los logotipos y textos incorporados en las fotografías. Los PNG generados inicialmente para esta etapa, su favicon y prompts fueron retirados de `assets/`. Los originales aportados no se modificaron.

`Imagenes/` está excluida de Git, pero `UI/web/assets/` no: un clon limpio dispone de los recursos sin depender de esa carpeta local. La portada y el favicon usan las variantes del logo F&E, y las doce imágenes se utilizan en la selección con sus precios individuales/por set verificados en `CRC` desde `Imagenes/Pagina/Precios/` (sin inventar stock ni disponibilidad previa).

## Movimiento

- Entrada de texto por capas: 800 ms, desfase de 100 ms; imagen principal: 1000 ms.
- Scroll reversible: portada, tarjetas y sección editorial se desplazan hasta 24 px y se atenúan únicamente en los bordes. El progreso depende de la posición, sin duración fija: avanzar y retroceder recorren los mismos estados, incluso a mitad de transición. La zona central permanece completamente visible.
- Vista ampliada: imagen que cambia de posición y tamaño en 550 ms; regreso en 500 ms. El texto aparece por separado, sin duplicarse.
- Asistente: apertura de 500 ms y cierre de 450 ms, sin rebote; atenuación del fondo y contexto conservado.
- Movimiento reducido: sin traslación ni ampliaciones animadas; mismos controles y contenido.

El scroll usa una actualización por fotograma solicitado mediante `requestAnimationFrame`, propiedades CSS y eventos pasivos; no secuestra el desplazamiento. No depende de Anime.js, que conserva las entradas iniciales y los diálogos. Se recalcula al redimensionar, cambiar el contenido o las preferencias de movimiento. Las tarjetas con foco quedan estáticas y opacas; **Ver más figuras** lleva el foco a la primera figura nueva y **Ver menos figuras** conserva la posición del control al contraer.

Referencias técnicas consultadas para este ajuste: [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) y [translate](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/translate). Si el navegador no soporta la propiedad, se mantiene el contenido estático.

## Conceptos visuales vigentes

Los [conceptos vigentes](conceptos/README.md) incluyen inicio neutral, chat/acceso, catálogo, detalle y diez ambientes actualizados al estilo **Índigo Aizome y Plata Lunar** (`Umbral lunar / índigo`). Se conserva una sola versión por concepto, con prompts; las alternativas anteriores fueron retiradas. Además, cada tema contempla un marco ambiental animado no interactivo en esquinas/bordes, ilustrado junto a cada transición en [demo-marcos-transiciones.mp4](conceptos/temas/demo-marcos-transiciones.mp4). Las imágenes, el video y sus viñetas de movimiento están separados de los recursos de ejecución.

Se conservan las [reglas de movimiento](conceptos/movimiento.md) de entrada, scroll reversible, expansión, regreso, panel contextual y transiciones divididas entre `index.html`, `categorias.html` y `asistente.html`. Las duraciones orientativas no constituyen mediciones de rendimiento en Android.

Anime.js se sirve localmente para evitar dependencia de CDN durante el uso. El formato UMD y las llamadas de animación siguen la [documentación oficial de instalación](https://animejs.com/documentation/getting-started/installation/) y [animación](https://animejs.com/documentation/animation/). Versión fijada: **4.2.2**, descargada de `https://cdn.jsdelivr.net/npm/animejs@4.2.2/dist/bundles/anime.umd.min.js`, con [licencia MIT](vendor/anime-LICENSE.md) del mismo paquete. No se necesitan Node, npm ni un proceso de compilación para usar la página.

## Verificación de esta entrega

Comprobaciones del 2026-12-05:

- Inicio, anclas, menú móvil y selección de seis/doce figuras.
- Apertura/cierre de vistas ampliadas y asistente, Escape, foco dentro del diálogo y retorno al control de origen.
- Inspección visual móvil y medición de ausencia de scroll horizontal a 320, 390, 768, 1280 y 1440 px.
- Alternativa manual de movimiento reducido: apertura del panel sin transformaciones.
- Biblioteca Anime.js ausente: los diálogos y el cierre siguen funcionando de forma inmediata.
- Contenido sin scripts: selección completa y enlaces disponibles; controles que requieren JavaScript ocultos.
- Consola sin errores en el recorrido revisado; sintaxis de JavaScript y Python, referencias locales y correspondencia SHA-256 de los catorce recursos.

Para repetir la revisión, arrancar la página, recorrer las acciones anteriores y comprobar las preferencias de movimiento del sistema. La comprobación de fallback usó páginas temporales sin los scripts correspondientes; se retiran antes de entregar. No se ha hecho una auditoría completa con lector de pantalla, zoom de texto, dispositivos Android físicos ni mediciones de FPS. La integración de API, Flet y n8n no se probó porque no se implementó.

### Revisión del scroll reversible — 2026-12-05

- En escritorio se recorrió la página con PageDown y PageUp. A `scrollY=544`, la portada recuperó exactamente la misma opacidad `0.3681` y traslación `-18.956px` al regresar; al volver al inicio recuperó opacidad 1. Las tarjetas permanecieron opacas en la zona de lectura.
- Abrir una figura después del scroll y cerrarla con Escape devolvió el foco al control de origen, sin clones residuales ni bloqueo del scroll.
- En móvil de 390 × 844 px se comprobó la selección de seis/doce figuras, el foco en la primera figura nueva y la contracción con el botón visible. Sin desbordamiento horizontal en esta revisión.
- Movimiento reducido: todos los elementos del scroll con opacidad 1 y sin traslación; reactivación comprobada. Consola sin errores ni advertencias durante el recorrido.
- Sintaxis con `node --check UI/web/main.js`, enlaces, JSON de prompts e integridad de los PNG. Los recursos originales de `assets/` se mantienen idénticos a `Imagenes/Pagina`.

### Revisión multipágina, marcos, chat oculto y hash cliente — 2026-12-06

- Comprobación sintáctica con `node --check` sobre `catalog-data.js`, `frames.js`, `main.js`, `categorias.js` y `asistente.js` sin errores; auditoría automatizada con `0` usos de `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` o `new Function`.
- Verificación cruzada en Node y Python de que el respaldo puro JS `pbkdf2Sha256Fallback` en `asistente.js` produce el mismo resumen hexadecimal que `hashlib.pbkdf2_hmac('sha256', ...)`.
- Sonda HTTP en vivo sobre `uvicorn UI.api.main:app`: `/asistente.html` entrega `#chat-root` con `hidden` y sin el antiguo bloque `#chat-view`; 13 rutas públicas devolvieron `200`; 11 rutas sensibles (`/webhooks.json`, `/UI/api/webhooks.json`, `/api/docs`, `/api/openapi.json`, `/redoc`, `/serve.py`, `/Specs.md`, `/README.md`, `/.env`, `prompts.json`, `fuentes.json`) devolvieron `404`.
### Marcos HD, transición única entre páginas y prueba de los 12 webhooks — 2026-12-06

- Se corrigió la doble animación al navegar entre páginas dividiendo la transición en cortina de cierre al salir (`playTransitionExit`) y apertura en destino (`playTransitionReveal`), con destino aleatorio sincronizado (`data-transition="random"`).
- Se completó el despacho y prueba de las **12 claves** de `UI/api/webhooks.json` (incluyendo `chat_historial` y `ticket_correo` encadenado o bajo demanda en `POST /api/orders/{pedido_id}/ticket`).
- Revalidación tras los cambios: `py_compile` y `node --check` sin errores en los 5 JS (`0` patrones inseguros), `python -m unittest discover -s UI/api/tests -v` (`8` pruebas `OK` en `4.488 s` verificando las 12 claves en paralelo) y sonda HTTP en vivo sobre `uvicorn UI.api.main:app` (`PROBE_OK`: 13 rutas públicas `200` con `?v=20261206-transfix`, 11 sensibles `404`).

### Altas dinámicas de productos, precios reales, mapa y modal apilado — 2026-12-06

- Se cargaron los precios reales en colones (`CRC`), precios por set completo (`digimon`, `digiprota`, `minidemon`, `onepiece`, `aliens`, `disney`) y tamaños desde `Imagenes/Pagina/Precios/`, junto con el cálculo de descuento progresivo por cantidad y la categoría neutra `Novedades` para altas dinámicas con categoría desconocida.
- En `#piece-dialog` (`#order-box`), los controles quedaron apilados verticalmente en secuencia: modalidad (*Figura individual* / *Set completo*), unidades con desglose en vivo, datos vinculados de cuenta autenticada (`nombre`, `email`, `telefono`) o campos de invitado, mapa interactivo ([map-picker.js](map-picker.js)) para coordenadas de entrega (`latitud`, `longitud`) y `Detalles de dirección` opcional.
- Revalidación tras los cambios: `node --check` en los 6 scripts JS y `py_compile` en 11 módulos Python sin errores (`0` patrones JS inseguros); `python -m unittest discover -s UI/api/tests -v` con `9` pruebas `OK` en `3.887 s`; y sonda HTTP en vivo sobre `uvicorn UI.api.main:app` en `127.0.0.1:8011` (`SMOKE_OK 12`, `/map-picker.js` en `200`, `?v=20261206-catalog`, precios reales en `/api/catalog`, bloqueo sin secreto en `/api/internal/products` y rutas sensibles en `404`).
