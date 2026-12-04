# Operación

El centro inicia un proceso Node.js bajo demanda con un puerto dinámico de escucha local. El estado permanece en memoria. Una hora sin jugadores humanos conectados cierra la sala.
Construye las imágenes de pruebas siguiendo la [operación general](../../../docs/operations.md#pruebas). La suite general incluye las pruebas de dominio de Artistísimos. Para la partida completa en Chromium y WebKit, utiliza la imagen de navegador del centro y ejecuta:

```powershell
docker run --rm --init --network none --shm-size=1g gamecenter-runtime-browser:local node games/artistisimos/tests/browser.mjs
```

La prueba arranca su propia instancia del centro con un puerto efímero dentro del contenedor.
