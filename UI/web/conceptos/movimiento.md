# Movimiento conservado

Fecha: 2026-12-06. Especificación conceptual que sustituye los clips de estilos anteriores. Los tiempos son referencias de diseño, no resultados de rendimiento.

| Interacción | Comportamiento | Tiempo orientativo |
| --- | --- | --- |
| Entrada | Cabecera, texto, figura y acciones llegan por capas, sin rebote ni texto duplicado | Ajustar al prototipo |
| Scroll | Cada elemento responde a su posición; avanzar y retroceder por el mismo punto reproduce el mismo estado | Ligado al scroll, sin temporizador |
| Tarjeta → detalle | Expandir el contenedor de imagen y sustituir contenido mediante un desvanecimiento limpio | 550 ms |
| Detalle → tarjeta | Recoger el contenedor, restaurar selección, filtros, foco y scroll | 500 ms |
| Abrir panel contextual | Desplazamiento corto del panel y atenuación progresiva del fondo | 500 ms |
| Cerrar panel | Retirar el panel y recuperar la ficha sin saltos | 450 ms |
| Inicio ↔ chat | Arco plateado y halo lunar (Umbral lunar / índigo); llegada por capas y superficie estable | 550 ms |
| Cambio de categoría | Motivo del destino, breve y expresivo; termina al llegar | 450–650 ms |
| Marco ambiental por tema | Elemento estético continuo en esquinas/bordes, sin interacción (`pointer-events: none`); se detiene con movimiento reducido | Ciclo continuo suave |

El marco ambiental pertenece exclusivamente a la periferia del viewport (ramas movidas por el viento, llamas en esquinas inferiores, ondas o chispas según el tema) y nunca interfiere con controles, foco, lectura central ni con las transiciones entre páginas. En móvil, distinguir el panel contextual sobre una figura de la pantalla completa del asistente. Ambos comparten identidad, pero el panel conserva el movimiento de apertura/cierre y la pantalla usa el arco neutral al llegar desde Inicio.

Toda transición admite cancelación y regreso; no debe acumular capas, observadores ni colas de efectos. La navegación tiene prioridad sobre la decoración. Movimiento reducido elimina desplazamientos ornamentales y conserva el estado final legible. La app usará animaciones nativas de Flet; una integración web específica no demuestra compatibilidad con Android.

Verificar en implementación: cambios rápidos de destino, Atrás/Adelante, foco, teclado, áreas seguras, fallo de imágenes, fondo estable al escribir, pausa explícita del carrusel y ausencia de desbordamientos. Registrar modelo físico de Android de gama media y condiciones antes de medir. Las imágenes de concepto no sustituyen estas pruebas.
