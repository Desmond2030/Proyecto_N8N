# Sitio completo con Docker Compose

El servicio `web` ejecuta FastAPI, las páginas y el chat en el mismo origen. Usa una imagen local `fe-anime-web:local`, construida desde [Dockerfile.web](Dockerfile.web) con Python 3.11 y las versiones fijadas en [api/requirements.txt](api/requirements.txt). La imagen necesita el montaje de `UI/` definido por Compose para acceder al código; no es una imagen autónoma de distribución.

## Preparación

Requiere Docker Desktop con motor Linux iniciado y Docker Compose. Ejecuta los comandos desde la raíz del repositorio. Conserva el nombre de proyecto de tu instalación: si originalmente usaste `-p NOMBRE`, añade esa misma opción a todos los comandos. No se fija un nombre nuevo en el archivo Compose.

Los servicios existentes siguen utilizando `.env.postgres`, `.env.redis`, `.env.n8n` y `.env.cloudflare` dentro de `N8N-Compose/`. No se alteran sus valores. El nuevo servicio utiliza `.env.web`; para un clon que todavía no lo tenga:

```powershell
if (-not (Test-Path -LiteralPath 'N8N-Compose/.env.web')) {
    Copy-Item -LiteralPath 'N8N-Compose/.env.web.example' -Destination 'N8N-Compose/.env.web'
}
```

Completa los secretos y las URLs de flujos necesarios. La plantilla no contiene credenciales. `.env.web` está excluido de Git; `.env.web.example` sí se puede versionar. El dominio público puede quedar pendiente y no impide el arranque local.

## Configuración

| Variable | Uso |
| --- | --- |
| `WEB_HOST_PORT=8000` | Puerto publicado solo en `127.0.0.1` del host. |
| `WEB_RELOAD=true` | Recarga Python al guardar; usa `false` para publicación estable. |
| `FE_ALLOWED_ORIGINS` | Incluye `http://localhost:8000` (ajusta el puerto manualmente si cambias `WEB_HOST_PORT`); agrega el origen HTTPS público cuando lo definas. |
| `FE_COOKIE_SECURE=true` | Cookies seguras. Usa `localhost` como dirección local; comprobar compatibilidad del navegador antes de publicar. |
| `FE_DATA_DIR` | `/app/UI/api/.data`, con SQLite, secreto de sesión y adjuntos. |
| `FE_WEBHOOKS_FILE` | `/app/UI/api/webhooks.json`, con las 12 URLs de n8n. |
| `FE_SESSION_SECRET` | Vacío conserva o genera el secreto persistente en `.data/.session_secret`. No cambiarlo entre reinicios si deseas conservar sesiones. |
| `N8N_WEBHOOK_SECRET` | Secreto compartido que debes configurar igual en los flujos de n8n y la API cuando se utilice. |
| `N8N_TIMEOUT_SECONDS` | Tiempo de espera de la integración; 30 segundos por defecto. |
| `FORWARDED_ALLOW_IPS` | Proxies cuyas cabeceras acepta Uvicorn; completar con la IP verificada de `cloudflared` antes de publicar. |

Los límites de archivos y las opciones de documentación/recuperación de contraseñas se definen también en `.env.web`. `FE_ENABLE_API_DOCS` y `FE_LOCAL_DEV_RESET_PREVIEW` permanecen en `false`.

`env_file: .env.web` pasa variables al contenedor. La opción de CLI `--env-file N8N-Compose/.env.web` resuelve además las referencias `${...}` del archivo Compose, como el puerto. Mantén esa opción en los comandos para que ambos usen el mismo archivo. El entorno del shell puede prevalecer sobre variables de interpolación; evita exportar valores `WEB_*` diferentes accidentalmente.

La API mantiene su carga local de `UI/api/.env` con `override=False`: las variables declaradas en `.env.web` prevalecen en el contenedor. El arranque lee `WEB_RELOAD` del entorno del proceso; sin definirlo, `python UI/api/run.py` conserva la recarga desactivada. También admite `--reload` y `--no-reload`, que prevalecen sobre esa variable.

