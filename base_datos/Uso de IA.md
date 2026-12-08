# Registro de asistencia — base de datos

Fecha: 2026-12-06.

- **Solicitud:** generar DDL PostgreSQL con siete entidades y atributos exactos, UUID/pgcrypto, UTC, restricciones e índices, operaciones atómicas para n8n y un diagrama. Trasladar toda esta entrega a la carpeta raíz `base_datos/`, sin dejar referencias añadidas en la API.
- **Trabajo:** scripts 00–03, guía de integración, especificación y pruebas. Se retiraron las secciones temporales añadidas en la API y los enlaces añadidos en la documentación raíz. No se alteró código ejecutable de la aplicación ni configuración de servicios reales.
- **Herramientas:** lectura local, edición de archivos, documentación oficial PostgreSQL/n8n, Python estándar y binarios PostgreSQL 18.1 ya instalados. No se instalaron dependencias globales.
- **Verificación:** `python base_datos/tests/verificar.py --pg-bin 'C:\Program Files\PostgreSQL\18\bin'` completó con código 0: siete tablas, nueve consultas parametrizadas validadas con PREPARE, UTC, regresión SQL, preparación concurrente con misma clave, competencia por la última unidad, confirmaciones repetidas y permisos restringidos de n8n. La instancia temporal fue detenida y eliminada por el verificador. `git diff --check` no detectó errores; una comprobación explícita con Python revisó enlaces locales, bloques Markdown y espacios en archivos nuevos. `rg` y `Test-Path` confirmaron que no quedan la carpeta SQL ni las referencias añadidas en la API.
- **Incidencia resuelta:** el primer arranque quedó bloqueado en el entorno aislado de Windows; se autorizó la prueba temporal fuera del aislamiento. Se sustituyó la captura por pipes por archivos temporales para evitar bloqueos por handles heredados de procesos PostgreSQL.
- **Datos:** únicamente sintéticos en un clúster temporal, sin credenciales ni información de clientes; no se insertó catálogo comercial.
- **Límites:** PostgreSQL 17, SMTP, Telegram, Google Calendar, flujos n8n y conexión FastAPI reales pendientes. La base operativa del proyecto no fue creada ni modificada. No hay garantía de atomicidad entre SMTP y PostgreSQL ni de ausencia de correos duplicados. Los atributos derivados exigidos se documentan como redundancia controlada.
- **Revisión humana:** pendiente.
