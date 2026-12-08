# Concepto vigente de la app

Actualización: 2026-12-06. Una única lámina de referencia para inicio, detalle y asistente. La app Flet sigue sin implementar.

![Inicio, detalle y chat con transición neutral](inicio-detalle-chat.jfif)

La app comparte con la [web](../../web/conceptos/README.md) la dirección **Índigo Aizome y Plata Lunar** (`#0D1322`, `#172036`, `#F4F6FA`, `#8EB2E6` y líneas platino `#DCE3F0`), actualizada en la lámina vigente. Adapta la distribución a móvil: navegación inferior, categorías cerca de la búsqueda, acciones accesibles y lectura separada de la imagen.

Los chips Figuras, Personajes y Series son rótulos esquemáticos de la lámina; no definen nuevos filtros. La implementación mantiene las siete categorías acordadas en WEB-08 y concreta sus accesos en la etapa móvil.

El inicio neutral incorpora controles de rotación automática y pausa. La ficha permite consultar al asistente; los adjuntos Audio, Imagen y Video representan la futura API compartida. El tablero muestra una sesión iniciada: el acceso mediante correo y contraseña es un estado separado, con [referencia visual de acceso](../../web/conceptos/chat-acceso.jfif). Los mensajes son ejemplos sintéticos; no hay servicios conectados.

La franja inferior representa **Umbral índigo / Umbral lunar**: salida del inicio, arco plateado con halo suave y llegada al chat, con recorrido inverso al volver. La duración propuesta es 550 ms. El fondo queda estable en la conversación. Al entrar en temas concretos, el **marco ambiental animado** se adapta a las esquinas periféricas respetando áreas seguras y sin interacción, deteniéndose con movimiento reducido. Las [reglas de movimiento](../../web/conceptos/movimiento.md) conservan la entrada por capas, el scroll reversible, la expansión de tarjeta y el panel contextual de las exploraciones anteriores.

## Alcance y comprobación

- Las versiones anteriores y sus clips se retiran; no se conserva un archivo de alternativas en el repositorio.
- [prompts.json](prompts.json) registra la referencia vigente de [inicio-detalle-chat.jfif](inicio-detalle-chat.jfif) y el historial del concepto. La generación es conceptual y no determinista.
- Figuras y texto rasterizado son ilustrativos. La app real usará las imágenes aportadas y datos confirmados de la API, sin precios o existencias inventados.
- Se revisan composición, controles y coherencia visual. Teclado, foco, lector de pantalla, movimiento reducido, áreas seguras y rendimiento físico en Android siguen pendientes.
- No se añadieron dependencias Flet, código móvil, autenticación, webhook ni llamadas a modelos.