## Agregar web al proyecto existente

```powershell
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml config --quiet
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml build web
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml up -d --no-deps web
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml ps web
```

`config --quiet` valida sin imprimir secretos; `build web` prepara la imagen; `up -d --no-deps web` crea o actualiza únicamente el servicio web en segundo plano; `ps web` muestra su estado. Abrir [http://localhost:8000](http://localhost:8000), ajustando el puerto si lo cambiaste. El healthcheck consulta `/api/health` dentro del contenedor. No certifica conectividad con n8n ni el funcionamiento de todos sus flujos.

El servicio puede iniciar sin n8n. Las funciones que llaman a webhooks requieren que n8n y sus flujos estén disponibles. Para observar el arranque:

```powershell
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml logs --tail 50 web
```

## Bajar y levantar todo el proyecto

Para levantar todos los servicios, tanto desde cero como después de haberlos bajado:

```powershell
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml up -d --build
```

Si quieres detener y eliminar primero los contenedores del proyecto:

```powershell
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml down
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml up -d --build
```

Durante ese intervalo se detienen todos los servicios. Las carpetas montadas `UI/`, `N8N_Vol/` y `PostgreSQL_Vol/` permanecen en el host. Redis conserva la configuración previa sin volumen persistente: sus datos no deben suponerse conservados al eliminar su contenedor. Estos comandos no borran las carpetas del host. Conserva también el mismo nombre de proyecto al reconstruir el conjunto.

## Cambios desde el IDE

El montaje de lectura y escritura `../UI:/app/UI` enlaza directamente el host con el contenedor. Las dependencias están en la imagen, fuera del montaje. `.dockerignore` solo permite enviar el manifiesto de dependencias y los archivos de construcción: no se copian `.env`, datos ni recursos privados a la imagen.

- **HTML, CSS y JavaScript:** guarda y refresca el navegador; no necesitas reconstruir. Si el navegador mantiene una copia antigua, recarga sin caché.
- **Python:** con `WEB_RELOAD=true`, Uvicorn vigila `UI/api/` mediante sondeo (`StatReload`) sobre archivos `.py`. Si creas un archivo `.py` nuevo desde cero, `StatReload` lo indexa en la primera pasada y recarga al detectar un guardado o cambio posterior de `mtime`. Una recarga puede interrumpir solicitudes en curso. No se instalan observadores adicionales.
- **Configuración de entorno:** cambia `.env.web` y recrea únicamente `web`; un simple `restart` no sustituye las variables del contenedor.
- **Dependencias o Dockerfile:** vuelve a ejecutar `build web` y `up -d --no-deps web`.
- **`webhooks.json`:** está montado, pero se carga al iniciar la API; reinicia `web` después de cambiarlo. No se vigilan archivos JSON.

Aplicar cambios de entorno, incluido activar/desactivar recarga:

```powershell
docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml up -d --no-deps --force-recreate web
```

Los datos guardados en `UI/api/.data` y las imágenes en `UI/web/assets/productos` sobreviven a esa recreación y están excluidos de Git. Comparte esas carpetas únicamente entre procesos que deban usar los mismos datos; evita ejecutar simultáneamente una segunda instancia local sobre los mismos archivos.

## n8n y Cloudflare

El nombre `localhost` dentro de `web` apunta al propio contenedor. Si una URL de [api/webhooks.json](api/webhooks.json) corresponde al n8n de este Compose, usa `http://n8n:5678/webhook/...`, conservando la ruta real del flujo. No se sustituyen automáticamente URLs ya configuradas. El secreto del túnel continúa exclusivamente en `.env.cloudflare`.

Cuando elijas el dominio:

1. Agrega `https://TU_DOMINIO` a `FE_ALLOWED_ORIGINS`, separado por coma del origen local. Conserva `FE_COOKIE_SECURE=true` y desactiva `WEB_RELOAD` para publicación estable.
2. En el túnel existente de Cloudflare, configura ese hostname con servicio `http://web:8000`. `cloudflared` y `web` comparten `n8n_net`. Mantén el Host público; no lo sustituyas por `web`. Modificar `.env.web` no crea la ruta del túnel.
3. Obtén la IP del conector en esa red mediante `docker inspect cloudflared-tunnel --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'` y agrégala a `FORWARDED_ALLOW_IPS`. No uses `*`. Si el conector tiene varias redes, inspecciona y selecciona únicamente la dirección de `n8n_net`.
4. Recrea `web` para aplicar el entorno. Repite la obtención de IP y la actualización si recreas `cloudflared`, pues su dirección puede cambiar; esto también aplica tras `down`/`up`.
5. Comprueba login, sesión, logout, CSRF, redirecciones HTTPS e IP del visitante a través del dominio. La confianza del proxy afecta a los límites de solicitudes por cliente.

Localhost y el dominio usan cookies independientes. Algunos navegadores admiten cookies `Secure` sobre HTTP localhost; esa excepción debe comprobarse en el navegador utilizado. Si no funciona, prepara HTTPS local o una configuración local separada, manteniendo cookies seguras para la publicación. No se declara compatibilidad universal con HTTP local ni con direcciones LAN.

## Estado de esta entrega — 2026-12-06

Verificado localmente sobre Docker Desktop `29.9.3`:

- **Configuración y entorno:** corregida la referencia literal de `FE_ALLOWED_ORIGINS` en `.env.web.example` y `.env.web` (`http://localhost:8000`); `docker compose --env-file N8N-Compose/.env.web -f N8N-Compose/docker-compose.yml config --quiet` validó con código `0` y dentro del contenedor `FE_ALLOWED_ORIGINS` resolvió exactamente a `http://localhost:8000`.
- **Construcción, salud y rutas:** `docker compose ... build web` construyó `fe-anime-web:local` y `up -d --no-deps web` dejó `n8n-compose-web-1` en estado `healthy` (incluso con `n8n` apagado). `GET /api/health`, `/`, `/categorias.html`, `/asistente.html`, `/map-picker.js` y `/api/catalog` (`12` figuras) respondieron `200`; `/api/docs`, `/api/openapi.json`, `/redoc`, `/webhooks.json`, `/UI/api/webhooks.json`, `/.env`, `/serve.py`, `/Specs.md`, `/README.md` y `/DOCKER.md` respondieron `404`.
- **Sesión, CSRF, persistencia y montaje:** el flujo sintético `/api/auth/salt` + `register` + `/api/auth/me` + `logout` + `login` tras `up -d --no-deps --force-recreate web` conservó los datos en `UI/api/.data/` y emitió cookies `HttpOnly`, `SameSite=lax` y `Secure` (registro sintético limpiado al finalizar). El montaje `../UI:/app/UI` reflejó cambios estáticos al instante sin reconstruir, activó `StatReload` con `WEB_RELOAD=true` y desactivó la recarga con `WEB_RELOAD=false`.
- **Pruebas unitarias:** `python -m unittest discover -s UI/api/tests -v` pasó con **13 pruebas activas `OK`** y **12 pruebas opt-in omitidas** (`test_n8n_webhooks_live.py`) cuando `FE_RUN_LIVE_N8N_TESTS` no está activo.

- **Proxy Cloudflare configurado localmente (2026-12-07):** `FORWARDED_ALLOW_IPS` en `.env.web` actualizado a `127.0.0.1,172.28.0.250` (IP verificada de `cloudflared-tunnel` en `n8n-compose_n8n_net`). Pendientes externos: ajustar los flujos de n8n que aún fallan o devuelven formato distinto, exportar sus JSON saneados al repositorio, comprobar cookies `Secure` en navegador y ajustar `WEB_RELOAD=false` para publicación continua.

Referencias: [interpolación de Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [configuración de Uvicorn](https://uvicorn.dev/settings/), [rutas de Cloudflare](https://developers.cloudflare.com/tunnel/concepts/routing/) y [cookies Secure](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#secure).
