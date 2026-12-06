<p align="center">
  <img src="docs/assets/gamecenter-logo.png" alt="Logo de Game Center: una familia reunida en casa con una televisión y móviles para jugar" width="240">
</p>

# Game Center · Centro de juegos familiar

**Game Center es un centro de juegos multijugador para jugar en familia o con amigos en casa.** La televisión muestra la partida y cada persona participa desde el navegador de su móvil, conectado a la misma red local. Escanea el código QR del centro, elige un juego y comparte la diversión en una pantalla grande.

Una aplicación web de juegos para reuniones familiares, fiestas y tardes de sofá, alojada en tu propio ordenador (*self-hosted family party game hub*). Su catálogo puede ampliarse con nuevos juegos.

- **Televisión y móviles:** una pantalla compartida y un móvil por jugador, sin instalar una aplicación nativa para jugar.
- **Acceso por QR:** abre el centro desde otro dispositivo de la red doméstica.
- **En tu propia red:** el centro y sus juegos funcionan con Node.js, con Docker opcional.

## Juegos disponibles

1. [Bingo en familia](games/bingo/README.md).
2. [Dominó](games/domino/README.md).
3. [4 Colors](games/four-colors/README.md).
4. [Parchís](games/parchis/README.md).
5. [Imperio Urbano](games/imperio-urbano/README.md).

## Instalación paso a paso

Solo tienes que instalar el centro en **un ordenador de casa**. La televisión y los móviles se conectan desde su navegador; no necesitan Docker ni instalar el juego.

### 1. Prepara lo necesario

- Un ordenador con **Windows o Linux**, conectado a Internet durante la instalación.
- Una televisión con navegador, o una pantalla conectada al ordenador, y un móvil por jugador.
- Todos los dispositivos conectados a la **misma red de casa**, por Wi-Fi o cable. El ordenador debe permanecer encendido mientras jugáis.

### 2. Descarga el proyecto

Descarga los archivos de este repositorio como **ZIP** y extrae su contenido en una carpeta del ordenador. En Windows, haz clic derecho sobre el ZIP y elige **Extraer todo**. No ejecutes los comandos desde el ZIP sin extraerlo.

Abre la carpeta extraída: debes ver los archivos **`compose.yaml`** y **`README.md`**. Esa es la carpeta que utilizarás en los siguientes pasos.

### 3. Elige cómo instalarlo

- **Con Docker**: instala Docker Desktop en Windows o Docker Engine con Compose en Linux. La imagen prepara Node.js, las dependencias y los recursos.
- **Directamente**: usa Node.js 22 o superior con npm. Desde la raíz del proyecto, ejecuta `npm ci` y `npm run prepare:assets` antes del primer arranque y cuando cambien las dependencias o los recursos.

### 4. Inicia Game Center

Desde la raíz del proyecto, elige el comando de tu sistema y el modo de instalación:

| Sistema | Docker | Node.js |
| --- | --- | --- |
| Windows (PowerShell) | `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1 -Local` |
| Linux | `sh ./scripts/start.sh` | `sh ./scripts/start.sh --local` |

En modo local, deja abierta la terminal mientras jugáis. Con Docker, el único contenedor queda en segundo plano. Los juegos arrancan al abrirlos desde el catálogo. Reiniciar el centro termina las partidas y borra las sesiones en memoria. [Detalles del arranque](docs/operations.md#uso-diario).

### 5. Abre el centro y conecta los dispositivos

1. En el ordenador, abre **[http://localhost:8181](http://localhost:8181)** con Docker o **[http://localhost:3000](http://localhost:3000)** con Node.js local.
2. En cada móvil, abre la cámara y escanea el **QR** que aparece en el centro. También puedes escribir la dirección que hay debajo del QR en el navegador.
3. En el navegador de la televisión, escribe esa misma dirección. Si la pantalla está conectada al ordenador, puedes utilizar la página que ya has abierto.
4. Elige un juego del catálogo para empezar.

La dirección `localhost` solo sirve en el ordenador donde has instalado el centro. En los demás dispositivos, utiliza la dirección que muestra el QR.

Si algo falla, comprueba que el centro está funcionando y que todos estáis conectados a la misma red. Si el móvil no puede entrar, puede ser necesario permitir el puerto que muestra el QR en el cortafuegos del ordenador para la red privada de casa. [Operación y diagnóstico](docs/operations.md#diagnóstico).

La dirección del QR se detecta automáticamente. Si necesitas fijarla o cambiar el puerto, consulta la [configuración de conexión](docs/connection.md).

## Documentación

La [guía de uso y documentación](docs/guide.md) reúne el contenido detallado: cómo jugar, instalar la aplicación web en el móvil, consultar las pruebas y encontrar las guías técnicas. Para administrar el despliegue, consulta [operación y diagnóstico](docs/operations.md); para ampliar el catálogo, [crear un juego](docs/new-game.md).

## Licencia

El contenido propio del proyecto se distribuye bajo la **[licencia Apache 2.0](LICENSE)**, incluido el código, la documentación y los recursos gráficos, como el logo. Los componentes de terceros mantienen sus respectivas licencias y avisos. Consulta el [alcance y las condiciones](docs/guide.md#licencia).
