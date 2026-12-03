# Protocolo

Pasarela `/ws/parchis` hacia WebSocket interno `/socket`; salud HTTP `/health`. JSON con `type`, `requestId` y `payload`; 8 KB de entrada, 35 mensajes/s, deduplicación de las últimas 50 solicitudes por conexión y latidos cada 15 s. No se reenvían acciones tras reconectar.

## Sesiones y preparación

- `hello`: guest/tv/player, `roomId`, token o identidad humana a recuperar; confirmación `force` cuando ya está conectada. Token solo en su ACK privado. Los bots no se recuperan como personas.
- `create-room`: desde selección, con numeración automática y máximo 24.
- `profile`: nombre normalizado y avatar, solo humano en preparación; unicidad en todo Parchís, incluyendo bots y desconectados.
- `settings`: TV en lobby con `roundId`; claves y validación en `domain/settings.mjs`. Un tablero menor se rechaza si deja casas reservadas fuera de sus colores. `finishFirst` y `finishLast` son booleanos excluyentes: la interfaz envía ambos juntos; si un cliente cambia solo uno, el servidor ajusta el otro a su inverso de forma atómica. Enviar ambos con el mismo valor se rechaza sin modificar la sala. Crear una partida exige también esta exclusividad.
- `set-bot-count`: TV en lobby con `roundId` y `count` entero. Cuenta humanos/perfiles pendientes al validar plazas, añade CPU normales y retira las últimas CPU al reducir.
- `add-bot/remove-bot`: acciones internas compatibles con pruebas, solo TV y lobby. Un bot nuevo sin nivel indicado usa normal.
- `set-bot-level`: TV, `roundId`, `playerId` CPU y nivel beginner/normal/advanced.
- `set-team/set-bot-seat`: TV y lobby, exclusivamente sobre una CPU; equipo entero y casa entera o `null` para el centro compartido. Se rechaza cambiar humanos.
- `choose-team/choose-seat`: jugador humano preparado en lobby y `roundId`; solo modifica su propia identidad. El equipo exige modalidad por equipos. `seat` admite `null` (centro) o un entero de casa. El centro admite todos los participantes; una casa explícita se reserva atómicamente sin desplazar a nadie. Al iniciar se sortean únicamente los participantes del centro entre las casas libres; no se confirma ninguna asignación si el inicio falla.
- `start/restart/cancel/reset`: TV con fase y `roundId` correctos. `start/restart` exigen al menos una persona preparada y conectada, además del mínimo de participantes. El estado publica `startAvailability: {allowed, reason}` para desactivar los controles; el servidor vuelve a validar al recibir la acción, antes de asignar casas o cambiar la ronda.
- `clock`: devuelve `serverNow` sin difundir ni mutar partida. El navegador lo estima a partir de la muestra de ida y vuelta más rápida y ancla la estimación a `performance.now()`. La primera instantánea aporta la referencia hasta disponer de muestras; la estimación se vuelve a tomar al reconectar. Dados, fichas, avisos y audio usan ese mismo reloj.

`cancel` conserva la configuración elegida en esa sala (tablero, tema, reglas y efectos) para preparar otra partida. Limpia participantes, tokens, acumulados y resultado, y cambia `roundId`; las demás salas no se modifican. Una sala nueva empieza con los valores iniciales. `reset`, al volver a selección desde resultados, sigue restaurando esos valores iniciales. Esta conservación es en memoria y dura mientras exista la sala; no añade persistencia tras reiniciar el contenedor.

## Partida

`state.phase` conserva lobby/playing/results. Dentro de `game.phase` se distinguen ordering, roll, rolling, move y finished.

Al comenzar, el dominio crea `orderRound` con `attempt`, `rolls`, `groups`, `unique`, `startedAt` y `duration`. Cada grupo conserva `playerIds` y `path` (resultados sucesivos que fijan su prioridad), ordenados de mayor a menor dentro de cada grupo padre. Solo los grupos con más de un participante vuelven a lanzar. Cada elemento de `rolls` incluye `playerId`, `value`, `seed`, `rolling` y `groupId`; `rolling=false` conserva el dado previo de una posición ya resuelta. `unique` indica que todos los grupos son individuales, aunque coincidan los valores finales de dados de grupos distintos. Se representa el giro y un intervalo para leer los resultados. Al terminar, el orden definitivo se toma de los grupos, conservando `seat`, equipos y fichas. Es automático y no hay acción de cliente para decidir el orden.

