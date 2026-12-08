# APP — Especificaciones de la app Android

Actualización: 2026-12-06. Área: `UI/app/`. Estado: dirección visual compartida y movimiento definidos; funciones móviles sin implementar.

## Propósito y límites

Construir la app Android de la tienda en Python con Flet. Esta carpeta contiene sus pantallas, componentes, navegación, estilos y recursos. El sitio web tiene código separado en [UI/web](../web/Specs.md); no se implementa desde esta carpeta. Ambos clientes consumirán la misma [API FastAPI](../api/Specs.md).

La APP presenta información y solicita operaciones a la [API](../api/Specs.md); los permisos efectivos, las reglas de negocio y las integraciones con n8n se resuelven en el servidor. Los roles «cliente» y «operador» describen usuarios previstos, pendientes de concretar con el desarrollador.

Aplican las [reglas compartidas y la ficha de refinamiento](../Specs.md). La dirección elegida para la base neutral es índigo aizome, pizarra nocturna, perla, plata lunar y líneas platino, con tipografía moderada, figuras protagonistas y espacios amplios. Los recursos comerciales actuales son los aportados por el desarrollador para F&E Anime Figures. El [concepto móvil vigente](conceptos/README.md) sustituye las alternativas anteriores con la paleta actualizada; sus figuras ilustrativas no fijan el catálogo real.

Se conservan la entrada por capas, el scroll en ambos sentidos, la expansión de tarjeta a detalle y el panel contextual del asistente, descritos en las [reglas de movimiento](../web/conceptos/movimiento.md). La app tendrá navegación inferior, categorías junto a búsqueda y acción principal accesible al pie. Estas decisiones refinan la presentación; no equivalen a funciones móviles implementadas.

**Refinamiento APP-01, APP-06, APP-07 y APP-09 — 2026-12-06:** como cliente, quiero reconocer la identidad del inicio y del asistente en web y app, para cambiar de sección sin perder orientación. Dado el inicio neutral, al abrir el chat se propone un arco plateado con halo lunar (`Umbral lunar / índigo`) de unos 550 ms y llegada por capas. Al volver, recuperar selección, pausa y scroll. Al mostrar una categoría temática, el marco ambiental animado se ubica estrictamente en las esquinas/bordes periféricos (`pointer-events: none`), respeta áreas seguras y no interfiere con controles ni teclado. Dada una conversación activa, mantener estable su superficie al escribir y reproducir medios; cambiar de tema no cambia de cuenta ni elimina mensajes. Con movimiento reducido, mostrar el destino y el marco sin desplazamientos ni animación continua. Validar en Flet y Android de gama media cuando se implemente; el render y el video conceptual no acreditan esa compatibilidad.

## Historias de usuario

### APP-01 — Explorar figuras

**Como cliente, quiero consultar las figuras disponibles y su información, para decidir qué producto comprar.**

- Dado un catálogo con datos, cuando lo consulte, entonces veré información legible de las figuras, su precio y la disponibilidad comunicada por la API.
- Dado un catálogo vacío o un fallo de consulta, cuando abra esa sección, entonces veré un estado comprensible sin confundir un error con falta de existencias.

**Presentación decidida:** búsqueda y categorías cercanas, tarjetas legibles y detalle con precio y acción principal al pie. **Por afinar:** campos y filtros reales, moneda, variantes y fuente comercial de precios. **Relacionada:** API-01.

### APP-02 — Gestionar clientes

**Como operador autorizado, quiero consultar y gestionar clientes con asistencia de agentes, para dar seguimiento a su atención.**

- Dada una operación permitida, cuando la solicite desde la interfaz, entonces veré su resultado o el estado pendiente devuelto por la API.
- Dada una denegación de acceso o una entrada inválida, cuando intente la operación, entonces recibiré una explicación sin mostrar datos restringidos.

