# Operación de Parchís

El centro inicia un proceso Node.js bajo demanda con un puerto dinámico de escucha local. El estado permanece en memoria. Para actualizar, sigue el [arranque del centro](../../../docs/operations.md#uso-diario). [Caducidad de salas](../../../docs/operations.md#configuración).

Para construir o ejecutar se utilizan los GLB preparados. La fuente de los dados está en `art/dice/create-dice.py` y `parchis-dice.blend`. Sharp optimiza los cinco fondos y la portada. El recorrido y las fichas se superponen en SVG.

## Pruebas de dominio y transporte

No modifican servicios activos ni necesitan el socket Docker:

```powershell
docker compose build
docker run --rm --network none gamecenter-runtime:local node --test games/parchis/tests/*.test.mjs
docker run --rm --network none gamecenter-runtime:local npm test
```

Los resultados de la suite general, las pruebas específicas y sus límites se recogen en [verificación](verification.md).

## Pruebas de navegador sobre el código de trabajo

Desde la raíz, en este orden. No se publican puertos ni se conectan a partidas reales:

```powershell
docker build -f tests/browser/Dockerfile -t gamecenter-browser-tests:local .
docker volume create gamecenter-parchis-qa
docker run --rm --network none --mount type=volume,source=gamecenter-parchis-qa,target=/qa-deps gamecenter-runtime:local node -e "require('node:fs').cpSync('/app/node_modules','/qa-deps',{recursive:true})"
New-Item -ItemType Directory -Force artifacts/parchis | Out-Null
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount "type=bind,source=$((Get-Location).Path)/artifacts,target=/artifacts" --mount type=volume,source=gamecenter-parchis-qa,target=/node_modules,readonly --workdir /workspace gamecenter-browser-tests:local node games/parchis/tests/browser.mjs
```

El montaje de código es de solo lectura; únicamente `artifacts/` recibe capturas e informes. El script inicia su propio HTTP y WebSocket dentro del contenedor y los cierra al terminar. No usa el centro real. El volumen contiene dependencias de pruebas, no datos de jugadores.

Para revisar solo la estrella y la acumulación de puntos en las cuatro combinaciones de equipos/finalización tras dos rondas, con las mismas imágenes y montajes, sustituir `games/parchis/tests/browser.mjs` por `games/parchis/tests/browser-points.mjs`. Esta prueba representa instantáneas del dominio/Hub con las vistas y estilos reales en TV y móvil, sin arrancar WebSocket ni ejecutar las animaciones. Su informe es `artifacts/parchis/points-browser-report.json`.

Para el check de seguimiento del jugador, sustituirlo por `games/parchis/tests/browser-player-camera.mjs`. Ejecuta `createGameView` y las animaciones reales con instantáneas controladas del dominio, sin WebSocket: activa/desactiva a mitad de movimiento, recupera el encuadre manual, comprueba almacenamiento local, aislamiento de TV/otro dispositivo, movimiento reducido y tamaños de 320–1280 píxeles. Alarga únicamente la jugada de prueba para poder accionar los controles. Informe: `artifacts/parchis/player-camera-browser-report.json`.

Para los archivos de sonido, sustituirlo por `games/parchis/tests/browser-audio.mjs`. Arranca un servidor WebSocket temporal y conecta TV y dos jugadores; verifica reproducción real de los WAV físicos, dado y movimientos en todos los dispositivos, previsualización silenciosa, dado retrasado 750 ms en TV, sincronización, roles, silencio, pestaña oculta, fanfarrias completas de 4,77/3,67 segundos y recarga sin repetirlos. Informe: `artifacts/parchis/audio-browser-report.json`. Los WAV y fuentes CC0 están incluidos; [preparación y licencias](audio.md).

Para revisar cambios de estadísticas sin repetir la matriz de tamaños/temas/modelos, añadir `--statistics-only` al final de la llamada a `node games/parchis/tests/browser.mjs`. Conserva preparación, sincronización, avatares grandes, cámara del jugador, movimiento por casillas con seguimiento de TV, salida con captura aliada desde el móvil, regreso de víctimas, medallas y resultados completos en TV/móvil, interacción móvil y las comprobaciones de todos los apartados de TV con seis jugadores; el informe identifica el modo ejecutado. La ejecución sin esa opción mantiene también la matriz completa.

Después de las pruebas se puede retirar únicamente ese volumen temporal:

```powershell
docker volume rm gamecenter-parchis-qa
```

La preparación artística conserva cinco fondos propios, cinco modelos GLB y ocho mapas JSON. No hay imágenes completas ni vistas ligeras por tamaño/sentido; las combinaciones antiguas se retiran exclusivamente de `public/assets/boards/` durante la preparación del juego. Se genera automáticamente con `art/prepare.mjs` al construir; se pueden conservar también los recursos preparados en el árbol de trabajo. No hay que volver a llamar a generación de imágenes para ejecutar el juego. El sorteo inicial y las nuevas elecciones de equipo/casa requieren el código actualizado de Parchís; construir una imagen sigue sin reemplazar servicios activos.



