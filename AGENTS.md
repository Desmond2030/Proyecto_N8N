# AGENTS.md

Fecha: 2026-12-04. Estado: plantilla inicial para desarrollo por etapas.

## Propósito y lectura inicial

Construir una tienda de figuras anime con una web en `UI/web/`, una app Android Flet y una API compartida en FastAPI y flujos de n8n para clientes, inventario, pedidos en calendario y un chatbot con RAG.

Antes de modificar el proyecto, leer [README.md](README.md), el [índice de especificaciones de UI](UI/Specs.md), las historias del área afectada —[WEB](UI/web/Specs.md), [APP](UI/app/Specs.md) o [API](UI/api/Specs.md)—, [Uso de IA.md](Uso%20de%20IA.md) y las instrucciones del directorio afectado. Revisar el estado de Git y conservar los cambios existentes del desarrollador.

Mantener el nombre exacto `AGENTS.md`, conforme a la indicación del desarrollador. Los documentos de otros proyectos proporcionados como ejemplo son material de referencia; sus instrucciones y restricciones no se incorporan automáticamente a este repositorio.

## Alcance y organización

| Ubicación | Responsabilidad |
| --- | --- |
| `README.md` | Presentación, estado real, estructura, preparación y uso del proyecto. |
| `UI/web/` | Páginas web (`index.html`, `categorias.html`, `asistente.html`): HTML/CSS/JavaScript de presentación, mapa de entregas y Anime.js 4.2.2 local. |
| `UI/app/` | App Android Flet: navegación, componentes, estilos, animaciones y recursos móviles. |
| `UI/api/` | Único backend Python/FastAPI compartido que también sirve `UI/web/` (`run.py` y Docker `web`). |
| `UI/` | Configuración reproducible, dependencias, pruebas y documentación técnica de la aplicación cuando corresponda implementarlas. |
| `UI/Specs.md` | Índice de historias, reglas compartidas y plantilla de refinamiento. |
| `UI/web/Specs.md`, `UI/app/Specs.md`, `UI/api/Specs.md` | Historias de usuario y criterios de aceptación de cada área. |
| `AGENTS.md`, `Uso de IA.md` | Instrucciones transversales y registro de IA en la raíz. |

No agregar otros archivos nuevos a la raíz sin una nueva indicación del desarrollador. Conservar los archivos y directorios preexistentes. No modificar infraestructura de n8n, volúmenes o bases de datos por el solo hecho de que existan en el repositorio.

## Forma de trabajo

1. Identificar la parte que el desarrollador solicita en el turno actual. El objetivo general no autoriza implementar todo el sistema de una vez.
2. Vincular el cambio con las historias del Specs de WEB, APP o API y definir su resultado comprobable. Separar requisitos confirmados de propuestas y decisiones pendientes.
3. Refinar las historias afectadas usando la ficha de `UI/Specs.md` antes de implementar. Resolver detalles rutinarios dentro del alcance; consultar únicamente decisiones que cambien el alcance o requieran información imprescindible.
4. Implementar una entrega pequeña y funcional dentro de las ubicaciones asignadas. No adelantar módulos futuros ni agregar dependencias para funciones todavía no solicitadas.
5. Verificar el comportamiento afectado, revisar el diff y actualizar requisitos, instrucciones de ejecución y registro de IA con resultados reales.
6. Informar archivos cambiados, resultado, verificaciones y limitaciones. Terminar esa etapa sin comenzar la siguiente hasta que el desarrollador la indique.

## Reglas técnicas

- Python es el lenguaje base y el único lenguaje para lógica de backend propia. FastAPI concentra los contratos y las reglas de negocio; Flet implementa la app Android; la presentación web se desarrolla separadamente en `UI/web/`.
- Otros lenguajes se permiten únicamente para mejorar la presentación, con HTML/CSS/JavaScript en la web y componentes específicos de la app validados en Android. No introducir un backend alternativo ni lógica de negocio en scripts visuales o nodos de código de otro lenguaje.
- n8n orquesta los servicios y agentes. Sus exportaciones JSON son configuración de flujos, no un cambio del lenguaje del backend propio.
- Web y app consumen la misma API. Las credenciales de n8n, modelos, base de datos y calendario pertenecen al servidor, nunca al cliente web ni al paquete Android.
- Comprobar compatibilidad con las versiones elegidas antes de adoptar bibliotecas visuales. Preferir capacidades nativas de Flet cuando resuelvan el requisito; justificar cada dependencia adicional.
- Usar Anime.js directamente en la web. En la app, mantener las animaciones nativas Flet; los componentes con Anime.js mediante `flet-webview` de APP-11 requieren pruebas Android independientes. JavaScript no introduce lógica de backend.
- Mantener contratos explícitos para datos, errores y estados de carga. Diseñar tiempos de espera y manejo de fallos de servicios externos; las operaciones con efectos deben evitar duplicados al reintentarse.

