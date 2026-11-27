# Operación de Parchís

Contenedor propio iniciado bajo demanda, puerto interno 3004, sin puerto público ni socket Docker. El centro conserva su pasarela HTTP/WebSocket y la retirada del contenedor tras 24 horas sin conexiones de ninguna sala. Estado en memoria; no sobrevive al reinicio.

## Cargar esta versión

Durante la implementación se construyeron imágenes y se lanzaron contenedores temporales de pruebas con autorización. No se detuvieron ni reiniciaron el centro o los juegos existentes. Construir una imagen no actualiza un proceso que ya estaba ejecutándose.

Para incorporar la versión cuando se puedan descartar las partidas activas, ejecutar desde la raíz:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Este script construye y recrea los servicios de la instancia; **borra salas, partidas y sesiones en memoria**. Los juegos quedan preparados y arrancan bajo demanda. Linux: `sh ./scripts/start.sh`. Véase [operación general](../../../docs/operations.md) para su secuencia y alcance. El asistente no ejecutó este paso.

Para construir o ejecutar se utilizan los GLB preparados; no es necesario tener Blender dentro del contenedor. La fuente de los dados está en `art/dice/create-dice.py` y `parchis-dice.blend`. Sharp optimiza los cinco fondos y la portada dentro de Docker; el recorrido y las fichas se superponen en SVG.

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



