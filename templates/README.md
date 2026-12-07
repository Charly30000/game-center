# Plantilla común de videojuegos

`game/` es la única fuente que copia `npm run game:create`. Cada copia vive en `games/<id>/`, es independiente y no se importa desde otros juegos en ejecución. La opción `rooms` solo añade o retira la entrada por salas.

Incluye selección de Televisión, Jugador y Jugador anfitrión, perfiles y avatares ajustados, sesiones y recuperación, espera, confirmaciones integradas, efectos sincronizados, espacio de juego, cancelación y resultados/revancha. No incluye rondas, cartones, fichas, puntuaciones inventadas ni finalización desde TV.

Los resultados de la copia generada incluyen a todos los participantes de la partida, también sin puntos o desconectados, conforme al [contrato de interfaz](../docs/interface-contract.md#confirmaciones-y-ciclo-de-sesión).

El [flujo común](../docs/template-flow.md) define cada pantalla, roles, pantalla completa y ciclo de partida. La [guía de creación](../docs/new-game.md) explica decisiones y comandos para Node.js o Docker. Incorporar la mecánica en `domain/game.mjs`, el tablero en `public/game-view.js` y la configuración particular en `public/game-settings.js`. Completar la [checklist visual obligatoria](game/docs/visual-checklist.md) que se copia en cada juego.

El generador no ejecuta servidores, no reinicia servicios y no migra automáticamente juegos ya existentes.

Las animaciones que se añadan al juego siguen las [fases y eventos del servidor](../docs/new-game.md#5-mantener-el-servidor-como-autoridad).
