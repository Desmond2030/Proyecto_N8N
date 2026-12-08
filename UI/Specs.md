# UI — Índice de especificaciones

Actualización: 2026-12-06. Estado: web multipágina (`index.html`, `categorias.html`, `asistente.html`) con paletas por render, marcos perimetrales y transiciones Anime.js, chat estrictamente oculto/desmontado hasta iniciar sesión con hash + sal desde el navegador, e API compartida (`UI/api/`) con inventario/pedidos condicionados a ticket por correo y `UI/api/webhooks.json`; app Android Flet pendiente.

## Objetivo compartido

Crear una tienda de figuras anime para web y Android, con agentes para gestión de clientes, inventario, pedidos en calendario y chatbot con RAG mediante flujos de n8n.

## Especificaciones por carpeta

| Documento | Responsabilidad |
| --- | --- |
| [WEB — historias de usuario](web/Specs.md) | Sitio web independiente: inicio, presentación, navegación y animaciones del navegador. |
| [APP — historias de usuario](app/Specs.md) | App Android en Flet: experiencia de clientes y operadores, navegación y presentación móvil. |
| [API — historias de usuario](api/Specs.md) | Única API FastAPI para web y app: contratos, validación, negocio e integración con n8n. |

Cada historia tiene un identificador estable `WEB-XX`, `APP-XX` o `API-XX`. Cada cliente define su presentación y ambos comparten los contratos del servidor. La separación de carpetas no crea dos backends.

## Dirección visual elegida

La dirección elegida para la base neutral se actualiza el 2026-12-06 en los [conceptos web vigentes](web/conceptos/README.md) y su [adaptación móvil](app/conceptos/README.md) al estilo **Índigo Aizome y Plata Lunar**: fondo índigo aizome `#0D1322`, superficies pizarra nocturna `#172036`, texto perla `#F4F6FA`, acciones plata lunar `#8EB2E6` con texto oscuro y líneas finas platino `#DCE3F0`. Se mantienen figuras protagonistas, tipografía de peso moderado, separación generosa y líneas finas. La web incorpora la identidad F&E Anime Figures de los recursos aportados en `Imagenes/Pagina`; precios, disponibilidad y demás datos comerciales siguen pendientes.

Refinamiento visual del 2026-12-06: el inicio neutral tiene estilo y transición propios, compartidos con el chat y la app, mientras los [diez ambientes temáticos](web/conceptos/temas/README.md) conservan sus paletas originales sin cambios. La propuesta **Umbral lunar / índigo** usa un arco plateado con halo lunar suave durante unos 550 ms; al llegar al chat, el fondo queda estable. El regreso conserva contexto, foco, scroll y pausa. La cabecera y los controles mantienen identidad mientras la imagen destacada y su fondo rotan por categoría. Todos los conceptos neutrales ([inicio-neutral.png](web/conceptos/inicio-neutral.png), [chat-acceso.jfif](web/conceptos/chat-acceso.jfif), [catalogo.jfif](web/conceptos/catalogo.jfif), [detalle.jfif](web/conceptos/detalle.jfif) y [la lámina móvil](app/conceptos/inicio-detalle-chat.jfif)) ya reflejan esta paleta. Cada tema incorpora además un **marco ambiental animado** continuo en esquinas o bordes exteriores (ramas y enredaderas al viento, pilares de fuego en costados, circuitos digitales, cabos y olas, columnas de tormenta, chispas eléctricas, órbitas espaciales o diamantes y estrellas tintineantes según el tema), estrictamente no interactivo (`pointer-events: none`), sin cubrir la lectura ni controles y pausado con movimiento reducido; el [video demostrativo](web/conceptos/temas/demo-marcos-transiciones.mp4) ilustra estos marcos junto con sus transiciones y la vista móvil. La web multipágina implementada en `UI/web/` aplica ya esta dirección visual y sus marcos; los tonos y tiempos exactos en Android físico quedan pendientes de validar en la etapa móvil.

Conservar una sola versión por concepto en cada cliente. Las alternativas históricas se retiran del repositorio; los [movimientos acordados](web/conceptos/movimiento.md), prompts y referencias útiles permanecen documentados. El plan mantiene una página por categoría y sus motivos propios; no sustituye todas las temáticas por el estilo neutral.

Se conservan las animaciones de los clips: entrada por capas, aparición escalonada al hacer scroll, expansión hacia una vista previa y regreso, y panel inferior con atenuación del fondo. Usar desplazamientos cortos y sin rebotes; no superponer textos ni siluetas. Referencias de tiempo: 550/500 ms para abrir/cerrar una vista previa y 500/450 ms para un panel. El movimiento reducido conserva contenido y acciones sin esos desplazamientos. Los tiempos son objetivos visuales, no garantías de rendimiento.

## Etapa actual

Refinamiento del 2026-12-05: el scroll web debe funcionar en ambos sentidos y revertir su progreso al cambiar de dirección, manteniendo la zona de lectura plenamente visible y la alternativa de movimiento reducido. Se conservan las transiciones de ampliación y asistente. Los [temas vigentes](web/conceptos/temas/README.md) incluyen carmesí para fuego; las alternativas anteriores fueron sustituidas.

La entrega ejecutable actual incluye la web multipágina en `UI/web/` (`index.html`, `categorias.html`, `asistente.html` con recursos y fondos locales en `assets/`, paletas completas por categoría y Anime.js 4.2.2) y el servidor FastAPI en `UI/api/` (`run.py`, `main.py`, `webhooks.json`) para cuentas con derivación `PBKDF2-HMAC-SHA256` + sal desde el navegador, catálogo e inventario (`Agotado` con `stock = 0` y actualización únicamente cuando n8n confirma `ticket_enviado: true`), validación de imagen/audio/video, solicitudes al operador y 12 puntos de integración en `UI/api/webhooks.json`. Flet permanece en `UI/app/` sin implementar; la conexión viva depende de que el desarrollador ingrese las URLs de sus flujos en `UI/api/webhooks.json`.

