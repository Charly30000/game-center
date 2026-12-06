# Operación

## Uso diario

Ejecutar los comandos desde la raíz del proyecto. Abre `http://localhost:8181` con el mapeo Docker predeterminado o `http://localhost:3000` con Node.js local. Los demás dispositivos usan la dirección LAN del QR. [Configuración de la conexión](connection.md).

| Sistema | Docker | Node.js en primer plano |
| --- | --- | --- |
| Windows | `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1 -Local` |
| Linux | `sh ./scripts/start.sh` | `sh ./scripts/start.sh --local` |

Para el arranque local, preparar antes las dependencias y los recursos con `npm ci` y `npm run prepare:assets`. En Linux, los scripts usan `ip` (iproute2) para detectar la dirección local. `npm start` también inicia el centro con la URL pública indicada en el entorno si se necesita.

Con Docker, el script construye primero la imagen y luego recrea únicamente el servicio `center`. Usa `docker compose ps` y `docker compose logs --tail 100` para comprobar el estado. Para apagar, usa `docker compose down` o Ctrl+C en modo local. Reiniciar o apagar termina todas las partidas de esa instancia. Las pantallas abiertas pueden reconectar y arrancar de nuevo un juego tras un reinicio.

### Migrar desde 1.x

Ejecuta el script de actualización cuando se puedan perder las partidas. Una vez que el centro 2.0 esté en funcionamiento, consulta los contenedores de juego de la versión anterior con `docker ps -a --filter label=app.gamecenter.owner=gamecenter-local`. Si se usó otro prefijo, filtra por el valor de propietario correspondiente. Retira con `docker rm -f <id>` los contenedores de juego identificados. Esta limpieza se hace una sola vez, después de reemplazar el centro anterior, para que este ya no pueda recrearlos.

## Pruebas

```sh
docker compose build
docker run --rm --init --network none gamecenter-runtime:local npm test
docker build -f tests/browser/Dockerfile -t gamecenter-browser-tests:local .
docker build -f tests/browser/runtime.Dockerfile -t gamecenter-runtime-browser:local .
docker run --rm --init --network none --shm-size=1g gamecenter-runtime-browser:local
```

La última comprobación abre el catálogo real en Chromium y WebKit. Usa móviles y TV simulados para comprobar el cupo, el inicio, la recuperación y el cierre en los cinco juegos. Las pruebas se ejecutan en instancias temporales. Véanse también las guías de [Bingo](../games/bingo/docs/operations.md), [Dominó](../games/domino/docs/operations.md), [4 Colors](../games/four-colors/docs/operations.md), [Parchís](../games/parchis/docs/operations.md) e [Imperio Urbano](../games/imperio-urbano/docs/operations.md).

## Configuración

| Variable | Predeterminado | Función |
| --- | --- | --- |
| `GAMECENTER_URL` | Sin configurar | URL pública fija del QR. Tiene prioridad sobre la detección automática. |
| `PORT` | 3000 | Puerto de escucha del centro. En Docker, el puerto público se configura en `ports` de `compose.yaml`. |
| `GAME_IDLE_MS` | 14400000 (4 horas) | Intervalo sin conexiones tras el que se retira el proceso del juego. Compose lo fija en cuatro horas. |
| `ROOM_IDLE_MS` | 3600000 (1 hora) | Intervalo sin jugadores humanos conectados tras el que caduca cada sala. Compose lo fija en una hora. |
| `GAME_GC_INTERVAL_MS` | 60000 | Frecuencia de retirada de procesos. |

Para dar dos horas a las salas en Docker, cambia el valor de `ROOM_IDLE_MS` a `"7200000"` en `compose.yaml` y recrea el servicio `center` con el arranque habitual. En modo local, la variable se lee del entorno del proceso. El valor debe ser un entero positivo en milisegundos. Si falta o es inválido, se usa una hora.

Los puertos internos se asignan al arrancar cada juego y escuchan en `127.0.0.1`. Las TV y los visitantes mantienen el proceso activo, pero el plazo de la sala cuenta únicamente la ausencia de jugadores humanos. El cupo sigue contando las plazas de sesiones recuperables.

## Diagnóstico

- Si el catálogo abre pero falla un juego, revisa los mensajes del centro en la terminal o en `docker compose logs center`.
- Si el móvil no conecta, comprueba la IP, la Wi-Fi y el permiso del puerto que muestra el QR en el cortafuegos de la red privada.
- Si la televisión va lenta, desactiva los efectos antes de iniciar la partida.
- Para instalar la PWA desde otros dispositivos puede ser necesario servir el centro mediante HTTPS con un certificado de confianza.
