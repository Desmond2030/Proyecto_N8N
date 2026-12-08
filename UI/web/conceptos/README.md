# Conceptos vigentes de la web

Actualización: 2026-12-06. Una referencia por concepto, sin carpetas de versiones alternativas. Son propuestas visuales del [plan](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7), no pantallas implementadas.

| Concepto | Referencia única | Estado visual |
| --- | --- | --- |
| Inicio neutral y transición hacia el chat | [Inicio](inicio-neutral.png) | Actualizado a **Índigo Aizome y Plata Lunar** (Umbral lunar) |
| Chat y acceso por correo/contraseña | [Chat y acceso](chat-acceso.jfif) | Actualizado por el desarrollador a **Índigo Aizome y Plata Lunar** |
| Catálogo general | [Catálogo](catalogo.jfif) | Actualizado por el desarrollador a **Índigo Aizome y Plata Lunar** |
| Ficha de figura | [Detalle](detalle.jfif) | Actualizado por el desarrollador a **Índigo Aizome y Plata Lunar** |
| Diez ambientes y sus transiciones | [Temas por categoría](temas/README.md) | Vigente + marcos ambientales animados y [video demostrativo](temas/demo-marcos-transiciones.mp4) |
| Adaptación Android | [Concepto de app](../../app/conceptos/README.md) | Actualizado por el desarrollador a **Índigo Aizome y Plata Lunar** (Umbral índigo) |

## Identidad neutral

El inicio adopta el estilo **Índigo Aizome y Plata Lunar** compartido con el chat y la app: fondo índigo aizome `#0D1322`, superficies pizarra nocturna `#172036`, texto perla `#F4F6FA`, acciones plata lunar `#8EB2E6` con texto oscuro y líneas finas platino `#DCE3F0`. La composición conserva la cabecera unificada **F&E Anime Figures**, espacios de lectura tranquilos, figuras protagonistas y adornos periféricos discretos. La neutralidad significa que no pertenece a un anime concreto ni impone verde jade sobre los demás universos; combina de forma neutra con todos los temas.

La base de navegación permanece reconocible mientras la imagen aleatoria de portada y su ambiente cambian de forma coordinada. La imagen de inicio muestra el estado neutral del diseño; no reemplaza los fondos por categoría ni limita el catálogo a las categorías visibles en la franja superior. Toy Story y Disney siguen incluidos. Anterior, Pausar y Siguiente representan los controles acordados.

## Transición propia: Umbral lunar / índigo

Propuesta: un arco plateado con halo lunar suave atraviesa la escena y se retira al llegar. Las tres viñetas del inicio muestran salida, cruce y llegada al chat (representada también como `Umbral índigo` en la lámina móvil). El mismo gesto se aplica al volver y a la app; no es una pantalla de carga ni una animación permanente.

- Referencia inicial: 550 ms, ajustable al medir en Android de gama media.
- Inicio → chat: retirar suavemente el hero, pasar el arco plateado y revelar por capas la superficie de conversación. El chat queda estable al escribir o reproducir medios.
- Chat → inicio: recorrido inverso, recuperando imagen, pausa, scroll y foco anteriores. Cambiar de aspecto nunca cambia de cuenta ni borra conversaciones.
- Entrada a categoría: el arco neutral cede al motivo propio del destino —brasas, hojas, rayo u ondas— dentro de una sola transición. Evitar encadenar dos efectos completos.
- Scroll: progreso ligado a la posición en ambos sentidos, independiente del tiempo de transición entre páginas.
- Movimiento reducido: contenido estable, sin arco ni desplazamientos ornamentales; acciones y navegación disponibles.

La propuesta de implementación usa transformaciones y opacidad, como máximo dos fondos durante el cruce y sin partículas sobre el texto ni animaciones intrusivas; el movimiento ambiental queda acotado a los marcos periféricos. La última navegación solicitada cancela efectos anteriores. El texto y el foco no deben quedar tapados. El halo rasterizado del render se interpretará con un recurso ligero, no con desenfoque animado de pantalla completa.

## Marcos ambientales animados

Cada tema —y la base neutral— incorpora en pantalla un **marco ambiental animado** continuo y puramente estético en las esquinas o bordes exteriores (por ejemplo, ramas con hojas o glicinas movidas por el viento en esquinas superiores, llamas en las esquinas inferiores, nodos digitales, olas o polvo estelar según el tema). Es no interactivo (`pointer-events: none`, `aria-hidden="true"`), no bloquea clics, foco ni la zona de lectura central, y se detiene cuando está activo el movimiento reducido. El detalle por tema y su muestra animada se encuentran en [temas](temas/README.md) y en el video [demo-marcos-transiciones.mp4](temas/demo-marcos-transiciones.mp4).

## Movimiento y limpieza

Las reglas aprobadas de entrada, expansión, regreso y panel se conservan en [movimiento.md](movimiento.md). Los antiguos clips y variantes visuales fueron retirados a petición del desarrollador; sus tiempos útiles quedan documentados. Las viñetas de los PNG son imágenes explicativas, mientras que [demo-marcos-transiciones.mp4](temas/demo-marcos-transiciones.mp4) ilustra de forma conjunta los marcos ambientales y las transiciones entre temas sin constituir una medición de fluidez en navegador o Android.

Todos los conceptos neutrales ([inicio-neutral.png](inicio-neutral.png), [chat-acceso.jfif](chat-acceso.jfif), [catalogo.jfif](catalogo.jfif) y [detalle.jfif](detalle.jfif)) ya reflejan la paleta **Índigo Aizome y Plata Lunar**. Sus precios, figuras y disponibilidad siguen siendo ejemplos ilustrativos; no fijan datos comerciales ni autorizan compras. Al implementar se usarán las fotografías y el logo originales aportados por el desarrollador, con texto real y datos de la API.

## Autoría y límites

[prompts.json](prompts.json) conserva las instrucciones y el historial de los conceptos generales; cada tema tiene sus prompts y su manifiesto de fuentes. Las imágenes se produjeron con `image-generator` / `image_gen` y edición local del desarrollador; repetir un prompt no garantiza píxeles idénticos. Los renders y el video quedan fuera de `assets/` y no se descargan al abrir el sitio. En la miniatura `Llegada` de [inicio-neutral.png](inicio-neutral.png) el microtexto se lee ligeramente como «Asistente P&E» por escala rasterizada; en la implementación se utilizará texto HTML real.

La lámina del chat conserva el diseño de acceso elegido. Su transición se representa en el inicio y en el tablero móvil, sin duplicar el mismo render. El pequeño chat de la viñeta es esquemático: los adjuntos definitivos son Audio, Imagen y Video, como en el render principal.

La revisión comprueba composición y coherencia visual. No prueba Flet, teclado Android, accesibilidad completa, persistencia, autenticación, webhook, RAG ni correo. La implementación y el rendimiento siguen pendientes de la revisión del plan.