Ampliación solicitada el 2026-12-06, aún en planificación: inicio con imágenes aleatorias y fondo correspondiente; una página temática por categoría con sus transiciones; y una página propia para un chatbot de gestión y ayuda con entradas de texto, audio, imagen y video mediante webhook de n8n. Cada usuario tendrá contexto independiente. WEB-07 a WEB-10 y API-09/API-10 registran requisitos y preguntas pendientes; el [plan vigente](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7) desarrolla la propuesta. El transporte y aislamiento del chat amplían el trabajo previsto en FastAPI; no autorizan otros módulos de negocio ni cambian la app móvil.

Se mantienen como decisiones página por anime con subtemáticas, scroll con accesos directos y movimiento en ambos sentidos, transiciones breves y expresivas, y Android de gama media como referencia de rendimiento. El inicio rotará automáticamente imágenes aleatorias con fondo sincronizado, pausa/reanudación y controles de avance/retroceso, respetando movimiento reducido. El chat requiere cuenta propia con correo y contraseña, registro y recuperación por correo, con historial asociado al usuario y recuperable entre dispositivos según la retención acordada. Su primera versión responde consultas y registra solicitudes para revisión de un operador, al que n8n avisará por correo; no ejecuta cambios en pedidos, inventario o clientes. Los contratos y la configuración de las integraciones siguen por afinar.

## Reglas compartidas

- Python es la base del proyecto, la app Flet y el único lenguaje del backend propio. `UI/web/` separa la presentación del navegador de `UI/app/`; no contiene lógica de negocio.
- Web y app consumirán la misma API; la API integra los webhooks de n8n. Las credenciales de servicios externos permanecen en el servidor.
- HTML/CSS/JavaScript se permiten para presentación web. La app Flet usa sus controles y animaciones; sus componentes web adicionales requieren validación Android independiente.
- Anime.js se usa directamente en la web. APP-11 conserva la integración prevista mediante `flet-webview` para componentes concretos de la app, todavía sin implementar. Una prueba en navegador no verifica Flet ni Android.
- Versionar solo código, documentación, recursos utilizados y configuración reproducible sin secretos. Excluir entornos, cachés, volúmenes, registros temporales y compilaciones.
- El desarrollador indica la parte que se trabaja en cada momento. Una historia documentada no autoriza su implementación ni el despliegue del sistema completo.
- Los criterios actuales son preliminares y no representan pruebas aprobadas. Versiones, contratos, pantallas, datos y proveedores se concretarán conforme evolucione `UI/`.

## Relación entre áreas

| Experiencia | WEB actual o planificada | APP prevista | API prevista |
| --- | --- | --- | --- |
| Catálogo y disponibilidad | WEB-01, WEB-04: selección visual sin disponibilidad | APP-01 | API-01 |
| Clientes | Pendiente | APP-02 | API-02 |
| Inventario | Pendiente | APP-03 | API-03 |
| Pedidos | Pendiente | APP-04 | API-04 |
| Calendario de pedidos | Pendiente | APP-05 | API-05 |
| Chatbot RAG y multimodal | WEB-05: acceso provisional actual; WEB-09/WEB-10: página y aislamiento planificados | APP-06 | API-06, API-09, API-10 |
| Navegación e intercambio de datos | WEB-02 actual; WEB-07/WEB-08 y conexión WEB-09 planificadas | APP-07 | API-07 |
| Experiencia visual y adaptación | WEB-03, WEB-06 | APP-08, APP-09 | Contratos de API-07 |
| Componentes visuales con Anime.js | WEB-03 | APP-11 | Sin contratos de negocio adicionales |
| Reproducción del entorno de cada área | WEB-06 | APP-10 | API-08 |

## Refinamiento progresivo

Al activar una etapa, completar esta ficha en la historia correspondiente o en una sección de etapa del Specs de su área. Mantener los identificadores existentes; si una historia se divide, enlazar las nuevas historias y explicar cuál sustituye a cuál.

```text
Etapa / fecha / solicitud del desarrollador:
Historia e historias relacionadas:
Estado: preliminar | refinada | en implementación | verificada | bloqueada
Como [rol], quiero [capacidad], para [beneficio].
Alcance incluido y fuera de alcance:
Criterios: dado [contexto], cuando [acción], entonces [resultado observable].
Casos vacíos, inválidos y de error:
Decisiones confirmadas y asuntos pendientes:
Pantallas o contratos afectados, según el área:
Datos y permisos necesarios:
Dependencias y versiones:
Pasos de reproducción:
Verificaciones ejecutadas, resultados y pendientes:
Referencia al registro de uso de IA:
```

Si una modificación afecta varias áreas, actualizar las historias relacionadas en sus documentos. Marcar una historia como verificada solo con evidencia de sus criterios; distinguir revisión visual, pruebas de API y pruebas con servicios reales. No presentar Android ni una integración externa como comprobados si solo se verificó la web o un simulador.

## Contexto documental

Las instrucciones generales permanecen en [AGENTS.md](../AGENTS.md) y la trazabilidad de asistencia en [Uso de IA.md](../Uso%20de%20IA.md).

La organización en historias, escenarios y decisiones pendientes adapta la [plantilla de GitHub Spec Kit](https://github.com/github/spec-kit/blob/main/templates/spec-template.md), consultada durante la preparación inicial el 2026-12-04. No requiere instalar ese proyecto.