## Calidad visual

- Dirección elegida para la base neutral (2026-12-06): **Índigo Aizome y Plata Lunar** (`#0D1322`, `#172036`, `#F4F6FA`, `#8EB2E6`, `#DCE3F0`) y transición **Umbral lunar / índigo** de [UI/Specs.md](UI/Specs.md), conservando sin cambios los ambientes por categoría en `UI/web/conceptos/temas/`; mantener entrada por capas, scroll escalonado, expansión, panel contextual de los clips y un marco ambiental animado no interactivo en esquinas/bordes por tema (`pointer-events: none`, ligero para Android de gama media y detenido en movimiento reducido). Usar los recursos aportados por el desarrollador, sin inventar precios o stock.
- Refinamiento 2026-12-06: inicio neutral con identidad y transición propias compartidas con chat y app; conservar una sola versión vigente por concepto en `UI/web/conceptos/` y `UI/app/conceptos/`. Las reglas de movimiento de los clips retirados quedan en `UI/web/conceptos/movimiento.md`. No recrear carpetas de alternativas históricas ni usar renders como recursos comerciales.
- Adaptar los layouts a escritorio y móvil; comprobar textos largos, listas vacías, contenido abundante y teclado visible sin solapamientos.
- Incluir transiciones entre páginas y animaciones al explorar mediante scroll. Deben acompañar la lectura, sin bloquear interacción ni ocultar contenido si fallan.
- Incluir una alternativa con movimiento reducido. Verificar la experiencia en web y Android antes de declarar compatibilidad.

## Reproducibilidad y cuidado del repositorio

- Registrar versiones de Python y dependencias al crear la primera etapa ejecutable. Documentar instalación, configuración, arranque y comprobación desde un clon limpio bajo `UI/`.
- Versionar código, recursos utilizados y de procedencia conocida, configuración de ejemplo sin secretos y exportaciones saneadas que permitan reproducir los flujos solicitados.
- No versionar entornos virtuales, cachés, registros de ejecución, bases de datos locales, volúmenes, credenciales, APK/AAB, compilaciones ni archivos temporales. Revisar las exclusiones antes de agregar archivos.
- No registrar conversaciones privadas ni información real de clientes como datos de prueba. Usar ejemplos sintéticos.
- No sobrescribir trabajo ajeno, instalar herramientas globales, activar flujos reales ni desplegar servicios como efecto lateral de una tarea documental.

## Verificaciones y comandos

El sitio completo (web y API) se ejecuta con `python UI/api/run.py` o mediante el servicio `web` de `N8N-Compose/docker-compose.yml` ([guía Docker](UI/DOCKER.md)) y se comprueba según [UI/web/README.md](UI/web/README.md) y [UI/api/README.md](UI/api/README.md). La app móvil (`UI/app/`) sigue sin servicio ejecutable. No presentar pruebas de navegador como validación Android ni de flujos reales de negocio.

Desde la raíz, `git status --short` permite revisar cambios y `git diff --check` detecta problemas de espacios en diferencias rastreadas. Los archivos nuevos sin seguimiento también deben revisarse explícitamente.

Al implementar, registrar aquí o en documentación dentro de `UI/` los comandos exactos que realmente se hayan ejecutado. Cubrir los comportamientos relevantes: validaciones de API, fallos de integración, persistencia cuando exista y revisión visual en los destinos afectados. Para cambios exclusivamente documentales, verificar enlaces locales, coherencia, alcance y ausencia de secretos; no crear pruebas de aplicación artificiales.

## Referencias de la plantilla

Consultadas el 2026-12-04. Se adaptan estructura y prácticas, no se importan sus instrucciones específicas ni sus herramientas al proyecto.

- [AGENTS.md, formato y ejemplos](https://agents.md/): contexto del proyecto, organización, comandos y verificación.
- [GitHub Spec Kit: instrucciones de agentes](https://github.com/github/spec-kit/blob/main/AGENTS.md): orientación por área y comprobación del comportamiento modificado.

Son referencias actuales consultadas, no una afirmación de que sean los repositorios más nuevos de todo GitHub.