**Por afinar:** operaciones disponibles, datos mínimos, roles y forma de presentar la asistencia del agente. **Relacionada:** API-02.

### APP-03 — Consultar y gestionar inventario

**Como operador autorizado, quiero visualizar existencias y solicitar sus ajustes, para mantener actualizado el inventario de figuras.**

- Dadas existencias disponibles, cuando consulte el inventario, entonces veré los valores informados por la API.
- Dado un ajuste solicitado, cuando el servidor responda, entonces veré el resultado confirmado o su rechazo; no se presentará como guardado antes de confirmarlo.

**Por afinar:** variantes, presentación del stock, operaciones permitidas y mensajes ante conflictos. **Relacionada:** API-03.

### APP-04 — Solicitar y consultar pedidos

**Como cliente, quiero solicitar un pedido y consultar su estado, para conocer el resultado de mi compra.**

- Dada una selección válida, cuando envíe la solicitud, entonces veré la referencia y el estado del pedido aceptado por la API.
- Dado un rechazo por disponibilidad, datos inválidos o un problema de conexión, cuando envíe la solicitud, entonces recibiré un mensaje útil sin una confirmación de compra falsa.

**Por afinar:** recorrido de compra, datos de entrega, estados, consulta posterior y eventual pago. No se presupone una pasarela. **Relacionada:** API-04.

### APP-05 — Visualizar pedidos en calendario

**Como operador autorizado, quiero consultar los pedidos en un calendario y solicitar cambios de fecha permitidos, para organizar su atención.**

- Dado un pedido con fecha, cuando consulte el calendario, entonces podré identificar el pedido y la fecha en la zona horaria acordada.
- Dada una solicitud de programación o cambio, cuando la API responda, entonces veré si quedó sincronizada, pendiente o fallida.

**Por afinar:** vista del calendario, acciones habilitadas, zona horaria y significado de cada fecha. **Relacionada:** API-05.

### APP-06 — Conversar con el chatbot

**Como cliente, quiero hacer preguntas sobre figuras y servicios en un chatbot, para obtener respuestas respaldadas por información de la tienda.**

- Dada una consulta con respaldo documental, cuando llegue la respuesta, entonces veré el texto y las referencias que proporcione la API.
- Dada una consulta sin evidencia o un fallo del servicio, cuando termine la solicitud, entonces veré la limitación correspondiente y podré seguir usando la interfaz.

**Presentación decidida:** panel contextual sobre la ficha, con cierre visible y fuente identificable; al cerrarlo se conserva la selección. **Por afinar:** historial, estados de espera, teclado y fuentes devueltas por la API. **Relacionada:** API-06.

### APP-07 — Navegar y comprender el estado de las operaciones

**Como usuario, quiero moverme entre las secciones y entender qué ocurre con mis solicitudes, para completar tareas sin perder el contexto.**

- Dada una navegación entre secciones, cuando cambie de vista, entonces veré el destino correcto y conservaré el estado que se acuerde para esa tarea.
- Dada una petición a la API, cuando esté pendiente, termine o falle, entonces distinguiré carga, éxito, ausencia de datos y error.

**Navegación decidida:** barra inferior móvil; regresar del detalle conserva filtros y posición del catálogo. **Por afinar:** destinos definitivos, estado compartido, reintentos y mensajes. **Relacionada:** API-07.

### APP-08 — Explorar una interfaz con movimiento armonioso

**Como usuario, quiero transiciones entre páginas y animaciones al desplazarme, para explorar la tienda de forma fluida y coherente.**

- Dado un cambio de página o scroll, cuando explore el contenido, entonces los efectos acompañarán la navegación sin bloquear controles, causar solapamientos ni ocultar información.
- Dada la alternativa de movimiento reducido, cuando la use, entonces podré acceder al mismo contenido y realizar las mismas acciones.

**Decisión:** usar animaciones de Flet para sus controles y Anime.js para componentes web visuales, según APP-11.

