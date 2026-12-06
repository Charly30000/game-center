# Arquitectura

```mermaid
flowchart LR
  TV[Televisiones] <-->|HTTP y WebSocket| Center[Game Center · Node.js]
  Phone[Móviles] <-->|HTTP y WebSocket| Center
  Center -->|Inicia bajo demanda · IPC| Game[Proceso Node.js por juego]
  Center <-->|WebSocket · 127.0.0.1| Game
  Game --> State[Salas y partidas en memoria]
```

- `server/` mantiene el catálogo, sirve los archivos públicos, reenvía WebSockets y gestiona los procesos de juego.
- `games/<id>/` reúne servidor, dominio, transporte, interfaz, recursos, datos privados y documentación del juego.
- `public/` aloja el catálogo y la infraestructura web compartida.
- `scripts/` prepara recursos y automatiza el arranque en Windows y Linux.

El mismo centro se puede ejecutar directamente con Node.js o dentro de un único contenedor Docker. Compose publica un único puerto y lo redirige al `3000` del contenedor. No necesita acceso a la API de Docker. [Configuración de la conexión](connection.md).

## Ciclo de vida

`POST /api/games/<id>/launch` o `/ws/<id>` arranca el juego registrado si todavía no está activo. El centro ejecuta `games/<id>/server.mjs` con su propio ejecutable de Node.js. El sistema operativo asigna un puerto local libre. El juego lo comunica por IPC y el centro comprueba `/health` antes de reenviar conexiones. Las entradas concurrentes comparten el mismo arranque.

Tras cuatro horas sin conexiones al juego, el centro retira su proceso. Las conexiones activas y los arranques pendientes lo mantienen vivo. Al desconectarse el canal IPC, el juego termina. Si un hijo falla, el siguiente acceso vuelve a iniciarlo. Reiniciar el centro termina los procesos y borra el estado en memoria.

Cada sala caduca por defecto tras una hora sin jugadores humanos conectados, aunque sigan conectadas TV o pantallas en el selector. Una reconexión anterior al vencimiento cancela el plazo. Cerrar una sala elimina su estado y sesiones y devuelve las pantallas a la selección. Los juegos con sala única la reinician vacía. La caducidad de una sala es independiente de la retirada de su proceso. [Configuración de `ROOM_IDLE_MS`](operations.md#configuración).

## Extender el catálogo

El orden se define en `server/games.json`. `npm run game:create` registra la nueva entrada y copia la plantilla a `games/<id>/`. El punto de entrada usa el contrato de escucha de `server/game-process.mjs`. Véase [crear un juego](new-game.md).

Node.js 22 ejecuta los servidores y `ws` proporciona WebSocket. Three.js y las fuentes se sirven localmente. Sharp y el script `npm run prepare:assets` preparan recursos antes de iniciar. El archivo `package-lock.json` fija las dependencias en ambos modos.
