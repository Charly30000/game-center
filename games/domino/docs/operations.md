# Operación

El centro inicia un proceso Node.js bajo demanda con un puerto dinámico de escucha local. El estado permanece en memoria. Cada sala caduca tras una hora sin jugadores humanos conectados. Para actualizar, sigue el [arranque del centro](../../../docs/operations.md#uso-diario).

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