**Movimiento elegido:** entradas por capas y scroll escalonado, expansión a detalle de 550 ms y regreso de 500 ms; apertura/cierre del asistente de 500/450 ms. Son duraciones de referencia ajustables tras pruebas. Sin rebotes ni contenido duplicado. **Por afinar:** activación, interrupción por gestos y presupuesto de rendimiento. Validar en Android con alternativa de movimiento reducido. **Relacionada:** APP-11.

### APP-09 — Usar la app con comodidad en Android

**Como usuario de Android, quiero una interfaz legible y adaptable al teléfono o tableta, para explorar sin solapamientos ni controles fuera de alcance.**

- Dados tamaños de teléfono y tableta, textos largos o el teclado visible, cuando utilice las vistas, entonces el contenido no se amontonará ni se solapará y los controles seguirán accesibles.
- Dados los estados normales, de foco, error y deshabilitado, cuando lea o interactúe, entonces distinguiré texto, controles y fondo dentro de una paleta armoniosa.

**Decidido:** paleta oscura compartida con la web, áreas seguras y separación entre navegación, información y compra. **Por afinar:** tipografía final, contraste medido, foco, teclado, tamaños y versiones Android. Las verificaciones de `UI/web/` no validan esta app.

### APP-10 — Reproducir la interfaz

**Como desarrollador, quiero ejecutar y comprobar la APP con instrucciones y dependencias declaradas, para continuar su evolución sin archivos locales ocultos.**

- Dado un clon limpio con los prerrequisitos documentados, cuando siga los pasos de la etapa, entonces podré ejecutar la interfaz en los destinos declarados.
- Dados recursos visuales o dependencias nuevas, cuando revise la entrega, entonces encontraré su uso, procedencia y configuración sin secretos, cachés ni compilaciones versionadas.

**Por afinar:** versiones, comandos, recursos y empaquetado Android. No hay comandos de ejecución verificados en esta etapa documental.

### APP-11 — Explorar componentes visuales con Anime.js

**Como usuario de la app, quiero que los componentes visuales especiales conserven el estilo y movimiento de la web, para reconocer la misma tienda al cambiar de dispositivo.**

Flet mantiene navegación, formularios y controles nativos, con sus propias animaciones. Anime.js se reserva para componentes HTML/CSS/JavaScript concretos integrados mediante `flet-webview`; no anima directamente los controles Flet. La web lo utiliza de forma independiente en `UI/web/`.

- Dado un componente web elegido, cuando se integre en Android, entonces cargará recursos locales y la versión fijada de Anime.js sin depender de un CDN.
- Dado scroll, cambio de orientación, navegación Atrás o cierre, cuando cambie el contexto, entonces no habrá desplazamientos anidados problemáticos, pérdida de foco ni observadores activos abandonados.
- Dado movimiento reducido o fallo del componente, entonces seguirá disponible la información y una alternativa de interacción.
- Cualquier intercambio de eventos con Python se comprobará en Android; no se presupone compatibilidad por haber funcionado en el navegador.

**Pendiente:** elegir el primer componente, versiones Flet/flet-webview, puente de eventos, ciclo de vida y pruebas Android. No hay componente implementado ni dependencias móviles instaladas. **Relacionadas:** APP-08, APP-09 y APP-10.

## Decisiones y estado actual

El estilo oscuro elegido el 2026-12-05 se concreta con el inicio neutral y el chat el 2026-12-06. Se conserva una sola lámina móvil de inicio, detalle y asistente; las variantes y clips anteriores se retiran y sus reglas de movimiento quedan documentadas. Las categorías, los estados de error y el teclado requieren desarrollo posterior.

La etapa ejecutable autorizada es solo el inicio de [WEB](../web/Specs.md). La app y la API compartida siguen pendientes. Al activar una historia móvil se precisarán sus contratos, datos y comprobaciones; las imágenes, los clips o una prueba web no bastan para marcarla verificada.
