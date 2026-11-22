# Operación de 4 Colors

Contenedor propio iniciado bajo demanda por el centro, puerto interno 3003, sin puerto público ni socket Docker. Estado volátil. Salas vacías retiradas tras 24 horas, manteniendo una disponible. El ciclo del contenedor depende de todas las conexiones del juego, no de una sala aislada.

## Incorporar los cambios

La sesión de implementación no ha reconstruido la imagen runtime ni reiniciado servicios. Para cargar esta versión, cerrar las pantallas de juegos y ejecutar desde la raíz:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

El script construye la imagen y recrea el centro y los juegos de la instancia; **borra las salas, partidas y sesiones en memoria**. Los juegos quedan detenidos hasta entrar desde el catálogo. No usarlo durante una partida que se quiera conservar. Alternativa Linux: `sh ./scripts/start.sh`. [Secuencia general y diagnóstico](../../../docs/operations.md).

No hace falta instalar Blender ni generar imágenes para ejecutar el juego: PNG y GLB ya están preparados. Los datos no sobreviven a un reinicio.

Los 17 sonidos se distribuyen como WAV preparados en `public/assets/audio/`; producción no necesita generar audio ni instalar herramientas. Diez son adaptaciones CC0 y siete efectos originales, todos independientes de otros juegos. El silencio se guarda por dispositivo. Ver [sonido y activación](interface.md#sonido) y [fuentes y exportación](../art/README.md#sonidos).

## Pruebas aisladas

Estos comandos no necesitan ni modifican partidas activas. Requieren la imagen runtime del proyecto; si falta, construirla primero con `docker compose build`.

Preparar el volumen de dependencias para las pruebas de transporte y navegador; no se instala nada en el anfitrión:

```powershell
New-Item -ItemType Directory -Force artifacts/four-colors | Out-Null
docker volume create gamecenter-four-colors-qa
docker run --rm --network none --mount type=volume,source=gamecenter-four-colors-qa,target=/qa-deps gamecenter-runtime:local node -e "const fs=require('node:fs');for(const name of ['three','ws','@fontsource','qrcode-generator'])fs.cpSync('/app/node_modules/'+name,'/qa-deps/'+name,{recursive:true})"
```

Dominio y recursos, usando el código de trabajo sin reconstruir la imagen:

```powershell
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount type=volume,source=gamecenter-four-colors-qa,target=/node_modules,readonly --workdir /workspace gamecenter-runtime:local node --test games/four-colors/tests/*.test.mjs
```

Chromium y recursos reales, con un volumen exclusivo para dependencias de pruebas:

```powershell
docker build -f tests/browser/Dockerfile -t gamecenter-browser-tests:local .
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount "type=bind,source=$((Get-Location).Path)/artifacts,target=/artifacts" --mount type=volume,source=gamecenter-four-colors-qa,target=/node_modules,readonly --workdir /workspace gamecenter-browser-tests:local node games/four-colors/tests/browser.mjs
docker volume rm gamecenter-four-colors-qa
```

Para comprobar únicamente la distribución de cartas y participantes, se puede añadir `--layout-only` al comando de navegador, inmediatamente después de `games/four-colors/tests/browser.mjs`. Genera `board-report.json` y capturas de jugador/TV, vertical/horizontal y 2D/3D, sin conectar a partidas reales.

Con `--cards-only` se comprueban las esquinas de skip/reverse en los ocho PNG frontales y se cargan los 16 renders 2D/3D. Genera `action-cards-report.json` y la hoja `action-cards.png`; la igualdad de mallas GLB y referencias SVG se comprueba en la suite específica. Tras incorporar recursos nuevos a la imagen, recargar las pantallas para volver a cargar las imágenes y modelos.

La prueba arranca su propio HTTP y servidor WebSocket dentro del contenedor. No conecta al centro del usuario. Capturas e informe JSON quedan en `artifacts/four-colors/`. El informe de [verificación](verification.md) distingue resultados específicos, fallo preexistente de la suite general y comprobaciones físicas pendientes.

Tras reconstruir runtime, la suite general se ejecuta con `docker run --rm --network none gamecenter-runtime:local npm test`; no anunciarla como aprobada sin comprobar su resultado.

## Pantalla bloqueada después de actualizar

Si el servidor indica awaitingPass=true y no aparece el pase en una pestaña que ya estaba abierta, recargar solo esa pantalla recupera la identidad y el estado mientras su credencial siga vigente. No cancelar la sala ni ejecutar el arranque del proyecto para resolver ese caso. Se confirmó esta situación en una partida real el 21/11/2026: el servidor había robado dos cartas, mantenía el turno y esperaba el pase; la recarga manual hizo aparecer los controles.

Las versiones que incorporan clientBuild detectan un cambio posterior de compilación y recargan automáticamente una vez. Las pestañas cargadas antes de esta protección requieren una primera recarga manual. La nueva corrección de penalizaciones y esta detección están en el código de trabajo; las pruebas aisladas no actualizan los contenedores activos. Incorporarlas requiere el despliegue de la sección anterior cuando ya se puedan descartar las partidas en memoria.