- `roll`: jugador de turno, `roundId`, `revision` y vector opcional `impulse`. El servidor genera número y semilla, ignora números propuestos y acota el gesto.
- `move`: jugador de turno, `roundId`, `revision` y `pieceId` incluido en sus jugadas legales. El primer toque de selección no envía esta acción; el segundo la confirma.

Se rechazan acciones atrasadas, durante el sorteo o antes de terminar el giro/movimiento. La TV no juega por las personas. CPU, tiro automático y relevo se ejecutan mediante reloj del dominio.

`game.turnStartedAt` identifica cada turno junto a `turnId`. `game.lastEvent` publica la última captura con ID, atacante, víctimas, cantidad, inicio y duración; cada pantalla deduplica y descarta eventos caducados. Durante el giro se conserva el evento previo junto al resto de la instantánea.

`game` publica piezas con IDs de casilla, jugadores con casas/equipos, orden, turno, revisión, cuentas, registros, estadísticas y animaciones. Dado: ID, valor, semilla, inicio, duración y gesto. Movimiento: origen, recorrido y destino. Durante `rolling` se publica la instantánea previa de posiciones, turno y estadísticas, junto al dado que gira; al vencer el plazo se revela el estado calculado, sin esperar confirmaciones de animación del cliente.

La opción booleana `tvFollowMovement`, inicialmente verdadera, se configura en preparación y controla únicamente el seguimiento con zoom de TV. El movimiento casilla a casilla es permanente; la antigua clave `stepMovement` ya no se admite. `animation` siempre incluye las pistas y tiempos descritos en [movimiento de fichas](piece-movement.md): `style`, `leadIn`, `stepDuration`, `captureDuration`, `returnDuration`, `arrivalAt`, `returnAt`, `tracks` y `beforePieces`. `notBefore` incluye todos los pasos, los 600 ms de regreso directo de las víctimas y el regreso de la cámara. Los avisos de captura pueden llevar `startedAt` futuro para coincidir con el aterrizaje. Si la jugada gana, el servidor conserva el resultado pendiente hasta `notBefore` y lo entrega mediante el tick habitual, sin ACK de animación del cliente.

`me.privateData.legalMoves` solo incluye ayudas del jugador activo y permanece vacío durante la revelación pendiente. Cada ayuda contiene ficha, destino, ruta y posibles capturas. La TV no recibe esas ayudas. Las estadísticas públicas incluyen `score` estadístico de partida, `capturesByOwner`, `predictedCaptures`, `predictionOutcomes`, `threatOpportunities` y `capturingActions`. Las previsiones se enumeran antes del resultado; los premios usan una cuenta determinista. Durante `rolling` se conserva el bloque estadístico previo. No se difunden tokens ni se aceptan ganadores o puntuaciones del navegador. Los resultados y la cancelación siguen aislados por sala.

`game.rankings` conserva la clasificación individual. Al terminar en modo «hasta quedar uno» incluye también al último participante pendiente. `game.finishEvents` publica las llegadas reales con `id`, `playerId`, `place`, `startedAt` y `duration`; los clientes deduplican por ronda y no anticipan avisos ni medallas. `notBefore` incluye el aviso de 2400 ms para no cortar la última llegada al pasar a resultados. El resultado público contiene `winners` y `scores` por participante; en equipos los ganadores incluyen a todos sus miembros y cada puntuación acredita el total de ese equipo. [Criterios y ejemplos](results.md).

El check «Seguir ficha» del jugador es una preferencia local del navegador, inicialmente activada y modificable durante la partida. No envía acciones ni añade ajustes al protocolo; utiliza la misma línea temporal pública que la TV. No modifica `tvFollowMovement`, los tiempos ni las decisiones del servidor. [Cámara local](board-camera.md).

La penalización por tres seises publica `animation.style: "step"` con una pista `motion: "direct"`, origen y ruta de un único destino en casa. El cliente interpola en línea recta durante `track.duration`. `startedAt` coincide con el final del dado y `notBefore` incluye preparación, regreso y cámara. Durante `rolling` esta animación y el cambio de posición siguen ocultos; el tick revela ambos al vencer `rollReveal.at`, antes de permitir acciones en `notBefore`. Las capturas y sus estadísticas no cambian por esta penalización.

`close-room` usa el `roundId` vigente. Desde el selector, una conexión de invitado asociada a la sala puede cerrarla. La TV también puede hacerlo en espera. El cierre invalida las sesiones y devuelve las pantallas a selección. El estado de cada sala incluye `count` con las plazas ocupadas; el máximo se obtiene de la configuración del juego.
