# Movimiento de fichas y seguimiento de TV

## Movimiento permanente y opción de cámara

Las fichas se mueven siempre casilla a casilla. No existe un ajuste para recuperar el movimiento anterior ni se admite la antigua clave `stepMovement`.

Cada ficha se eleva, avanza hasta la siguiente casilla y se posa brevemente antes de continuar. La sombra permanece sobre el tablero y varía con la elevación. El recorrido incluye todas las casillas legales, los pasillos, la meta y los premios de diez o veinte. Una salida doble anima ambas fichas por separado, respetando su orden. La presentación es independiente de si se usa dado 2D o 3D.

El servidor sigue resolviendo la jugada y sus premios. Publica una línea temporal común: 280 ms de preparación por ficha, 260 ms por casilla, 600 ms para devolver las fichas capturadas de cada pista y 420 ms finales para recuperar la vista completa. Dentro de cada paso, el desplazamiento y la elevación ocupan el 76 %; el resto permite ver el aterrizaje. Sin captura, seis casillas duran 2260 ms y veinte duran 5900 ms; con captura se añaden 600 ms. Estos tiempos y el bloqueo de acciones son idénticos con o sin seguimiento de cámara.

`notBefore` impide lanzar, mover o actuar con un bot antes de terminar esta línea temporal. Los premios siguen disponibles después. Si la jugada termina la partida, el transporte conserva la pantalla de juego hasta que terminan el movimiento y el regreso de la cámara, y después publica el resultado. No depende de recibir una confirmación del navegador.

La penalización por tres seises también genera una pista de movimiento. Al terminar los 1100 ms del giro, mantiene la ficha en su casilla durante los 280 ms de preparación, la devuelve directamente a casa en 600 ms y reserva 420 ms para el regreso de cámara. La pista lleva `motion: "direct"`: interpola origen y casa sin recorrer casillas ni saltar. El siguiente turno queda bloqueado hasta completar los 1300 ms posteriores al dado. Se revela la animación al acabar el giro aunque `notBefore` incluya ese regreso; así no se anticipa la penalización ni se publica cuando ya haya terminado. La cámara de TV y el check del jugador siguen esta pista con sus ajustes habituales. No cuenta como captura ni genera un aviso de ficha comida. Si la regla no devuelve ficha, está protegida o no hay ficha penalizable, no se crea este regreso.

## Cámara de TV y móvil

La última opción de la modal «Reglas de la partida» es **Seguir la ficha con zoom en la TV** (`tvFollowMovement`), activada por defecto. La TV la configura antes de iniciar y el servidor sincroniza su valor con todas las pantallas. Desactivada, la TV mantiene la vista completa mientras las fichas siguen animándose casilla a casilla.

Con seguimiento, la TV se acerca suavemente a 2,35×, sigue la posición sobre el tablero de la ficha animada y vuelve al tablero completo al terminar. En una salida doble también cambia suavemente de una ficha a la otra. El seguimiento usa la posición en el suelo para no contrarrestar visualmente los pequeños saltos. Se respetan los límites del tablero y el dado conserva su anclaje al centro real del mapa.

El jugador dispone de su propio check «Seguir ficha», activado inicialmente y modificable durante la partida. Es independiente de `tvFollowMovement`: activa el mismo seguimiento en ese navegador y recuerda la elección local. Al desactivarlo o terminar el movimiento se recuperan el zoom y desplazamiento manual previos. Puede activarse a mitad de una jugada sin reiniciar su recorrido. [Controles y preferencia local](board-camera.md). Ninguna cámara envía decisiones de partida ni modifica las otras pantallas. Las estadísticas mantienen su espacio fijo y no se amplían con el tablero.

Las fichas capturadas permanecen visualmente en su casilla hasta que llega la ficha que captura. Desde ese aterrizaje vuelven directamente a su casa en línea recta durante 600 ms, sin recorrer las casillas ni teletransportarse. Dos víctimas de la misma captura regresan simultáneamente, cada una a su posición de casa; en una salida doble se completa cada captura antes de pasar a la siguiente ficha. Se aplica también a capturas aliadas. El aviso se programa al comenzar ese regreso. El servidor ya ha resuelto las posiciones definitivas, pero la capa visual conserva e interpola las posiciones anteriores hasta llegar a casa.

Con seguimiento activado, la cámara sigue el regreso de la víctima. Si vuelven varias a la vez, encuadra sus posiciones conjuntamente, alejándose lo necesario. Después la TV recupera la vista completa y el jugador su encuadre manual. `captureDuration` define este regreso y `returnAt` el comienzo de la recuperación de cámara; `arrivalAt` sigue identificando el aterrizaje de la última ficha que captura. El bloqueo del servidor incluye ambos regresos. Las [llegadas y resultados](results.md) también pueden prolongar la espera para mostrar el aviso de puesto completo.

Las animaciones usan la hora de inicio del servidor. Recibir otro estado o recuperar una sesión a mitad del recorrido retoma el punto temporal correspondiente. Al volver de segundo plano se recalcula ese punto; un recorrido terminado no se repite. Los frames se cancelan al ocultarse o abandonar la vista. Con `prefers-reduced-motion: reduce`, se omiten los saltos y el seguimiento automático, manteniendo el mismo bloqueo temporal para sincronizar la partida.

## Arquitectura y protocolo

- `domain/movement.mjs` construye la línea temporal autoritativa; `engine.mjs` calcula rutas, capturas y premios.
- `animation` incluye siempre `style: "step"`, `leadIn`, `stepDuration`, `captureDuration`, `returnDuration`, `arrivalAt`, `returnAt`, `tracks` y `beforePieces`. Cada pista identifica ficha, origen, destino, ruta, capturas, desplazamiento temporal y duración. `beforePieces` solo contiene posiciones públicas anteriores.
- `public/step-motion.js` calcula la posición, elevación, sombra y cámara a partir de esa línea temporal. `board-layer.js` anima siempre las fichas y recibe la elección de seguimiento de TV o del jugador desde `game-view.js`. Se ha retirado la animación antigua.
- `board-camera.js` recibe los encuadres automáticos y los superpone temporalmente al encuadre manual del jugador sin modificarlo. `player-camera-settings.js` guarda la preferencia local. `announcements.js` espera al inicio de un aviso futuro antes de marcarlo como mostrado.

## Referencia inspeccionada

Se revisó en lectura la app local de `../update_parchis/android/`, sin copiar código ni recursos. En `e.smali`, el método `a(IIIIZ)` (aproximadamente 8144–8552) interpola posiciones y calcula una elevación curva en `g.bl`; el bucle alrededor de 60122 avanza entre puntos sucesivos. En `f.smali`, alrededor de 9890–10032, la ficha móvil se dibuja aparte de su sombra. La implementación web recrea el efecto con su propia geometría, tiempos y animación SVG; no se ha ejecutado una comparación visual en un dispositivo Android físico.

[Interfaz](interface.md) · [Cámara](board-camera.md) · [Reglas](rules.md) · [Pruebas y límites](verification.md).
