# Conceptos vigentes — Categorías y transiciones

Fecha: 2026-12-05. Estado: propuestas para revisar, sin implementación de páginas.

El [plan de categorías y transiciones](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7) mantiene las decisiones y preguntas abiertas. La [galería del plan](https://chatgpt.com/space/page_54ba8ffab6d48191901241599224f05c) presenta los renders junto a su explicación.

## Material actualizado

La fuente local `Imagenes/Pagina/` contiene doce fotos de figuras, nueve fondos y dos logotipos. Las figuras coinciden con los recursos existentes de la web. [fuentes.json](fuentes.json) registra rutas relativas, dimensiones, tamaño y SHA-256 de los 23 originales sin modificarlos. Esa carpeta fuente está excluida de Git; la organización y optimización de assets forma parte de la implementación pendiente.

## Renders

Cada PNG representa una página y tres estados de transición: salida, cruce y llegada. La franja inferior es una explicación conceptual, no contenido de la web final. Se entregan diez láminas: ocho de los nueve fondos nuevos y otras dos para las categorías sin fondo independiente. La lámina eléctrica de Pokémon queda pendiente: el generador rechazó dos salidas mediante un filtro automático sin causa específica. El prompt y la referencia se conservan.

| Render | Referencia de fondo | Marco ambiental animado (periférico, no interactivo) | Transición propuesta |
| --- | --- | --- | --- |
| [Demon Slayer: Bosque de glicinas](01-glicinas.png) | `Fondo_DemonSlayer_1.jfif` | Enredaderas de glicinas arriba y ramas laterales con hojas y pétalos lavanda movidos por el viento. | Pétalos y hojas; azul nocturno y lavanda. |
| [Demon Slayer: El espíritu de fuego](02-fuego.png) | `Fondo_DemonSlayer_2.jfif` | Columnas/pilares de fuego carmesí y ámbar subiendo por ambos costados y brasas ascendentes. | Brasas y una curva de llama; carmesí y ámbar. |
| [Digimon Adventure: Un mundo por descubrir](03-valle-digital.png) | `Fondo_Digimon_1.jfif` | Enredaderas frondosas arriba, ramas laterales con hojas verdes al viento y reflejos de río abajo. | Hojas y onda de agua; valle verde y río. |
| [Digimon Adventure: Conexión digital](04-lago-digital.png) | `Fondo_Digimon_2.jfif` | Columnas de circuitos cian en costados con pulsos de datos y retícula inferior. | Fragmentos digitales y onda; lago cian. |
| [Naruto: El camino ninja](05-aldea.png) | `Fondo_Naruto.jfif` | Ramas con hojas oliva en ambos costados, brotes arriba y volutas terracota suaves abajo. | Hojas oliva y viento; aldea terracota. |
| [One Piece: Rumbo a la aventura](06-proa.png) | `Fondo_OnePiece_1.jfif` | Cabos náuticos dorados trenzados arriba/costados y crestas espumosas de ola lateral. | Viento y ola; cubierta y proa doradas. |
| [One Piece: Toma el rumbo](07-timon.png) | `Fondo_OnePiece_2.jfif` | Destellos de atardecer, cabos náuticos dorados y columnas de ola ámbar en costados. | Viento y ola; timón al atardecer. |
| [One Piece: Libera la tormenta](08-tormenta.png) | `Fondo_OnePiece_3.jfif` | Columnas de nubes violeta en espiral en ambos costados y micro-destellos en márgenes. | Cintas de nube; tornado violeta. |
| Pokémon: Energía en cada aventura (render pendiente) | `Fondo_Pikachu.jfif` | Arcos eléctricos dorados subiendo por ambos costados (sin parpadeo) y pradera verde abajo. | Rayo único sin parpadeo; pradera y amarillo eléctrico. |
| [Toy Story: Una colección de otro planeta](10-espacio.png) | Fotografía existente; sin fondo nuevo | Órbitas planetarias neón lima/cian en los costados y constelación de estrellas. | Órbita y estrellas; azul espacial y lima. |
| [Disney: Historias para coleccionar](11-castillo.png) | Fotografía existente; sin fondo nuevo | Diamantes facetados y estrellas doradas/rosas tintineantes en todo el marco y ramas rosadas. | Cinta y estrellas; rosa y lavanda. |

## Video demostrativo

[demo-marcos-transiciones.mp4](demo-marcos-transiciones.mp4) (`1280×720`, `30 fps`, `36,4 s`, `1092` fotogramas) muestra en secuencia el inicio neutral (Índigo Aizome y Plata Lunar), los once temas con sus marcos perimetrales vistosos (enredaderas/ramas, pilares de fuego en costados, circuitos, nubes, diamantes y estrellas) y el concepto móvil actualizado (`inicio-detalle-chat.jfif`), cerrando mediante **Umbral lunar / índigo**. Para Pokémon, cuya lámina estática `09-rayo.png` continúa pendiente, incluye una vista compuesta a partir de `Fondo_Pikachu.jfif` y `Figuras_Pokemon.png`. Este video es una demostración conceptual renderizada localmente; no mide fluidez real en navegador ni en Android.

## Cómo interpretar las propuestas

- Se conservan una página por anime/categoría, subtemáticas recorridas con scroll y accesos directos, y transiciones breves y expresivas.
- El scroll responde a la posición en ambos sentidos. El rango de 450–650 ms de las láminas es orientativo para cambiar de categoría; no impone una duración al scroll.
- Los fondos se derivan de las imágenes aportadas. La generación puede reinterpretar figuras, logos, textos y adornos; los PNG no sustituyen fotografías comerciales ni definen detalles exactos del producto.
- Los rótulos y estados activos dibujados son ilustrativos. En la web, la navegación destacará la categoría y subtemática actuales; el inicio solo se destacará en la portada.
- La adaptación móvil requiere definir el punto de interés de cada fondo. Estos renders de escritorio no verifican recortes móviles, accesibilidad, Android ni rendimiento.
- La referencia de rendimiento elegida es Android de gama media. Al medir se registrarán el modelo físico, Android, navegador y condiciones; la emulación de pantalla no sustituye esta validación. Los límites de peso y efectos del plan siguen siendo objetivos por comprobar.
- La futura implementación conservará texto HTML, navegación por teclado, movimiento reducido y una alternativa funcional si una imagen o animación falla.

## Autoría y trazabilidad

Se utilizó la herramienta integrada `image_gen` con las imágenes del desarrollador como referencias. [prompts.json](prompts.json) conserva instrucciones y entradas. La generación es conceptual y no determinista; repetir un prompt no garantiza los mismos píxeles. No se añadieron dependencias de ejecución.

La revisión visual comprueba composición, correspondencia temática, marcos ambientales periféricos y estados de movimiento en renders y en [demo-marcos-transiciones.mp4](demo-marcos-transiciones.mp4). El prototipo posterior comprobará fluidez, cancelación de cambios rápidos, historial, foco, movimiento reducido y scroll en ambos sentidos. Los objetivos de peso y rendimiento están en el plan y todavía requieren mediciones.
