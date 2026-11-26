# Llegadas, medallas y puntos de sesión

## Cuatro modalidades

| Equipos | Final de la partida | Puntos que se añaden a la estrella |
| --- | --- | --- |
| No | Al ganar el primer jugador | 1 para el ganador y 0 para los demás. |
| No | Hasta quedar un jugador | N−1 para el primero, N−2 para el segundo, …, 0 para el último. |
| Sí | Al ganar el primer jugador | 1 para cada integrante de su equipo y 0 para los demás equipos. |
| Sí | Hasta quedar un jugador | N−puesto por jugador; se suman por equipo y cada integrante recibe el total completo. |

N es el número de participantes de la partida, incluyendo bots. Las capturas y las metas no añaden puntos de sesión. Los premios de movimiento de diez y veinte y la puntuación estadística del panel mantienen su función independiente.

## Clasificación completa

«Acabar si solo queda un jugador» conserva el orden individual de llegada y termina cuando solo queda una persona sin completar sus fichas, también en equipos. El último participante recibe el último puesto aunque no haya terminado. Completar las fichas de un equipo antes de ese momento no corta la clasificación.

Con N participantes, cada puesto P aporta N−P puntos: cuatro participantes reciben 3/2/1/0; seis reciben 5/4/3/2/1/0. Se cuentan jugadores y bots de la partida, no casas disponibles del tablero. Dos personas en un tablero de seis colores reciben 1/0.

Cada llegada real genera un aviso para TV y móviles al aterrizar la última ficha. Dura 2400 ms y se deduplica por ronda y jugador; no se repite al recibir estados. El siguiente turno y el resultado final esperan a que termine el aviso. El último puesto asignado automáticamente no se anuncia como una llegada que no ha ocurrido.

Hay medallas numeradas para todos los puestos, en los avisos, las casas del tablero y los resultados. Oro, plata y bronce distinguen los tres primeros; los demás conservan su número. Son SVG propios, escalables y sin recursos de la app. En el tablero aparecen al aterrizar, no anticipadamente durante el recorrido.

## Equipos

Se suman los puntos individuales de cada equipo y cada integrante recibe ese total completo. Con cuatro participantes, un equipo cuyos integrantes quedan primero y tercero suma 3+1=4: ambos reciben cuatro puntos de sesión. El equipo con más puntos gana; si varios empatan en el máximo, todos esos equipos se reconocen como ganadores empatados. Cada miembro del equipo ganador suma una victoria.

«Acabar cuando gana un jugador» termina cuando el primero completa sus fichas y le concede un punto. Si hay equipos, gana todo su equipo y cada integrante recibe un punto; no se multiplica por el número de compañeros. El resto recibe cero, aunque haya metido fichas o realizado capturas.

## Pantalla y acumulados

Los resultados incluyen a todos los participantes de esa partida, incluso con cero puntos, y distinguen puesto, equipo, puntos de esa partida y acumulado de la sesión. No se oculta a un jugador por no haber marcado. Los acumulados y las victorias se conservan en revancha y se borran al cancelar la sesión. La puntuación estadística del panel durante el juego es independiente de estos puntos de sesión.

El contador de la estrella (`win-counter`) muestra `player.score`, los puntos acumulados de la sesión, en todas las tarjetas: resultados, preparación y recuperación de identidad. También suma los puntos de quienes no ganan; en equipos suma el total completo del equipo a cada integrante en cada partida. Por ejemplo, cuatro puntos en una partida y dos en la siguiente dejan **★ 6**. La etiqueta accesible dice «puntos acumulados». `player.wins` sigue registrando las victorias en el servidor, pero no es el valor de la estrella.

`domain/results.mjs` resuelve llegadas, finalización, ganadores y reparto. `hub.mjs` valida el resultado y publica `result.winners` y `result.scores`, además de actualizar acumulados. `game.rankings` contiene el orden y `game.finishEvents` los avisos con `playerId`, `place`, `startedAt` y `duration`. Ningún cliente decide puestos ni puntos. [Reglas](rules.md) · [Protocolo](protocol.md) · [Movimiento](piece-movement.md).
