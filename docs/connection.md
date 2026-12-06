# Conexión al Game Center por QR

La portada del centro incluye un QR vectorial en blanco y negro y, justo debajo, su URL completa como enlace y texto seleccionable. El código abre la raíz del Game Center, sin rutas de juegos ni credenciales. Los dispositivos deben poder acceder al puerto publicado del ordenador y estar en la misma red doméstica.

## Dirección del anfitrión

Dentro de Docker Desktop, las interfaces del contenedor y `host.docker.internal` pertenecen a su red virtual y no identifican necesariamente la dirección LAN que necesita un teléfono. Por eso no se toma como dirección de acceso el resultado de consultar las interfaces desde el contenedor. Véase [la documentación de red de Docker Desktop](https://docs.docker.com/desktop/features/networking/networking-how-tos/).

Ejecutar los scripts desde una terminal del anfitrión, no dentro del contenedor del centro.

En Windows, iniciar desde la raíz del proyecto con:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

`scripts/start.ps1` consulta las interfaces mediante las API de red de .NET. Selecciona Ethernet/Wi-Fi activas con puerta de enlace IPv4, excluye loopback, direcciones de enlace y adaptadores virtuales, Docker, WSL o VPN. Prioriza Ethernet y después Wi-Fi.

En Linux:

```sh
sh ./scripts/start.sh
```

Requiere Docker Compose e `ip` (iproute2). Ordena las rutas predeterminadas por métrica y descarta interfaces conocidas de Docker, virtualización y VPN.

## URL configurable

`GAMECENTER_URL` es la única variable de configuración del QR. Conserva la línea de `compose.yaml` tal como viene para usar la detección automática. Los scripts pasan la IP detectada con esa variable y el centro publica la información de conexión en `GET /api/connection`, con caché desactivada.

Por defecto, el QR toma la dirección con la que se abrió el centro. Si se abre por `localhost`, el navegador sustituye el nombre por la IP detectada y conserva el protocolo y el puerto. Con el mapeo `8181:3000` de `compose.yaml`, al abrir `http://localhost:8181` el QR apunta a `http://<ip-detectada>:8181/`. Si cambias el puerto publicado, abre el centro por ese puerto para compartirlo.

Para fijar la dirección del QR, sustituye el valor de `GAMECENTER_URL` en `compose.yaml` por una URL completa con la IP y el puerto público de tu equipo.

```yaml
GAMECENTER_URL: "http://192.168.1.50:8181"
```

También puedes definir `GAMECENTER_URL` en el entorno antes de iniciar el centro o en el `.env` de Compose si conservas el valor original en `compose.yaml`. La URL configurada admite HTTPS y tiene prioridad sobre la dirección usada para abrir la página. El QR apunta a su raíz, sin rutas, consultas, fragmentos ni credenciales. Si la URL es inválida o apunta a localhost, el QR se oculta. Con varias interfaces, el script detecta la primera según su prioridad. Si necesitas otra interfaz al entrar por localhost, fija la URL completa con su puerto público.

Si cambia la IP o la configuración, vuelve a iniciar el centro y recarga las pantallas. El reinicio termina las partidas en memoria. [Operación](operations.md#uso-diario).

`-PrepareOnly` en Windows y `--prepare-only` en Linux solo muestran la IP detectada. Si no se encuentra IP, los scripts muestran un aviso y el arranque normal permite usar `GAMECENTER_URL`.

El parámetro `-ExecutionPolicy Bypass` se limita al proceso del script propio; no cambia directivas persistentes. Los scripts no instalan herramientas ni alteran la red del anfitrión.

## Generación y tamaño

La biblioteca local [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) se fija en `package-lock.json` y se prepara como módulo local con `npm run prepare:assets`. El navegador genera un SVG con corrección M, negro sobre blanco y cuatro módulos de margen blanco. No se usan servicios QR externos ni se envía la dirección a terceros.

La zona del QR mide entre 224 y 360 píxeles CSS según la pantalla. En pantallas amplias permanece a la izquierda, con una línea vertical de separación; la página y la columna del QR no se desplazan y solo el catálogo tiene scroll propio. En pantallas de hasta 850 píxeles de ancho se utiliza un listado vertical: primero el QR, después la cabecera y las tarjetas, con scroll normal de página. El QR siempre es cuadrado y su imagen se escala como vector.

## Verificación

`tests/connection-url.test.mjs` cubre el puerto público al entrar por localhost, la prioridad de la URL configurada, HTTPS, direcciones inválidas y el SVG con su margen.

`tests/browser/connection.mjs` abre la página por `localhost:8181` con una IP de red simulada y usa el lector independiente `jsQR` sobre los píxeles renderizados. Comprueba que tanto el enlace como el QR conservan el puerto `8181` en 1920×1080, 1280×720, 960×540, 800×480, 667×375, 568×320, 390×844 y 320×568. Incluye cambio de IP y ausencia de QR cuando falta una dirección compartible. Añade un catálogo largo para comprobar que el QR queda fijo en escritorio y aparece antes del listado en móvil.

```powershell
docker build -f tests/browser/Dockerfile -t gamecenter-browser-tests:local .
New-Item -ItemType Directory -Force artifacts
docker run --rm --network gamecenter_default --cpus=1 --memory=512m --shm-size=128m --mount "type=bind,source=$((Get-Location).Path)\artifacts,target=/artifacts" gamecenter-browser-tests:local node connection.mjs
```

El centro debe estar activo. La prueba solo consulta el catálogo y los recursos públicos; no inicia ni modifica partidas. Sus capturas e informe quedan en `artifacts/connection/`. La decodificación y los tamaños se comprueban en Chromium; no se garantiza una distancia de escaneo para todas las cámaras y televisores físicos.
