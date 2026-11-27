# Operación

Todo el servidor funciona en Docker; el centro lo inicia bajo demanda con `node games/domino/server.mjs`, puerto interno 3002, sin socket Docker ni puertos públicos propios. El gestor general controla salud y retirada tras 24 horas sin conexiones. No detener/reiniciar servicios ajenos ni partidas sin autorización.

Desde la raíz: `docker run --rm gamecenter-runtime:local npm test` incluye las pruebas de todos los juegos generados. Tras modificar código o recursos, reconstruir la imagen. Los cambios de catálogo requieren recrear el centro con autorización; esta herramienta no lo hace automáticamente.

Estado volátil en memoria. Cada sala se aísla; las vacías se retiran tras 24 horas y las TV pueden cerrarlas en lobby. No se garantiza persistencia de identidades tras reiniciar.

## Incorporar los cambios

Los scripts generales de arranque actualizan ahora el centro y todos los juegos de la instancia, dejando estos últimos recreados y detenidos. Cierra las pantallas de juego y ejecuta `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1` (Windows) o `sh ./scripts/start.sh` (Linux). Se borran las salas y partidas anteriores; después recarga las pantallas y entra desde el catálogo. [Secuencia general](../../../docs/operations.md#uso-diario).

La versión anterior del script actualizaba solo el centro y podía dejar `gamecenter-domino` con una imagen antigua, causando «El servidor de Dominó necesita actualizarse». El aviso comprueba el protocolo recibido por WebSocket. Para diagnosticar imágenes distintas, compara `docker inspect gamecenter-domino --format '{{.Image}}'` con `docker image inspect gamecenter-runtime:local --format '{{.Id}}'`.

Como alternativa para actualizar exclusivamente Dominó y el centro, sin retirar los otros juegos: cerrar antes sus pantallas y terminar su partida; retirar el contenedor elimina su estado en memoria. Desde la raíz y en la instancia predeterminada:

```powershell
docker compose build
docker stop gamecenter-domino
docker rm gamecenter-domino
docker compose up -d --force-recreate center
```

Omitir `stop`/`rm` si ese contenedor no existe; si se usa otro namespace, comprobar su nombre antes. No retirar otros juegos que estén en uso. El último comando recrea el centro; después, recargar las pantallas de TV y móvil para obtener también los módulos JavaScript nuevos. La siguiente apertura de Dominó crea su contenedor con la nueva imagen. Reconstruir o recrear solo el centro no actualiza un contenedor de juego existente. La sesión de desarrollo no ha ejecutado estos comandos de despliegue. Véase [operación general](../../../docs/operations.md).

## Pruebas de navegador aisladas

`tests/browser.mjs` levanta HTTP y WebSocket dentro del propio proceso de prueba con puertos efímeros. Usa Chromium de la imagen de pruebas existente y no necesita un centro, red ni partidas reales. Tras reconstruir la imagen runtime con el código actual, ejecutar en este orden (PowerShell):

```powershell
docker build -f tests/browser/Dockerfile -t gamecenter-browser-tests:local .
New-Item -ItemType Directory -Force artifacts | Out-Null
docker volume create gamecenter-domino-qa
docker run --rm --network none --mount type=volume,source=gamecenter-domino-qa,target=/qa-deps gamecenter-runtime:local node -e "const fs=require('node:fs');for(const name of ['three','ws','@fontsource'])fs.cpSync('/app/node_modules/'+name,'/qa-deps/'+name,{recursive:true})"
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount "type=bind,source=$((Get-Location).Path)\artifacts,target=/artifacts" --mount type=volume,source=gamecenter-domino-qa,target=/node_modules,readonly --workdir /workspace gamecenter-browser-tests:local node games/domino/tests/browser.mjs
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount "type=bind,source=$((Get-Location).Path)\artifacts,target=/artifacts" --mount type=volume,source=gamecenter-domino-qa,target=/node_modules,readonly --workdir /workspace gamecenter-browser-tests:local node tests/browser/interface-parity.mjs
docker volume rm gamecenter-domino-qa
```

El volumen contiene solo dependencias de prueba. La prueba general de paridad arranca sus propios servidores de Bingo y Dominó dentro del contenedor; nunca utiliza los servicios activos del usuario. El informe JSON y los PNG quedan en `artifacts/`; `verification.md` indica qué comprobaciones se ejecutaron realmente. Los modelos y las imágenes 2D y las ilustraciones WebP están versionados; Docker no necesita Blender ni generación de imágenes para iniciar el juego. La reconstrucción usa los derivados preparados; para regenerarlos a partir de originales, consultar [arte](../art/README.md).

Para validar únicamente la preparación con bots, sustituir `games/domino/tests/browser.mjs` por `games/domino/tests/bots-browser.mjs` en el comando de Chromium anterior. Arranca servidores propios dentro del contenedor, conecta dos TV y un móvil y comprueba las flechas, plazas y seis tamaños; el informe y las capturas quedan en `artifacts/domino-bots/`. No interviene en salas activas. La suite específica `tests/*.test.mjs` incluye también las pruebas de dominio de bots. Ver [resultados ejecutados](verification.md#bots-en-preparación--27-de-noviembre-de-2026).
