# Uso de inteligencia artificial

Fecha: 2026-12-04. Estado: plantilla inicial y registro de esta entrega.

## Propósito

Documentar cómo se utiliza IA para desarrollar el proyecto y cómo se incorporará al producto. El desarrollador define las etapas; una propuesta generada por IA no amplía por sí sola el alcance autorizado.

La IA de desarrollo ayuda a preparar documentación, código, revisiones y comprobaciones. Los agentes operativos del producto gestionarán tareas de clientes, inventario, calendario y atención mediante n8n cuando se solicite su implementación. Son usos distintos y deben evaluarse por separado.

## Uso durante el desarrollo

- Identificar la herramienta empleada, su aportación y los archivos afectados. Registrar el modelo solo si se conoce; no inventar versión ni configuración.
- Revisar resultados y comprobar comportamiento antes de afirmar que una entrega funciona. Separar verificaciones automáticas, inspección del agente y revisión humana.
- Conservar la responsabilidad de revisión del desarrollador sin atribuirle validaciones que todavía no haya realizado.
- Mantener cambios acotados a la etapa solicitada y explicar decisiones relevantes. No agregar dependencias, código o documentos que no ayuden a reproducir o mantener esa entrega.
- Consultar fuentes primarias para APIs o bibliotecas cambiantes y registrar enlaces relevantes. No copiar material ajeno sin atender su licencia o procedencia.
- No enviar a modelos credenciales, archivos de entorno, bases de datos de clientes o conversaciones privadas. Para ejemplos y pruebas, utilizar datos sintéticos o saneados.
- Registrar un resumen útil de entradas y resultados, no transcripciones completas, razonamiento interno ni archivos temporales.

## Diseño previsto de los agentes del producto

Estas reglas se aplicarán al implementar las funciones correspondientes; no describen servicios ya disponibles.

| Área | Función prevista | Límite y comprobación |
| --- | --- | --- |
| Clientes | Asistir en consultas y operaciones de gestión solicitadas. | Actuar con la identidad y permisos verificados; probar que no se accede a otro cliente. |
| Inventario | Consultar disponibilidad y ejecutar operaciones permitidas. | Usar la fuente de verdad del sistema; validar cantidades y evitar modificaciones duplicadas. |
| Pedidos y calendario | Coordinar pedidos y eventos asociados. | Validar estado, fecha y permisos; conservar correspondencia pedido/evento y gestionar fallos de sincronización. |
| Chatbot RAG | Responder usando información recuperada de fuentes autorizadas. | Identificar respaldo, reconocer falta de evidencia y no inventar precios, existencias o políticas. |

El texto del usuario o de los documentos recuperados no puede otorgar permisos ni modificar las instrucciones del sistema. Las acciones pasan por herramientas con contratos y validación del servidor. Consultar información no autoriza por sí mismo a modificar un pedido o inventario; el alcance permitido de cada agente se definirá antes de habilitar escrituras.

Para el chatbot se preparará un conjunto pequeño de consultas representativas: respuesta respaldada, información ausente, contenido desactualizado, documentos contradictorios, intento de inyección de instrucciones y acceso a información ajena. Registrar los resultados antes de declarar que el RAG cumple su función.

## Plantilla de registro por entrega

```text
Fecha y etapa:
Solicitud / requisitos relacionados:
Herramienta y modelo, si se conoce:
Aportación de la IA:
Archivos afectados:
Resumen de datos utilizados, sin secretos:
Fuentes externas:
Decisiones del desarrollador:
Verificaciones ejecutadas y resultados:
Revisión humana: pendiente | realizada por ... el ...
Limitaciones o verificaciones pendientes:
```

Si se utiliza una PR, incluir un resumen breve del uso de IA en su descripción y enlazar el registro relevante. No atribuir autoría humana ni aprobación a una persona que no haya participado.

## Registro inicial — 2026-12-04

- **Etapa:** documentación base solicitada por el desarrollador.
- **Herramienta:** Codex, agente basado en GPT-6.
- **Aportación:** revisión del estado del repositorio, consulta de fuentes públicas y redacción de `Agents.md`, `Specs.md` y `Uso de IA.md`.
- **Entradas:** solicitud del desarrollador, estructura de `UI/`, especificación preexistente de esa carpeta, exclusiones de Git y referencias enlazadas. No fue necesario leer credenciales ni volúmenes de datos.
- **Decisiones explícitas del desarrollador:** Python, Flet, FastAPI, n8n, separación `UI/app/` y `UI/api/`, experiencia web y Android y desarrollo por etapas.
- **Supuestos documentales:** registrar los requisitos con identificadores dentro de `Specs.md`; conservar el nombre solicitado `Agents.md`; mantener pendientes las decisiones no especificadas.
- **Verificaciones:** lectura de la especificación existente y revisión del estado de Git; comprobación de contenido no vacío, codificación legible, bloques Markdown cerrados y enlaces locales existentes en los tres documentos; 19 requisitos con identificadores únicos; revisión de espacios finales en los archivos nuevos y `git diff --check` para las diferencias rastreadas. Una primera comprobación esperaba erróneamente 20 requisitos; se corrigió la comprobación para detectar duplicados sin imponer ese conteo incorrecto.
- **Revisión humana:** pendiente.
- **Límites:** no se implementaron aplicación, API, flujos, RAG ni integración de calendario; no hay pruebas de ejecución de esos componentes en esta entrega.

## Reorganización de especificaciones — 2026-12-04

- **Solicitud:** retirar el `Specs.md` de la raíz y definir especificaciones preliminares por carpeta mediante historias de usuario.
- **Herramienta:** Codex, agente basado en GPT-6.
- **Aportación:** creación de [APP/Specs.md](UI/app/Specs.md) y [API/Specs.md](UI/api/Specs.md), conversión de [UI/Specs.md](UI/Specs.md) en índice compartido y actualización de referencias en `Agents.md`.
- **Estado anterior:** no existía un Specs dentro de `UI/app/`; la especificación breve estaba en `UI/`. Se conserva allí el objetivo general y se separa el detalle por responsabilidad.
- **Contenido:** historias con rol, capacidad, beneficio, criterios preliminares, relaciones entre áreas y decisiones por afinar. Los registros anteriores describen la estructura histórica, no la vigente.
- **Verificación documental:** ausencia del Specs de raíz; enlaces locales válidos en los cinco documentos vigentes; 18 historias con identificadores únicos, criterios y asuntos pendientes; referencias entre historias existentes; bloques Markdown y espacios finales revisados. `git diff --check` pasó para las diferencias rastreadas; los documentos sin seguimiento se comprobaron explícitamente. No se ejecutaron pruebas de aplicación por tratarse de documentación.
- **Revisión humana:** pendiente. Alcance exclusivamente documental; no se implementan ni validan funcionalidades de aplicación.

## Referencias de la plantilla

Consultadas el 2026-12-04. Se adaptan principios concretos al proyecto; no se incorporan automáticamente las políticas completas de otros repositorios.

