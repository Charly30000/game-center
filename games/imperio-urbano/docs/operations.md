# Operación y reproducción

El centro publica el único puerto del sistema. Imperio Urbano arranca bajo demanda en un proceso Node.js con un puerto local dinámico. El estado reside en memoria. [Caducidad de salas y retirada de procesos](../../../docs/operations.md#configuración).

Para instalar los cambios y jugar, utiliza el [arranque habitual del centro](../../../README.md#5-inicia-game-center) y elige **Imperio Urbano** en el catálogo. Programa ese arranque cuando puedan terminar las partidas del centro, pues el script reconstruye la imagen y recrea los servicios. Las pruebas descritas aquí utilizan contenedores temporales sin socket Docker ni puertos publicados.

## Verificar el juego desde PowerShell

Desde la raíz de Game Center, con Docker Desktop en modo Linux y la imagen del proyecto disponible:

```powershell
$proyectoIU = (Get-Location).Path
$montajeIU = "type=bind,source=$proyectoIU/games/imperio-urbano,target=/app/games/imperio-urbano,readonly"
docker run --rm --network none --mount $montajeIU gamecenter-runtime:local node --test 'games/imperio-urbano/tests/*.test.mjs'
docker run --rm --network none --mount $montajeIU gamecenter-runtime:local node games/imperio-urbano/tests/simulation.mjs 2100
```

## Comprobar TV y móviles

La imagen de navegador combina el Chromium de pruebas del centro y las dependencias del proyecto. Preparar las imágenes de referencia si faltan. Después montar el proyecto en solo lectura y una carpeta para las capturas.

```powershell
docker build -t gamecenter-browser-tests:local -f tests/browser/Dockerfile .
docker build -t imperio-urbano-browser-qa:local games/imperio-urbano/tests/browser
$proyectoIU = (Get-Location).Path
$capturasIU = New-Item -ItemType Directory -Force -Path artifacts/imperio-urbano
$codigoIU = "type=bind,source=$proyectoIU,target=/workspace,readonly"
$salidaIU = "type=bind,source=$($capturasIU.FullName),target=/captures"
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/match.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/mobile.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/liquidacion-modal.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/identidad.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/movimiento.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/tv-obras.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/tv-finanzas.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU --mount $salidaIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/titulos-y-camara.mjs
docker run --rm --network none --shm-size 1g --mount $codigoIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/audio.mjs
docker run --rm --network none --shm-size 1g --env AUDIO_3D=1 --mount $codigoIU imperio-urbano-browser-qa:local node games/imperio-urbano/tests/browser/audio.mjs
```

Para comprobar la selección y los retratos del catálogo de personajes, añade `--personajes` al recorrido `identidad.mjs`.

[Resultados y límites](verification.md) · [Regeneración del arte](../art/README.md) · [Fuentes y edición de sonido](audio.md) · [Operación del centro](../../../docs/operations.md).