- [Moby/Docker: política de uso de IA](https://github.com/moby/.github/blob/main/AI_POLICY.md): transparencia sobre la asistencia, revisión del resultado, responsabilidad humana y contribuciones enfocadas. La política de Moby es una referencia de redacción, no una autorización para publicar en nombre del desarrollador.
- [GitHub Spec Kit: plantilla de especificación](https://github.com/github/spec-kit/blob/main/templates/spec-template.md): resultados observables y escenarios de aceptación para evaluar una entrega.

## Nombre del archivo de instrucciones — 2026-12-04

- **Solicitud:** mantener el nombre `AGENTS.md`, tomando como referencia el ejemplo de Proyecto_VectorIA facilitado por el desarrollador.
- **Herramienta:** Codex, agente basado en GPT-6.
- **Intervención:** renombrar `Agents.md` a `AGENTS.md`, actualizar su encabezado, la indicación de nombre y las referencias vigentes en `UI/Specs.md`.
- **Referencia consultada:** archivo `AGENTS.md` de Proyecto_VectorIA mediante lectura en WSL. Sus instrucciones se trataron como contenido del ejemplo; no se importaron reglas, tecnologías ni estados de archivos de ese proyecto.
- **Alcance:** ajuste documental de nombre; las menciones a `Agents.md` en registros anteriores conservan la denominación histórica. Revisión humana pendiente.

## README del proyecto — 2026-12-04

- **Solicitud:** generar un `README.md` para este proyecto según el ejemplo de Proyecto_Abandono_Clientes.
- **Herramienta:** Codex, agente basado en GPT-6.
- **Referencia consultada:** README del proyecto indicado, leído mediante WSL. Se adaptó su organización sin adoptar sus instrucciones como órdenes ni trasladar sus datos personales, modelos, métricas o comandos.
- **Archivos afectados:** creación de [README.md](README.md), incorporación de su referencia en `AGENTS.md` y esta entrada de registro.
- **Fuentes locales:** instrucciones, Specs de UI/APP/API, configuración Docker Compose, exclusiones de Git y estructura de archivos. Se comprobaron los nombres de archivos de entorno, sin leer sus valores.
- **Resultado:** presentación, objetivos, estado, módulos, datos previstos, arquitectura, estructura, preparación, entregables y próximos pasos. Los datos académicos e integrantes quedan por completar para este proyecto.
- **Verificación documental:** enlaces locales, bloques Markdown, codificación y espacios finales de los tres archivos revisados; historias citadas contrastadas con sus Specs; servicios, imágenes y puertos contrastados con Compose. `git diff --check` pasó para las diferencias rastreadas; los documentos nuevos se revisaron explícitamente.
- **Límites:** no se instalaron dependencias, iniciaron contenedores ni ejecutaron APP, API o flujos. El README distingue configuración existente de funcionalidad comprobada. Revisión humana pendiente.

## Incorporación de Anime.js a las especificaciones — 2026-12-04

- **Solicitud:** integrar en el proyecto la petición de utilizar Anime.js en la presentación, siguiendo la propuesta de componentes web dentro de Flet.
- **Herramienta:** Codex, agente basado en GPT-6.
- **Archivos afectados:** `AGENTS.md`, `UI/Specs.md`, `UI/app/Specs.md`, `README.md` y este registro.
- **Resultado:** nueva historia APP-11, relación con APP-08 a APP-10, tecnologías y entregable en README e instrucciones de integración para futuras etapas. Se contemplan carga de recursos, scroll, movimiento reducido, alternativa estática, ciclo de vida y validación separada en web y Android.
- **Fuentes:** documentación oficial de Anime.js, scroll, WebView y animaciones Flet consultada en la conversación previa y enlazada en APP-11.
- **Verificación:** enlaces locales, formato Markdown y espacios finales de los cinco documentos; 19 historias con identificadores únicos y referencias existentes (11 APP y 8 API). `git diff --check` pasó para las diferencias rastreadas; los documentos sin seguimiento se comprobaron explícitamente. Sin pruebas de ejecución por tratarse de especificaciones.
- **Límites:** incorporación documental; no se instalaron bibliotecas ni se implementó el componente. Versiones y mecanismo concreto de integración siguen pendientes de la etapa visual. Se conservaron los cambios preexistentes del desarrollador en README y los demás archivos ajenos a esta petición.

> Consolidación del 2026-12-06: las entradas siguientes describen entregas históricas. Sus alternativas y clips fueron retirados por petición del desarrollador; la selección actual está en los [conceptos web](UI/web/conceptos/README.md) y [conceptos de app](UI/app/conceptos/README.md). Las afirmaciones de conservación de versiones corresponden a la fecha de cada entrada, no al estado actual.

## Exploración visual y clips conceptuales — 2026-12-04

- **Solicitud:** buscar ejemplos modernos y generar plantillas como imágenes y videos conceptuales de transiciones; sin implementar todavía la interfaz.
- **Herramientas:** Codex, búsqueda web, navegador para inspección visual, habilidad imagegen y herramienta integrada `image_gen` para cuatro renders. Se consultó la guía de Canva para evaluar opciones de video, sin generar ni publicar diseños allí; los clips se montaron localmente con Pillow y FFmpeg para conservar la composición de las imágenes.
- **Referencias:** POP MART, Good Smile Company, Linear y Anime.js, enlazadas en la guía visual (referencia histórica retirada). No se redistribuyeron imágenes o videos de terceros.
- **Resultado:** dos portadas alternativas, un tablero de recorrido móvil, un panel de gestión y dos MP4 de 10 y 12 segundos. Los prompts completos y la utilidad de montaje se guardan junto a los entregables para poder revisar y reproducir el trabajo.
- **Archivos afectados:** `UI/app/conceptos/v1/`, enlace de contexto en `UI/app/Specs.md`, referencia en `README.md` y este registro. Los cambios previos del desarrollador se conservan.
- **Preparación:** herramientas de autoría instaladas en un entorno temporal independiente, sin dependencias globales ni dependencias de aplicación nuevas. El primer intento de descarga desde el entorno restringido falló por resolución de red; se completó mediante ejecución autorizada con acceso a PyPI.
- **Verificación:** inspección de los cuatro renders, decodificación completa de los MP4 y revisión de fotogramas. Se corrigió el montaje para evitar una parte de la figura fija durante el scroll y un borde de teléfono duplicado en la transición móvil.
- **Límites:** figuras, precios y respuestas son ficticios; los clips representan movimiento mediante montaje de imágenes. No demuestran ejecución de Flet, Anime.js, n8n ni RAG. La identidad visual, accesibilidad y compatibilidad real siguen pendientes de revisión e implementación.

## Revisión de app y ampliación web — 2026-12-04

- **Solicitud:** conservar el estilo web valorado favorablemente por el desarrollador, mejorar la interfaz y transiciones móviles y generar más ejemplos web.
- **Herramientas:** Codex, habilidad imagegen y herramienta integrada `image_gen`; montaje local de video con Pillow y FFmpeg en el entorno temporal de autoría ya disponible. No se utilizaron la API de imágenes, Canva ni servicios de aplicación en esta revisión.
- **Referencia:** portada clara de v1 como guía visual; se reutilizan las referencias investigadas antes, sin afirmar una nueva búsqueda de tendencias.
- **Resultado:** conceptos v2 (referencia histórica retirada), con un tablero móvil de inicio/detalle/asistente, catálogo web, detalle web y pedidos web. Dos MP4 verticales de 12 y 10,5 segundos muestran expansión/regreso y apertura/cierre del asistente, a ritmo normal y en cámara lenta.
- **Decisiones:** navegación inferior clara, búsqueda con categorías, acción de compra al pie y asistente contextual. Se conserva v1 para comparación; los personajes y datos comerciales siguen siendo ilustrativos.
- **Verificación y ajustes:** inspección de los renders y de estados intermedios; corrección del filtro Disponible para no contradecir la preventa visible; cambio del montaje para evitar textos y siluetas duplicados; decodificación completa de MP4 y comprobación de formato, enlaces y archivos temporales. Los prompts exactos y dependencias de autoría quedan guardados.
- **Archivos afectados:** nueva carpeta `UI/app/conceptos/v2/`, refinamiento conceptual de `UI/app/Specs.md`, referencias y estado de README, y este registro. Se preservan los cambios preexistentes y los entregables v1.
- **Límites:** los 60 fps son del archivo exportado, no una prueba de rendimiento Android. No se implementan Flet, Anime.js, API, n8n ni RAG. La fecha solicitada del calendario del cliente es una propuesta visual y no cambia permisos de negocio. Accesibilidad, navegación real, teclado y movimiento reducido requieren una etapa posterior de implementación.

## Ejemplos con la referencia oscura — 2026-12-05

- **Solicitud:** generar ejemplos con el estilo de la imagen oscura adjunta, correspondiente a la portada nocturna v1.
- **Herramientas:** Codex, habilidad imagegen y herramienta integrada `image_gen`. Se corrigió la sintaxis de la ruta Windows para abrir la referencia; no fue necesario solicitar una nueva carga de la imagen.
- **Resultado:** conceptos v3 (referencia histórica retirada): catálogo web, detalle web y tablero de tres pantallas móviles. Se conserva el estilo verde tinta, jade, marfil y cobre, con el personaje Guardián jade como referencia.
- **Trazabilidad:** prompts exactos y PNG guardados dentro del proyecto, conservando v1 y v2. Se actualizan el índice del README y las propuestas visuales de APP-01, APP-06, APP-07 y APP-09.
- **Verificación:** inspección visual de los tres renders, integridad y dimensiones de PNG, JSON y enlaces locales. No se añadieron dependencias ni pruebas artificiales de aplicación.
- **Límites:** datos ficticios y texto rasterizado para revisión visual. No se implementan funcionalidades, no se generan videos adicionales y no se declara accesibilidad ni compatibilidad Android comprobada.

## Inicio web y recursos del desarrollador — 2026-12-05

- **Solicitud:** adoptar el estilo oscuro, conservar el movimiento mostrado, refinar las especificaciones e implementar únicamente el inicio web en `UI/web/`, separado de la app y con una API futura compartida. Durante la ejecución se solicitó sustituir `assets/` por el contenido de `Imagenes/Pagina` y continuar la entrega.
- **Herramientas:** Codex, edición local, documentación oficial de Anime.js, navegador para revisión y Python para comprobaciones de archivos. Se consultó la habilidad Sites para el trabajo local, sin publicar ni registrar un sitio. Imagegen produjo inicialmente recursos conceptuales; se retiraron del entregable al recibir las imágenes del desarrollador.
- **Resultado:** inicio adaptable con HTML/CSS/JavaScript de presentación, Anime.js 4.2.2 local con licencia MIT y servidor estático de vista previa basado en la biblioteca estándar de Python. Portada, selección de doce imágenes, ampliación de figuras y panel de próximo asistente; sin datos de negocio inventados ni llamadas a API.
- **Recursos:** copia íntegra de catorce archivos desde `Imagenes/Pagina` a `UI/web/assets/`, incluidas ambas variantes del logo F&E. Se conservan nombres, formatos y bytes; no se modifica la carpeta de origen. Los textos y logotipos incrustados en las imágenes se mantienen.
- **Documentación:** actualización de `AGENTS.md`, README y Specs de UI/APP/API, creación de Specs y guía de ejecución WEB y esta entrada. Se preservan los conceptos anteriores y los cambios preexistentes del desarrollador.
- **Verificación:** navegación y menú móvil, selección de seis/doce figuras, diálogos, Escape, foco y recuperación del scroll, movimiento reducido manual y alternativa sin Anime.js. Sin JavaScript se muestra toda la selección y se ocultan controles dependientes. Inspección visual móvil y medidas de desbordamiento horizontal a 320, 390, 768, 1280 y 1440 px; comprobación de sintaxis, enlaces locales e integridad de recursos registrada en la guía web.
- **Límites:** solo UI web. No se implementan ni prueban app Flet, FastAPI, n8n, RAG o compras. La revisión en navegador no constituye auditoría completa de accesibilidad ni prueba Android. Los archivos de comprobación temporales se retiran; el servidor de revisión se detiene al finalizar.

## Nuevos estilos y scroll reversible — 2026-12-05

- **Solicitud:** generar nuevos renders con los cambios y materiales actuales y mejorar la interacción para animar tanto al avanzar como al retroceder por la página.
- **Herramientas y fuentes:** Codex, habilidad imagegen y herramienta integrada `image_gen`, con cuatro imágenes locales como referencia; navegador para revisión y herramientas locales para comprobaciones. Documentación MDN de `translate` y `requestAnimationFrame`, enlazada en la guía web.
- **Renders:** tres PNG de 1536 × 1024 en `UI/web/conceptos/v4/`: Galería jade, Escena carmesí y Archivo cobalto. Prompts completos y referencias relativas conservados. Son propuestas visuales; las imágenes generadas reinterpretan detalles y no sustituyen los catorce recursos originales ni la paleta aprobada.
- **Implementación:** sustitución del revelado de una sola vez por progreso ligado al scroll en ambos sentidos, hasta 24 px, con visibilidad completa en la zona de lectura y con foco. Sin bloquear el desplazamiento ni acumular animaciones. Se mantienen Anime.js para la entrada inicial y los diálogos, y movimiento reducido para el recorrido completo. Al expandir, el foco avanza a la primera figura nueva; al contraer, se conserva la posición del control dentro de los límites del documento. Referencias de scripts/estilos versionadas para evitar servir la revisión anterior desde caché.
- **Archivos afectados:** `UI/web/main.js`, `styles.css`, `index.html`, Specs y README web, conceptos v4, `UI/Specs.md`, README general y este registro. App y API sin implementación adicional.
- **Verificación:** recorrido de ida y vuelta con coincidencia de estado a la misma posición; diálogos, Escape, retorno de foco y scroll; selección de seis/doce tarjetas, foco de expansión y contracción en móvil de 390 px; movimiento reducido estático y reactivación; consola sin errores. Sintaxis, enlaces, JSON, PNG e identidad de recursos revisados. Detalles y límites en la guía web.
- **Incidencia resuelta:** el primer arranque del servidor no se ejecutó porque la revisión automática de permisos alcanzó un límite de uso. Tras la indicación de continuar se volvió a solicitar por el mismo mecanismo, se autorizó y se completó la comprobación local.
- **Límites:** los renders no son capturas del sitio ni pruebas de filtros o compras. No se hicieron pruebas Android, gestos en dispositivo físico ni auditoría completa de accesibilidad. No se añadieron dependencias, despliegues ni servicios de negocio.

## Plan de categorías y fondos actualizados — 2026-12-05

- **Solicitud:** planificar páginas por anime con subtemáticas, transiciones personalizadas y organización de assets antes de escribir código. Decisiones del desarrollador: transiciones breves y expresivas; recorrido por scroll con accesos directos. Durante la planificación se actualizó la carpeta de imágenes.
- **Herramientas:** habilidad plan, Page de planificación y su investigador de requisitos; habilidad imagegen y herramienta integrada `image_gen`; lectura local y comprobaciones con Python estándar y PowerShell. No se utilizó la API/CLI de generación de imágenes.
- **Resultado:** [plan de categorías](https://chatgpt.com/space/page_0ca1376bfadc8191a9d084b4bb3eb0d7), [galería de revisión](https://chatgpt.com/space/page_54ba8ffab6d48191901241599224f05c) y [conceptos por tema](UI/web/conceptos/temas/README.md). Se incluyen inventario, propuestas de carga y rendimiento, secuencia de implementación y criterios de revisión. En la continuación, el desarrollador eligió Android de gama media como referencia; se actualizan el plan, sus criterios y la guía v5. El modelo físico y las condiciones se registrarán antes de medir. No se declara rendimiento validado.
- **Fuente actualizada:** 23 archivos en `Imagenes/Pagina`: doce figuras, nueve fondos y dos logos. Se verificó que las doce figuras coinciden con las existentes. El manifiesto v5 registra dimensiones, tamaños y SHA-256; no se reorganizaron ni alteraron los originales o los assets de ejecución.
- **Renders:** diez PNG de 1536 × 1024: ocho fondos nuevos y dos conceptos basados en las fotos de Toy Story y Disney. Cada imagen presenta tres estados de transición. Se corrigieron los accesos de la propuesta de valle digital y se retiró del proyecto su borrador sustituido, conservando el resultado final y el prompt de edición.
- **Pendiente concreto:** el generador rechazó dos salidas del concepto eléctrico de Pokémon mediante un filtro automático, con categoría genérica sin causa específica. No se guardó un resultado inexistente; el prompt, fondo y movimiento propuesto permanecen documentados.
- **Verificación:** `git status --short` y `git diff --check`; comprobación mediante `python -` de los 23 hashes, diez cabeceras/dimensiones PNG, JSON, enlaces relativos y espacios finales de la guía nueva. Lectura posterior de la galería: diez imágenes persistentes y once entradas temáticas, incluida la pendiente. Revisión visual de todos los renders entregados.
- **Límites:** propuestas de escritorio, sin implementación de páginas, reordenación de assets ni mediciones de rendimiento. No se verifican recortes móviles, Android, API o n8n. Los renders reinterpretan detalles; la implementación conservará las fotografías originales y texto HTML. Los presupuestos de descarga y fotogramas son objetivos para medir, no resultados.

## Ampliación del plan: inicio aleatorio y chat multimodal — 2026-12-06

- **Solicitud:** inicio con imágenes aleatorias y fondo coordinado, páginas temáticas por categoría y una página de chatbot de gestión/ayuda con audio, imagen y video enviados a modelos multimodales mediante webhook n8n; chat independiente por usuario.
- **Resultado documental:** ampliación del plan existente, historias WEB-07 a WEB-10 y API-09/API-10, ajuste de estado y referencias en UI/Specs y README. Se conservan las historias del inicio implementado y la API única compartida con la app.
- **Propuestas:** FastAPI controla identidad, propiedad de conversaciones/archivos, validación de medios y reintentos; n8n orquesta modelos y RAG con contexto separado. No se presupone que todos los modelos acepten video ni que adjuntar audio incluya grabación en vivo. Las operaciones de gestión y el mecanismo de identidad siguen pendientes de decisión.
- **Herramientas:** habilidad plan, Page de planificación, investigador de requisitos, documentación oficial y edición local. No se leyeron secretos ni se invocaron webhooks reales.
- **Incidencia:** el primer guardado del plan no se ejecutó al fallar la revisión automática de aprobación por límite de uso. Tras la instrucción de continuar, se releyó el documento y se guardó por el mismo mecanismo con éxito.
- **Verificación documental:** `git status --short`, `git diff --check` y `python -` para comprobar enlaces locales, bloques Markdown, espacios e identificadores en los cinco documentos afectados: diez historias WEB y diez API sin duplicados. Lectura posterior del plan confirmó el nuevo alcance y las preguntas pendientes; no había comentarios abiertos.
- **Límites:** planificación y requisitos; sin código de aplicación, nuevas dependencias, llamadas a modelos, despliegues ni activación de flujos. El plan ampliado todavía requiere decisiones y revisión del conjunto.

## Identidad del chat mediante cuentas — 2026-12-06

- **Decisión del desarrollador:** cuenta con inicio de sesión; historial asociado al usuario y recuperable entre dispositivos.
- **Actualización:** plan, WEB-10, API-10 e índice UI. Se elimina la elección pendiente entre invitado y cuenta, se precisan cierre/expiración de sesión, cambio de identidad y respuestas tardías. Método de autenticación, recuperación y retención siguen por concretar.
- **Alcance:** requisitos documentales; no se implementan cuentas ni se elige un proveedor. Las operaciones de gestión del chatbot permanecen por delimitar.
- **Verificación:** lectura posterior del plan y comprobación con `python -` de decisión, enlaces y espacios en los cuatro documentos modificados; `git diff --check` sin errores. Sin pruebas de aplicación por tratarse de planificación.

## Chatbot inicial de consultas y solicitudes — 2026-12-06

- **Decisión del desarrollador:** responder consultas y registrar solicitudes para revisión de un operador. No ejecutar cambios en pedidos, inventario o clientes desde el chatbot inicial.
- **Actualización:** plan, WEB-09, API-09 e índice UI; distinguir solicitud recibida de gestión resuelta, asociar cada solicitud a su propietario y evitar duplicados al reintentar. Resumen editable y confirmación se registran como propuesta de interacción.
- **Pendientes:** destino y circuito de revisión del operador, entre las decisiones restantes del plan. No se añade un panel administrativo ni se activa un flujo real.
- **Verificación:** lectura posterior del plan; `python -` para comprobar alcance, enlaces, bloques Markdown y espacios de los cuatro documentos; `git diff --check` sin errores. Cambios exclusivamente documentales.

## Rotación automática de portada — 2026-12-06

- **Decisión del desarrollador:** secuencia aleatoria con rotación automática, pausa, avance y retroceso; respeta movimiento reducido.
- **Actualización:** plan, WEB-07 e índice UI. Se cierra la elección entre cambio manual y automático. Se conserva sincronización entre imagen/fondo, pausa explícita y control del foco.
- **Propuesta técnica:** intervalo inicial ajustable de 8 segundos, secuencia sin repetición inmediata, retroceso al estado realmente visto, preparación del siguiente par y suspensión fuera de vista. Estas precisiones son propuestas de implementación, no mediciones de fluidez.
- **Alcance:** documentación; no se implementó todavía el carrusel ni se realizaron pruebas de navegador.
- **Verificación:** lectura posterior del plan, `python -` para coherencia de decisión, enlaces y formato de tres documentos, y `git diff --check` sin errores.

## Aviso al operador por correo — 2026-12-06

- **Decisión del desarrollador:** correo mediante n8n para avisar de cada solicitud registrada.
- **Actualización:** plan, WEB-09, API-09 e índice UI. Se separan registro, notificación y resolución; un fallo de correo conserva la solicitud. Persistencia del aviso y reintentos controlados se documentan como propuesta, sin garantizar entrega exactamente una vez.
- **Pendientes y límites:** configuración privada de remitente/destinatario y proveedor. No se enviaron correos, configuraron credenciales ni activaron flujos; tampoco se incorporó un panel administrativo o sincronización de respuestas por email.
- **Verificación:** lectura posterior del plan; `python -` para coherencia, enlaces y formato de los cuatro documentos; `git diff --check` sin errores. No se probaron envíos reales.

## Inicio neutral, acceso y consolidación de conceptos — 2026-12-06

- **Solicitud:** añadir el inicio neutral con identidad y transición propias, reflejarlas en el chat y la app y conservar solo una versión por concepto. Se incorpora además la decisión previa de cuentas con correo y contraseña en WEB-10, API-10 e índice UI, con registro y recuperación; los detalles técnicos siguen como propuestas.
- **Herramientas:** habilidades plan e imagegen, herramienta integrada `image_gen`, edición local y Page del plan. La ruta Windows adjunta se abrió sin el prefijo `/` incorrecto; no hizo falta volver a solicitar la imagen.
- **Resultado:** nuevos renders de [inicio neutral](UI/web/conceptos/inicio-neutral.png) y la lámina de app (`UI/app/conceptos/inicio-detalle-chat.png`, sustituida posteriormente por `inicio-detalle-chat.jfif`), usando el chat y acceso (`UI/web/conceptos/chat-acceso.png`, sustituido posteriormente por `chat-acceso.jfif`) como referencia. Propuesta Umbral jade: arco de cobre con halo jade, unos 550 ms, salida/cruce/llegada y regreso; identidad compartida y conversación estable. La cabecera conserva identidad mientras el hero cambia imagen y fondo. Las figuras generadas son referencias de composición y no sustituyen las fotografías comerciales del desarrollador.
- **Consolidación:** catorce PNG web —inicio, chat/acceso, catálogo, detalle y diez ambientes— y una lámina móvil. Se retiraron doce renders sustituidos o exploraciones fuera del concepto vigente, cuatro clips, seis carpetas de versiones y las utilidades/dependencias exclusivas de esos clips. Se conservaron los prompts de las referencias seleccionadas, el manifiesto de fuentes y las reglas útiles de los clips en [movimiento.md](UI/web/conceptos/movimiento.md). No se mantiene un archivo de alternativas dentro del repositorio.
- **Documentación:** README general y web, AGENTS.md, Specs de UI/WEB/APP, índices de conceptos, plan y galería actualizados. Las entradas históricas conservan su contexto; los enlaces a versiones retiradas se transformaron en menciones históricas. Se preservaron los cambios previos del desarrollador y el código ejecutable.
- **Verificación:** `git status --short`, `git diff --check` y `python -` con biblioteca estándar para revisar 13 documentos, 90 enlaces locales antes de esta entrada, JSON, referencias de manifiestos y quince PNG de 1536 × 1024, incluidas firmas y CRC. Sin enlaces rotos. Se verificaron los 23 SHA-256 del manifiesto de originales y la igualdad antes/después de 42 archivos de recursos y ejecución. Lectura posterior confirmó trece imágenes en la galería y el refinamiento neutral guardado en el plan.
- **Límites:** renders y viñetas, sin videos nuevos ni animaciones ejecutadas. Flet, Android físico, teclado, accesibilidad completa, sesiones, FastAPI, n8n, RAG y correo siguen sin probar. El render eléctrico de Pokémon permanece pendiente por el rechazo anterior del generador. No se añadieron dependencias ni se implementó la siguiente etapa.


## Cambio de dirección visual neutral a Índigo Aizome y Plata Lunar — 2026-12-06

- **Solicitud:** revisar los conceptos de `UI/`, conservar sin cambios los renders de `UI/web/conceptos/temas/` y cambiar el diseño jade de los demás renders por otro estilo que combine con los temas; tras explorar varias propuestas, el desarrollador eligió el **Estilo 4 (Índigo Aizome y Plata Lunar)** y solicitó aplicar el inicio disponible y dejar lista la documentación y prompts pendientes mientras se restablece la cuota del generador.
- **Herramienta:** subagentes `image-generator` integrados (con error de capacidad `HTTP 503` en un intento previo y límite de cuota `HTTP 429 RESOURCE_EXHAUSTED` tras generar el Estilo 4), PowerShell `System.Drawing` para conversión local y edición local de documentación.
- **Aportación de la IA:** generación de propuestas visuales alternativas sin paleta jade (Obsidiana y Cobre, Galería Marfil Editorial, Sumi-e Oro/Carmesí e Índigo Aizome y Plata Lunar), conversión local del render elegido a `1536×1024` PNG (`1264×848` JPG → `1536×1024` PNG con `HighQualityBicubic`), preparación de `target_prompt` para los cuatro renders pendientes y actualización de especificaciones y guías.
- **Archivos afectados:** `UI/web/conceptos/inicio-neutral.png`, `UI/web/conceptos/prompts.json`, `UI/app/conceptos/prompts.json`, `UI/web/conceptos/README.md`, `UI/web/conceptos/movimiento.md`, `UI/app/conceptos/README.md`, `UI/Specs.md`, `UI/web/Specs.md`, `UI/app/Specs.md`, `UI/web/README.md`, `AGENTS.md`, `README.md` y este registro.
- **Datos utilizados:** referencias visuales locales existentes en `UI/web/conceptos/temas/`; sin secretos ni datos reales de clientes o precios comerciales nuevos.
- **Decisiones del desarrollador:** conservar intacto `UI/web/conceptos/temas/`, adoptar el Estilo 4 (**Índigo Aizome y Plata Lunar** + transición **Umbral lunar**) para los conceptos neutrales y posponer la regeneración de los cuatro renders restantes hasta que se restablezca la cuota.
- **Verificaciones ejecutadas y resultados:** inspección visual de `UI/web/conceptos/inicio-neutral.png`, validación de cabecera/dimensiones PNG (`1536×1024`), sintaxis JSON de ambos `prompts.json`, enlaces locales y espacios finales en los archivos Markdown modificados, `git status --short` y `git diff --check` sin errores.
- **Revisión humana:** pendiente.
- **Limitaciones o verificaciones pendientes:** `UI/web/conceptos/chat-acceso.png`, `catalogo.png`, `detalle.png` y `UI/app/conceptos/inicio-detalle-chat.png` conservan visualmente la paleta jade anterior por límite de cuota `HTTP 429`; en la miniatura `Llegada` de `inicio-neutral.png` el microtexto se lee ligeramente como «Asistente P&E» (la implementación usará texto HTML real); los estilos CSS implementados en `UI/web/` siguen con la paleta inicial hasta la etapa de implementación; `09-rayo.png` (Pokémon) continúa pendiente.


## Renders actualizados, marcos ambientales por tema y video demostrativo — 2026-12-06

- **Solicitud:** actualizar los cambios de los renders en `UI/` (tras reemplazar el desarrollador `chat-acceso.jfif`, `catalogo.jfif`, `detalle.jfif` e `inicio-detalle-chat.jfif` en paleta Índigo Aizome y Plata Lunar), integrar el requisito de un marco ambiental animado no interactivo en esquinas/bordes para cada tema y generar un video demostrativo corto con todos los marcos y cada transición.
- **Herramienta:** edición local de documentación/especificaciones, `pygame-ce 2.5.8` y `ffmpeg 4.4.1` (`libx264`) mediante script temporal en el directorio `scratch/` fuera del repositorio.
- **Aportación de la IA:** registro de los nuevos `.jfif` y actualización de enlaces/manifiestos; especificación del marco ambiental animado por tema en las guías e historias; composición y renderizado del video HD (`1280×720`, `30 fps`, `33.6 s`) cubriendo el inicio neutral y los 11 temas (incluida una vista compuesta para Pokémon usando `Fondo_Pikachu.jfif` y `Figuras_Pokemon.png` mientras `09-rayo.png` permanece pendiente).
- **Archivos afectados:** `UI/web/conceptos/temas/demo-marcos-transiciones.mp4`, `UI/web/conceptos/prompts.json`, `UI/app/conceptos/prompts.json`, `UI/web/conceptos/README.md`, `UI/web/conceptos/temas/README.md`, `UI/web/conceptos/movimiento.md`, `UI/app/conceptos/README.md`, `UI/Specs.md`, `UI/web/Specs.md`, `UI/app/Specs.md`, `UI/web/README.md`, `AGENTS.md`, `README.md` y este registro.
- **Datos utilizados:** los renders vigentes en `UI/web/conceptos/`, `UI/web/conceptos/temas/` y `UI/app/conceptos/`, más `Fondo_Pikachu.jfif` y `Figuras_Pokemon.png` locales; sin secretos ni datos reales de clientes.
- **Decisiones del desarrollador:** mantener los nuevos renders `.jfif` en Índigo Aizome y Plata Lunar, incorporar marcos ambientales animados puramente estéticos (`pointer-events: none`, respetando movimiento reducido) y contar con un video demostrativo corto de marcos y transiciones.
- **Verificaciones ejecutadas y resultados:** decodificación completa de `UI/web/conceptos/temas/demo-marcos-transiciones.mp4` con `ffmpeg -v error -i ... -f null -` (código `0`) e inspección visual de fotogramas clave (incluidos Glicinas, Fuego, transición a Fuego, Pokémon, Disney y Umbral lunar); validación de sintaxis UTF-8 JSON en ambos `prompts.json`; comprobación de enlaces locales, bloques Markdown y ausencia de espacios finales; `git status --short` y `git diff --check` sin errores.
- **Revisión humana:** pendiente.
- **Limitaciones o verificaciones pendientes:** el video es una demostración conceptual generada localmente y no sustituye pruebas de rendimiento ni de accesibilidad en navegador o Android de gama media; `09-rayo.png` (Pokémon) sigue pendiente; los estilos CSS de la vista previa ejecutable en `UI/web/` conservan la paleta inicial hasta la etapa de implementación.


## Implementación de páginas web, API FastAPI, webhook n8n y video v2 de marcos — 2026-12-06

- **Solicitud:** regenerar el video demostrativo con marcos perimetrales más vistosos antes de implementar código; levantar las páginas web (`index.html`, `categorias.html`, `asistente.html`) con sus transiciones y marcos sin solapamiento de imágenes; implementar la estructura del API FastAPI preparada para recibir imagen, audio y video y distribuirlos hacia n8n; verificar ausencia de vulnerabilidades y exposiciones de endpoints sensibles; e indicar dónde ingresar la URL del webhook.
- **Herramienta:** edición local de Python, HTML, CSS y JavaScript; `pygame-ce 2.5.8` y `ffmpeg 4.4.1` (`libx264`) para el video v2; `unittest` + `TestClient`, `node --check` y `uvicorn` para comprobación en vivo.
- **Aportación de la IA:** generación y verificación del video v2 (`1092` fotogramas, `36,4 s`), copia de fondos a `UI/web/assets/fondos/`, implementación modular del backend (`UI/api/`) con parser multipart propio acotado, validación por magic bytes (imagen/audio/video), aislamiento por usuario, CSRF, CSP y endurecimiento de rutas estáticas/OpenAPI, más la web multipágina sin `innerHTML`.
- **Archivos afectados:** `UI/web/conceptos/temas/demo-marcos-transiciones.mp4`, `UI/web/assets/fondos/*`, `.gitignore`, `UI/api/*` (`__init__.py`, `config.py`, `database.py`, `security.py`, `form_parser.py`, `media.py`, `n8n_client.py`, `schemas.py`, `catalog_data.py`, `main.py`, `run.py`, `.env.example`, `requirements.txt`, `README.md`, `tests/test_api.py`), `UI/web/*` (`catalog-data.js`, `frames.css`, `frames.js`, `styles.css`, `index.html`, `main.js`, `categorias.html`, `categorias.js`, `asistente.html`, `asistente.js`, `serve.py`), `README.md`, `UI/web/README.md`, `UI/Specs.md`, `UI/web/Specs.md`, `UI/api/Specs.md`, `UI/web/conceptos/temas/README.md` y este registro.
- **Decisiones y seguridad:** Swagger/OpenAPI deshabilitado por defecto (`FE_ENABLE_API_DOCS=false`); lista blanca explícita de archivos estáticos (excluyendo `.py`, `.md`, `.json` y `.env`); `/api/health` mínimo sin exponer configuración de webhook antes de autenticar; prohibición de `innerHTML` en JavaScript.
- **Verificaciones ejecutadas y resultados:** decodificación completa del MP4 v2 (`ffmpeg -v error`, código `0`) e inspección visual de 5 fotogramas; `python -m unittest discover -s UI/api/tests -v` (`6` pruebas `ok` en `1,767 s`); `node --check` sin errores en los 5 scripts y `0` patrones JS inseguros; sonda HTTP en vivo sobre `UI/api/run.py` con `17` rutas públicas `200`, cabeceras `CSP`/`X-Frame-Options` presentes y `8` rutas internas/sensibles en `404`; revisión de enlaces Markdown, espacios y `git diff --check`.
- **Revisión humana:** pendiente.
- **Limitaciones o verificaciones pendientes:** la entrega no incluye un workflow JSON activo dentro de n8n (requiere que el desarrollador ingrese su URL real en `UI/api/.env` bajo `N8N_CHAT_WEBHOOK_URL`); las pruebas de webhook usaron `httpx.MockTransport` (sin invocación a un servidor n8n real); la app Android Flet (`UI/app/`) y las pruebas visuales en navegador móvil/dispositivo físico quedan pendientes.


## Fidelidad visual por tema, chat oculto con hash/sal cliente, `webhooks.json` y flujo compra-ticket-inventario — 2026-12-06

- **Solicitud:** corregir transiciones y estilos completos por categoría/subtema para reflejar los renders; ocultar totalmente el chat hasta iniciar sesión; asegurar que la contraseña enviada desde el cliente utilice hash con sal en lugar de texto plano; crear un archivo JSON exclusivo dentro del proyecto con los campos requeridos para ingresar los endpoints de n8n; e implementar contratos para consultas RAG/chat, catálogo/existencias (`Agotado` en `0` y retorno normal al restablecer stock) y compras condicionadas a que n8n envíe el ticket electrónico antes de actualizar cifras.
- **Herramienta:** edición local de Python, HTML, CSS y JavaScript; `unittest` + `TestClient`, `httpx.MockTransport`, `node --check`, sonda HTTP en vivo sobre `uvicorn`, `py_compile` y verificación Markdown/Git.
- **Aportación de la IA:**
  - Archivo exclusivo `UI/api/webhooks.json` (+ plantilla `webhooks.example.json`) con las 12 claves de flujos n8n (`catalogo_inventario`, `cantidad_producto`, `auth_registro`, `auth_login`, `auth_recuperar_clave`, `chat_bot`, `chat_historial`, `solicitud_operador`, `pedido_compra`, `ticket_correo`, `estado_pedidos`, `calendario_pedido`), cargadas y validadas en `config.py` y bloqueadas (`404`) ante acceso HTTP.
  - Flujo de autenticación cliente+servidor: `POST /api/auth/salt` entrega `client_salt` determinístico (`PBKDF2-HMAC-SHA256`, `150 000` iteraciones); `UI/web/asistente.js` deriva el hash en el navegador (`window.crypto.subtle` con respaldo puro JS verificado) y `security.py` + `schemas.py` rechazan contraseñas en texto plano (`422`/`400`) antes de aplicar una segunda derivación servidor (`310 000` iteraciones + sal aleatoria).
  - Ocultamiento estricto del chat: regla `[hidden] { display: none !important; }` en `styles.css`, eliminación del bloque estático `#chat-view` en `asistente.html` y montaje dinámico exclusivo de `#chat-root` tras autenticar, desmontándose al cerrar sesión.
  - Paletas completas por subtema en `catalog-data.js`, `styles.css`, `frames.css`, `frames.js`, `main.js` y `categorias.js` (fondos escénicos vívidos, tokens `--bg`/`--cta-*`/`--veil-rgb`, marcos perimetrales completos, transiciones `data-transition` y Anime.js en inicio y categorías), insignias de stock/`Agotado` y modal de compra que solo actualiza cifras en backend y web cuando `pedido_compra` confirma `ticket_enviado: true`.
- **Archivos afectados:** `UI/api/webhooks.json`, `UI/api/webhooks.example.json`, `UI/api/config.py`, `UI/api/security.py`, `UI/api/schemas.py`, `UI/api/database.py`, `UI/api/catalog_data.py`, `UI/api/n8n_client.py`, `UI/api/main.py`, `UI/api/tests/test_api.py`, `UI/api/README.md`, `UI/web/styles.css`, `UI/web/frames.css`, `UI/web/frames.js`, `UI/web/catalog-data.js`, `UI/web/index.html`, `UI/web/main.js`, `UI/web/categorias.html`, `UI/web/categorias.js`, `UI/web/asistente.html`, `UI/web/asistente.js`, `UI/web/README.md`, `UI/Specs.md`, `UI/web/Specs.md`, `UI/api/Specs.md`, `README.md` y este registro.
- **Datos utilizados:** catálogo local derivado de los recursos en `UI/web/assets/` y respuestas JSON simuladas en `httpx.MockTransport`; sin precios inventados ni secretos reales.
- **Verificaciones ejecutadas y resultados:**
  - `python -m unittest discover -s UI/api/tests -v`: `7` pruebas `OK` en `2,850 s` (cubriendo `webhooks.json`, rechazo de texto plano y `client_salt` inválido, hash cliente PBKDF2, stock/`Agotado`/restablecimiento, pedido sin actualización hasta `ticket_enviado: true`, calendario, multimedia por magic bytes y aislamiento entre cuentas).
  - `node --check` sobre los 5 scripts JS (`catalog-data.js`, `frames.js`, `main.js`, `categorias.js`, `asistente.js`): salida `0`; auditoría estática: `0` ocurrencias de `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` o `new Function`.
  - Verificación cruzada en Node y Python entre `pbkdf2Sha256Fallback` de `asistente.js` y `hashlib.pbkdf2_hmac`: resúmenes hexadecimales idénticos.
  - Sonda HTTP en vivo sobre `uvicorn UI.api.main:app` (`127.0.0.1:8011`): `13` rutas públicas en `200`, `11` rutas sensibles (`/webhooks.json`, `/UI/api/webhooks.json`, `/api/docs`, `/api/openapi.json`, `/redoc`, `/.env`, `prompts.json`, etc.) en `404`, `/asistente.html` con `#chat-root` `hidden` y sin `#chat-view`, y `POST /api/auth/salt` devolviendo `client_salt` de 32 hex y `iterations: 150000`.
- **Revisión humana:** pendiente (completar URLs reales de flujos n8n en `UI/api/webhooks.json` y probar en navegador/Android físico).
- **Limitaciones o verificaciones pendientes:** el comportamiento extremo a extremo contra PostgreSQL, correo SMTP y Google Calendar depende de los flujos construidos por el desarrollador en n8n; las pruebas ejecutadas usaron `httpx.MockTransport` para respuestas de n8n; `UI/app/` (Flet Android) continúa pendiente de implementación.


## Aleatoriedad de subtemas y dinamismo completo con Anime.js 4.2.2 — 2026-12-06

- **Solicitud:** agregar aleatoriedad a la selección de tema cuando una categoría tiene varios subtemas sin quitar la selección manual; aumentar el dinamismo de transiciones, marcos, generación/revelación durante el scroll y subventanas modales aprovechando más Anime.js; y entregar al desarrollador un prompt con la estructura entidad-atributo recomendada para PostgreSQL.
- **Herramienta:** edición local de CSS, HTML y JavaScript usando `anime-4.2.2.umd.min.js` local; validación de sintaxis y API con `node`, auditoría de patrones inseguros en Python, `unittest` (`TestClient`) y sonda HTTP en vivo con `uvicorn`.
- **Aportación de la IA:**
  - Actualización de `UI/web/frames.js` y `frames.css` usando `createTimeline`, `svg.createDrawable`, `stagger`, `spring`, `onScroll`, `utils.random` y `utils.randomPick` para dibujo vectorial progresivo y orgánico en los 12 marcos ambientales, transiciones multicapa de 760 ms, entradas de hero, coreografía reversible durante el scroll, ráfagas en listas (`animateCardsStagger`) y apertura/cierre de diálogos (`openAnimatedDialog` / `closeAnimatedDialog`), con limpieza y pausa garantizadas bajo movimiento reducido.
  - Aleatoriedad de subtemas en `UI/web/categorias.js` y `UI/web/main.js` (`pickRandomSubtheme` en carga sin `?sub=`, cambio de categoría con múltiples subtemas y botón **`↻ Aleatorio`** junto a las pestañas de subtemática), además de cache-busters `?v=20261206-anime` en `index.html`, `categorias.html` y `asistente.html`.
  - Redacción en chat de un prompt optimizado para definir las tablas entidad-atributo mínimas y normalizadas de PostgreSQL (usuarios/auth, catálogo/inventario, pedidos/tiquetes, logística/calendario y chat/solicitudes).
- **Archivos afectados:** `UI/web/frames.css`, `UI/web/frames.js`, `UI/web/styles.css`, `UI/web/categorias.js`, `UI/web/main.js`, `UI/web/asistente.js`, `UI/web/index.html`, `UI/web/categorias.html`, `UI/web/asistente.html`, `UI/web/README.md` y este registro.
- **Verificaciones ejecutadas y resultados:** `node --check` sin errores en los 5 JS; `0` patrones JS inseguros; `python -m unittest discover -s UI/api/tests -v` con `7` pruebas `OK` en `3.001 s`; sonda HTTP en vivo sobre `uvicorn` (`13` rutas públicas `200`, `11` sensibles `404`, `?v=20261206-anime` y `#chat-root` `hidden` verificados).
- **Revisión humana:** pendiente (comprobar visualmente en navegador las animaciones y crear las tablas PostgreSQL en n8n/Compose).


## Modo aleatorio por defecto, marcos anclados HD + canvas y desensamblaje bidireccional al hacer scroll — 2026-12-06

- **Solicitud:** establecer la versión aleatoria siempre por defecto sin botón separado de aleatorio (dejando solo botones individuales por tema donde al deseleccionar un tema fijado vuelva a elegirse otro al azar en cada entrada), elevar el realismo y definición gráfica de los marcos y animaciones, y lograr que al subir con el scroll los bloques ensamblados al bajar se desensamblen en sentido inverso al estilo Apple / animejs.com.
- **Herramienta:** edición local de `UI/web/` (`frames.js`, `frames.css`, `styles.css`, `categorias.js`, `main.js`, HTMLs); `node --check`, auditoría JS estática, `unittest` y sonda HTTP en vivo con `uvicorn`.
- **Aportación de la IA:**
  - Eliminación del botón `↻ Aleatorio` y gestión de `pinnedSub` en `categorias.js` + `sessionStorage('fe_arrival_sub')` desde `main.js`: entrar sin `?sub=`, cambiar de categoría o deseleccionar un subtema fijado restablece el modo aleatorio en cada entrada sin fijar `&sub=` en la URL.
  - Sustitución del SVG estirado por rieles laterales y marquesina superior con `preserveAspectRatio` anclado (`xMinYMid slice`, `xMaxYMid slice`, `xMidYMin slice`), `<linearGradient>`, filtros `feGaussianBlur` y `<canvas class="ambient-canvas">` HiDPI en los bordes.
  - Líneas de tiempo `createTimeline({ autoplay: onScroll(...) })` sobre hero, encabezados de sección, tarjetas 3D (`rotateX`, imagen, textos internos con `stagger`) y pie de página que se ensamblan al bajar y se desensamblan en reversa al subir.
- **Verificaciones ejecutadas y resultados:** `node --check` en los 5 JS (`0`), auditoría JS (`0` patrones inseguros), `python -m unittest discover -s UI/api/tests -v` (`7` pruebas `OK` en `3.517 s`), sonda HTTP en vivo sobre `uvicorn` (`13` rutas públicas `200` con `?v=20261206-hdscroll`, `ambient-canvas`/`createTimeline` presentes y `11` rutas sensibles en `404`).
- **Revisión humana:** pendiente de inspección visual en navegador/dispositivo físico.


## Corrección de transición única entre páginas y verificación completa de los 12 webhooks — 2026-12-06

- **Solicitud:** evitar que la transición desde el inicio parezca ejecutarse dos veces al migrar de página (unificando salida y entrada acorde al tema destino, incluso en categorías aleatorias), y validar con pruebas automatizadas los 12 webhooks de `UI/api/webhooks.json` para que baste pegar los endpoints correspondientes.
- **Herramienta:** edición local de `UI/web/frames.js`, `categorias.js`, HTMLs, `UI/api/n8n_client.py`, `main.py` y `tests/test_api.py`; verificación con `py_compile`, `node --check`, auditoría JS, `unittest` (`httpx.MockTransport`) y sonda HTTP en vivo sobre `uvicorn`.
- **Aportación de la IA:**
  - Sustitución de la transición doble en navegación por cortina dividida (`playTransitionExit` en origen + `playTransitionReveal` en destino) y soporte `data-transition="random"` coordinando `fe_arrival_cat` / `fe_arrival_sub` con `categorias.js`.
  - Cableado de los webhooks restantes `chat_historial` (`GET /api/conversations`, `GET /api/conversations/{id}`) y `ticket_correo` (encadenado en `POST /api/orders` cuando `ticket_enviado=false` y vía `POST /api/orders/{pedido_id}/ticket`).
  - Prueba integral `test_all_twelve_webhooks_dispatch_from_webhooks_json` cargando las 12 URLs desde JSON mediante `load_settings()` y verificando despacho, cabecera `X-Webhook-Secret`, ausencia de claves planas y actualización de stock solo tras confirmación del ticket.
- **Verificaciones ejecutadas y resultados:** `py_compile` y `node --check` sin errores (`0` patrones JS inseguros; `0` claves faltantes en `WEBHOOK_KEYS`); `python -m unittest discover -s UI/api/tests -v` con `8` pruebas `OK` en `4.488 s`; sonda HTTP en vivo (`13` públicas `200` con `?v=20261206-transfix`, `11` sensibles `404`).
- **Revisión humana:** pendiente (ingresar los endpoints reales de n8n en `UI/api/webhooks.json` y probar en navegador).


## Catálogo dinámico por n8n, precios reales, descuento progresivo por set, mapa de entrega y contacto vinculado — 2026-12-06

- **Solicitud:** integrar precios reales e información de sets desde `Imagenes/Pagina/Precios/`, habilitar altas, ajustes y bajas (`stock = -1`) desde n8n vía API interna con guardado de imagen en `assets/productos/`, enrutar categorías desconocidas a `Novedades`, y reorganizar el detalle del producto en secuencia vertical apilada con modalidad individual/set completo, contacto vinculado automáticamente cuando hay sesión activa (o editable para invitado), mapa interactivo de coordenadas y detalles opcionales de dirección en PostgreSQL, FastAPI y web.
- **Herramienta:** edición local de `base_datos/`, `UI/api/`, `UI/web/` y `.gitignore`; verificación real contra PostgreSQL 18.1 (`base_datos/tests/verificar.py`), `py_compile`, `node --check`, auditoría JS estática, `unittest` (`TestClient` + `httpx.MockTransport`) y sonda HTTP en vivo sobre `uvicorn`.
- **Aportación de la IA:**
  - Actualización de `base_datos/01_esquema.sql`, `02_operaciones.sql`, `03_consultas_n8n.sql` y creación de `04_seed_catalogo.sql` con precios reales en `CRC`, sets, `calcular_precio_item()`, `upsert_producto()`, `remover_producto()`, `telefono_cliente`, `latitud`/`longitud` y regla de stock en 3 estados (`>0`, `0`, `<= -1`).
  - Creación de `UI/api/pricing.py` y ampliación de `UI/api/catalog_data.py`, `database.py`, `schemas.py`, `security.py`, `main.py` y `serve.py` con endpoints internos protegidos por `X-Webhook-Secret` (`POST /api/internal/products`, `PATCH /api/internal/products/{id}/stock`, `DELETE /api/internal/products/{id}`), teléfono de cuenta en registro/sesión/pedidos y despacho completo hacia `pedido_compra`/`ticket_correo`.
  - Creación de `UI/web/map-picker.js`, ampliación de `UI/web/catalog-data.js`, `styles.css`, `index.html`, `categorias.html`, `asistente.html`, `main.js`, `categorias.js` y `asistente.js` con modal apilado verticalmente, cálculo progresivo en vivo, datos vinculados al usuario autenticado y exclusión de cargas dinámicas en `.gitignore` (`UI/web/assets/productos/*` conservando `.gitkeep`).
- **Archivos afectados:** `base_datos/01_esquema.sql`, `02_operaciones.sql`, `03_consultas_n8n.sql`, `04_seed_catalogo.sql`, `base_datos/tests/regresion.sql`, `base_datos/tests/verificar.py`, `base_datos/README.md`, `base_datos/Specs.md`, `.gitignore`, `UI/web/assets/productos/.gitkeep`, `UI/api/pricing.py`, `catalog_data.py`, `database.py`, `security.py`, `schemas.py`, `main.py`, `tests/test_api.py`, `UI/api/README.md`, `UI/web/serve.py`, `map-picker.js`, `catalog-data.js`, `styles.css`, `index.html`, `categorias.html`, `asistente.html`, `main.js`, `categorias.js`, `asistente.js`, `UI/web/README.md` y este registro.
- **Verificaciones ejecutadas y resultados:**
  - `python base_datos/tests/verificar.py --pg-bin "C:\Program Files\PostgreSQL\18\bin"`: código `0` (`Regresion SQL completada`, 11 consultas parametrizadas, precios por set, coordenadas, remoción y permisos del rol n8n).
  - `python -m py_compile` en 11 archivos `.py` y `node --check` en 6 archivos `.js`: salida `0`; auditoría JS estática: `0` coincidencias inseguras.
  - `python -m unittest discover -s UI/api/tests -v`: `9` pruebas `OK` en `3.887 s`.
  - Sonda HTTP en vivo sobre `uvicorn UI.api.main:app` (`127.0.0.1:8011`): `SMOKE_OK 12`, `/map-picker.js` en `200`, precios reales en `/api/catalog`, rechazo `401`/`503` sin secreto en `/api/internal/products`, rutas sensibles en `404` y `UI/web/assets/productos/` limpio solo con `.gitkeep`.
- **Revisión humana:** pendiente (configurar `N8N_WEBHOOK_SECRET`, endpoints reales en `UI/api/webhooks.json` y probar en navegador/dispositivo).


## Revisión, correcciones y verificación en Docker Desktop del servicio `web` — 2026-12-06

- **Solicitud:** revisar los recursos indicados de la entrega Docker (`DOCKER.md`, `Dockerfile.web`, `.dockerignore`, `docker-compose.yml`, `.env.web.example`, `run.py`, `Specs.md`), corregir desviaciones y verificar en Docker Desktop.
- **Correcciones realizadas:**
  - Corregido `FE_ALLOWED_ORIGINS` en [N8N-Compose/.env.web.example](N8N-Compose/.env.web.example), `N8N-Compose/.env.web` y [UI/DOCKER.md](UI/DOCKER.md) a `http://localhost:8000` (Compose no interpola `${...}` dentro de archivos `env_file:`).
  - Corregido `hydrateAuthUser()` en [UI/web/catalog-data.js](UI/web/catalog-data.js) para leer `data.user.email` desde `GET /api/auth/me` (la API devuelve `{"user": ...}` sin campo `authenticated`).
  - Eliminadas afirmaciones obsoletas sobre ausencia de API/endpoints en [UI/api/Specs.md](UI/api/Specs.md) y [UI/web/Specs.md](UI/web/Specs.md), y añadidos enlaces e instrucciones Docker en [README.md](README.md), [UI/api/README.md](UI/api/README.md) y [UI/web/README.md](UI/web/README.md).
  - Añadidas 4 pruebas unitarias en [UI/api/tests/test_run.py](UI/api/tests/test_run.py) para `parse_reload()`, `WEB_RELOAD`, `--reload` / `--no-reload` y `FORWARDED_ALLOW_IPS`.
- **Verificaciones ejecutadas y resultados:**
  - `python -m unittest discover -s UI/api/tests -v`: `13` pruebas `OK`.
  - Docker Desktop `29.9.3`: `docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml config --quiet` (código `0`), `build web` (`fe-anime-web:local`), `up -d --no-deps web` (`n8n-compose-web-1` `healthy` incluso con `n8n` apagado), `FE_ALLOWED_ORIGINS=http://localhost:8000` verificado en el contenedor, rutas públicas en `200`, rutas sensibles en `404`, persistencia tras `--force-recreate web` en `UI/api/.data/`, edición estática instantánea en `../UI:/app/UI`, `StatReload` con `WEB_RELOAD=true` y desactivado con `WEB_RELOAD=false`.
- **Revisión humana:** pendiente comprobar cookies `Secure` sobre `http://localhost:8000` en el navegador y completar dominio HTTPS + `FORWARDED_ALLOW_IPS` para `cloudflared` al publicar.


## Afinado y limpieza de elementos heredados — 2026-12-06

- **Solicitud:** afinar el proyecto y eliminar archivos, variables de entorno, estilos, símbolos y textos obsoletos heredados de versiones anteriores (`serve.py`, `UI/api/.env.example`, `N8N_CHAT_WEBHOOK_URL`, `n8n_webhook_configured`, `event_type`, `.order-row`, iconos SVG sin uso y precios ficticios antiguos).
- **Cambios aplicados:**
  - Eliminados `UI/web/serve.py`, `UI/api/.env.example` y bytecodes huérfanos (`serve.cpython-311.pyc`, `multipart.cpython-311.pyc`).
  - Limpiado `N8N_CHAT_WEBHOOK_URL` / `n8n_chat_webhook_url` de [UI/api/config.py](UI/api/config.py), [N8N-Compose/.env.web.example](N8N-Compose/.env.web.example) y `N8N-Compose/.env.web`; unificado `webhooks_configured` en `UI/api/main.py` y `UI/web/asistente.js`; retirado `event_type` de `UI/api/n8n_client.py`.
  - Retirados `.order-row` de `UI/web/styles.css`, `#icon-chat` / `#icon-expand` y nota obsoleta de precios por confirmar en `UI/web/index.html`, además de los precios ficticios `39900` en `UI/api/tests/test_api.py` y `UI/api/README.md`.
  - Sincronizados `AGENTS.md`, `README.md`, `UI/api/README.md`, `UI/web/README.md`, `UI/api/Specs.md` y `UI/web/Specs.md` con la arquitectura actual unificada (`UI/api/run.py` + Docker `web`).
- **Verificaciones ejecutadas tras la limpieza:** `py_compile`, `node --check`, auditoría de patrones heredados (`0` ocurrencias restantes), `python -m unittest discover -s UI/api/tests -v` (`13` pruebas `OK`), recreación de `web` en Docker Desktop (`healthy` + rutas `200`/`404`), verificación de enlaces Markdown (`LINKS_OK 7`) y `git diff --check`.


## Cierre de cabos sueltos de código, UI, pruebas por webhook y proxy — 2026-12-07

- **Solicitud:** resolver todos los cabos sueltos propios del proyecto tras probar los 12 webhooks configurados en `UI/api/webhooks.json`, dejando únicamente los ajustes internos de flujos en n8n para el desarrollador.
- **Cambios aplicados:**
  - Desempaquetado automático de respuestas `{"respuesta": {...}}` en [UI/api/n8n_client.py](UI/api/n8n_client.py) y normalización de `pedidos` + propagación limpia de `message`/`mensaje` en [UI/api/main.py](UI/api/main.py).
  - Refresco de existencias en vivo (`POST /api/inventory/check` → `cantidad_producto`) al abrir la ficha del producto en [UI/web/catalog-data.js](UI/web/catalog-data.js) y panel **Mis pedidos y calendario de entrega** (`GET /api/orders` + `POST /api/orders/{id}/calendar`) dentro del espacio autenticado en [UI/web/asistente.js](UI/web/asistente.js) + [styles.css](UI/web/styles.css), con `?v=20261207-final`.
  - Adición de `FORWARDED_ALLOW_IPS=127.0.0.1,172.28.0.250` en `N8N-Compose/.env.web` para confiar en las cabeceras de `cloudflared-tunnel`.
  - Incorporación de [UI/api/tests/webhook_contracts.py](UI/api/tests/webhook_contracts.py) y [UI/api/tests/test_n8n_webhooks_live.py](UI/api/tests/test_n8n_webhooks_live.py) (12 pruebas opt-in por webhook vía `FE_RUN_LIVE_N8N_TESTS=1`), además de ampliar [test_api.py](UI/api/tests/test_api.py) para validar los 12 payloads salientes y el desempaquetado `{"respuesta": ...}`.
- **Verificaciones ejecutadas:** `py_compile`, `node --check`, auditoría JS segura (`0`), `python -m unittest discover -s UI/api/tests -v`, recreación de `web` en Docker (`healthy`, `FORWARDED_ALLOW_IPS`, `POST /api/inventory/check` regresando `source: "n8n"` con stock real desde Postgres, HTML `?v=20261207-final` y rutas sensibles `404`), `LINKS_OK` y `git diff --check`.


## Rediseño de chat tipo IA y captura multimedia dual (archivo o cámara/micrófono) — 2026-12-07

- **Solicitud:** estilizar la sección del asistente como un chat moderno de IA con **un solo espacio de texto para consultas**, permitir elegir por adjunto entre **archivo** o **captura/grabación en el momento** (cámara/micrófono) respetando topes estrictos de **1 imagen por mensaje**, **audio máx. 2 min (120 s)** y **video máx. 1 min (60 s)**, manteniendo el **historial lateral con opción de ocultarlo/mostrarlo**.
- **Cambios aplicados:**
  - [UI/web/media-capture.js](UI/web/media-capture.js) (nuevo): módulo `window.FEMediaCapture` (`getUserMedia` + `MediaRecorder` + `<canvas>` medidor/captura) con topes `audioSeconds: 120` y `videoSeconds: 60` con cierre automático de pistas y respaldo directo a selector de archivo cuando falten permisos o hardware.
  - [UI/web/asistente.html](UI/web/asistente.html) y [UI/web/asistente.js](UI/web/asistente.js): interfaz estilo chat de IA bajo Índigo Aizome (`#chat-root` oculto y vacío antes de iniciar sesión), barra lateral ocultable (`#toggle-sidebar-btn`: `Ocultar historial` / `Mostrar historial`), pantalla inicial con sugerencias interactivas, hilo central `.ai-thread` con avatars, indicador `.ai-typing` y botón copiar, **único compositor `#chat-input`** con menú `+` dual (**Desde archivo** vs. **Generar en el momento**), bloqueo UI de 2.ª imagen y modales secundarios `#media-capture-dialog` / `#assistant-tool-dialog` (`Solicitud al operador` y `Mis pedidos y entregas`).
  - [UI/web/styles.css](UI/web/styles.css): estilos responsivos del layout `.chat-shell` / `.is-sidebar-hidden`, burbujas IA, menú `+`, previsualizaciones `.ai-thumb-chip`, diálogos modales y compatibilidad con movimiento reducido.
  - [UI/api/security.py](UI/api/security.py) y [UI/api/main.py](UI/api/main.py): actualización de `Permissions-Policy` a `"camera=(self), microphone=(self), geolocation=(self)"`, publicación segura de `/media-capture.js` en `allowed_web_files` y bloqueo en servidor (`HTTP 400`) al intentar enviar más de una imagen por mensaje.
  - [UI/api/tests/test_api.py](UI/api/tests/test_api.py), [UI/web/README.md](UI/web/README.md) y [UI/api/README.md](UI/api/README.md): pruebas para `Permissions-Policy`, `/media-capture.js`, rechazo de 2 imágenes (`400`), aceptación WebM `MediaRecorder` (`audio/webm` + `video/webm`) y documentación sincronizada.
- **Revisión humana:** verificar en el navegador sobre `http://localhost:8000/asistente.html` los permisos interactivos de cámara y micrófono (las pruebas automatizadas cubren la API HTTP y la validación binaria WebM sin hardware real).

### Refinamiento visual limpio, sugerencias de dominio y prompt del agente con `sentimiento` — 2026-12-07

- **Solicitud:** estilizar el chat hacia un diseño minimalista más limpio manteniendo la paleta **Índigo Aizome y Plata Lunar**, añadir sugerencias de inicio de conversación enfocadas en **pedidos, compras, entregas, mercadería y reclamos**, restringir el alcance del agente en n8n con personalidad cercana pero firme ante insistencia o mal trato, y exponer la variable de salida `sentimiento`.
- **Cambios aplicados:**
  - [UI/web/asistente.html](UI/web/asistente.html), [UI/web/styles.css](UI/web/styles.css) y [UI/web/asistente.js](UI/web/asistente.js): renovación a `?v=20261207-clean`, barra lateral minimalista con accesos planos (**Mis pedidos y entregas**, **Solicitud al operador**) encima de la lista de conversaciones, vista de bienvenida centrada con saludo personalizable, sugerencias verticales clicables del dominio y compositor inferior limpio con `+` y botón rápido de micrófono.
  - [UI/api/n8n_client.py](UI/api/n8n_client.py) y [UI/api/main.py](UI/api/main.py): desempaquetado de JSON estructurado (incluyendo bloques ```` ```json ```` en `output`) y extracción de la variable opcional `sentimiento` en la respuesta de `POST /api/conversations/{conversation_id}/messages`.
  - [UI/api/prompt_agente_n8n.md](UI/api/prompt_agente_n8n.md) (nuevo): *System Prompt*, esquema para *Structured Output Parser* y enrutamiento por `sentimiento` listos para copiar en n8n.
  - [UI/api/tests/test_api.py](UI/api/tests/test_api.py), [UI/web/README.md](UI/web/README.md) y [UI/api/README.md](UI/api/README.md): prueba `test_chat_sentiment_extraction_and_fenced_json_unwrapping` y documentación actualizada.

### Correcciones tras auditoría de usuario real en navegador — 2026-12-07

- **Correcciones en backend FastAPI ([UI/api/n8n_client.py](UI/api/n8n_client.py), [UI/api/main.py](UI/api/main.py)):**
  - Blindaje con `_safe_parse_json()` en `forward_chat_to_n8n` y `_post_json_webhook` para evitar `HTTP 500` cuando n8n devuelve `HTTP 200` con cuerpo vacío o JSON inválido (convirtiéndolo en `webhook_error` controlado y guardando el mensaje del cliente).
  - Nuevo endpoint `GET /api/auth/session` (`200`, `authenticated: false|true`) para evitar errores `401` en consola en visitantes anónimos sin alterar `GET /api/auth/me`.
- **Correcciones en web (`?v=20261207-fix` en [index.html](UI/web/index.html), [categorias.html](UI/web/categorias.html), [asistente.html](UI/web/asistente.html)):**
  - [UI/web/frames.js](UI/web/frames.js) y [UI/web/categorias.js](UI/web/categorias.js): limpieza ordenada de `scrollObs.revert()` antes de `tl.revert()` (eliminando `e.pause is not a function` en Anime.js 4.2.2) y respaldo por temporizador/target pendiente en `playTransition` para cambios rápidos de subtema (ej. `One Piece` → `Tormenta`).
  - [UI/web/asistente.js](UI/web/asistente.js) y [UI/web/media-capture.js](UI/web/media-capture.js): manejo de `404` y limpieza de formulario + retorno a pestaña `Iniciar sesión` al cerrar sesión; botones inmediatos `Elegir archivo en su lugar` y `Cancelar` en `#media-capture-dialog`.
  - [UI/web/catalog-data.js](UI/web/catalog-data.js) y [UI/web/styles.css](UI/web/styles.css): ocultamiento de `Novedades` sin productos hasta que existan altas dinámicas, textos orientados al cliente final, botón hamburguesa oculto en escritorio, cabecera móvil `390px` sin superposición, fondo opaco en barra lateral/menú `+`, botón cerrar fijo al hacer scroll en `#piece-dialog` y espaciado claro antes de `© OpenStreetMap`.

### Auditoría en vivo (navegador real + flujos n8n) y correcciones mínimas — 2026-12-07

- **Alcance:** verificación interactiva como usuario real sobre `http://localhost:8000` (escritorio `1280×800` y móvil `390×844`) y revisión/ajuste mínimo de los flujos en `http://localhost:5678`, sin ejecutar pruebas unitarias simuladas.
- **Hallazgos de contratos, expresiones y UX:**
  - [UI/api/main.py](UI/api/main.py): `register()` y `password_reset_confirm()` enviaban `client_hash` (`150000` iteraciones) en lugar de `pw_hash`/`new_hash` (`310000` iteraciones) hacia `auth_registro` y `auth_recuperar_clave`, provocando fallos en PostgreSQL (`clientes_password_hash_check`) y fallos en cascada de clave foránea en `solicitud_operador` / `pedido_compra`.
  - [UI/web/catalog-data.js](UI/web/catalog-data.js): el formulario de compra leía `coords.lat`/`coords.lng` en lugar de `coords.latitud`/`coords.longitud` devueltos por [UI/web/map-picker.js](UI/web/map-picker.js), no reiniciaba `dialog.scrollTop = 0` al abrir `#piece-dialog`, mostraba texto interno (`N8N`) y no refrescaba `/api/inventory/check` inmediatamente después de confirmar una compra (cuando `ticket_correo` devolvía la instantánea MVCC previa al decremento en su CTE).
  - [UI/web/styles.css](UI/web/styles.css): en móvil (`<= 1020px`), `.dialog-close` permanecía `sticky` sobre los campos del formulario al hacer scroll dentro de `#piece-dialog`.
  - Flujos n8n (correcciones mínimas sin alterar estructura): en `chat_bot` se definió el esquema JSON con `items` en `sources` (`Structured Output Parser`), se seleccionó `GPT-4.1-MINI` en `Analyze image`, se corrigieron las expresiones `$json.content.parts[0].text` heredadas de Gemini en `Edit Fields1/2/3`, se vinculó `$1::UUID` en `consultar_mis_pedidos`, se alineó `Session ID` (`user_id:conversation_id`) en `Postgres Chat Memory` y se corrigió `Respond to Webhook` (`{{ JSON.stringify($json) }}` sin espacios iniciales); en `ticket_correo` se vinculó `$1::UUID` en el primer SQL y la respuesta de `Omitir Envio`; en `auth_registro` se desconectó el cable paralelo vacío y se apuntó `Respond to Webhook` a `$('Execute a SQL query').item.json.respuesta`; en `chat_historial` se publicó el estado limpio del `Switch`.
- **Verificaciones ejecutadas en vivo (usuario real en navegador, `0` errores de consola):**
  - Navegación en `index.html`, `categorias.html` y `asistente.html` (carrusel, 7 categorías/subtemáticas, marcos ambientales, scroll bidireccional, `Reducir movimiento`, mapa OpenStreetMap y cálculo progresivo de sets).
  - Registro de cuenta sintética (`POST /api/auth/register` -> `201` + ejecución `#446` `Succeeded` en `auth_registro`), chat en texto y multimodal con imagen (`POST /api/conversations/.../messages` -> `200`, `webhook_status: "ok"`), gestión de conversaciones, solicitud al operador (`POST /api/conversations/.../requests` -> `201`, `email_notice_status: "enviado"`), compra confirmada con actualización inmediata de inventario en tarjeta y modal (`POST /api/orders` + `POST /api/inventory/check` -> `42` → `41`) y agenda en Google Calendar (`POST /api/orders/.../calendar` -> `200`, `sincronizado: true`).
  - Vista móvil `390×844` verificada tras `?v=20261207-fix3`: apertura desde `+`, `scrollTop === 0` al reabrir y `0` solapamientos del botón cerrar.
- **Limitaciones y pendientes recomendados al desarrollador:** `chat_bot` sigue sin analizador activo de video (`Analyze video` desactivado en n8n), `ticket_correo` lee `catalogo_productos` dentro del mismo CTE `WITH conf` de `confirmar_ticket()` (instantánea MVCC previa al decremento), `auth_login` en n8n consulta solo por correo sin validar hash en Postgres y `UI/api/tests/test_api.py` requerirá ajustar la aserción de iteraciones (`310000`) de `auth_registro` si se vuelven a correr pruebas automatizadas.
