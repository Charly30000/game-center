# Protocolo

El centro conecta `/ws/imperio-urbano` con el WebSocket interno `/socket`. Cada solicitud lleva `type`, `requestId` y `payload`. Se responde con `ack` o `error`. La caché de 50 identificadores por conexión permite repetir una solicitud ya confirmada. Los mensajes admiten hasta 8 KB y cada conexión admite 35 mensajes por segundo.

`hello` identifica el dispositivo en una sala. El servidor entrega el token al móvil en su confirmación privada. La recuperación revoca la credencial anterior. Tras confirmar `profile`, el móvil puede enviar `piece` en espera con el `roundId` y un índice de 0 a 7, o `null` para dejar la asignación al servidor. El servidor rechaza piezas reservadas por otra identidad. Solo la TV cambia las reglas o el ciclo de partida.

Cada decisión económica presenta el `roundId` y la `revision` vigentes. El servidor comprueba rol, fase, pertenencia, inventario y saldo. La vista `game` incluye posiciones, saldos, subasta, deuda, turno, `orderDraw` y los últimos 32 sucesos numerados. `me.privateData` incluye acciones legales, opciones por título, movimientos de caja y ofertas del participante. El orden de los mazos permanece en el motor. La TV recibe condiciones y tipo de trato en los sucesos de propuesta, además de `pendingTrades` para recuperar la modal tras volver a conectarse. Los demás móviles reciben un resumen sin condiciones hasta que se cierre el trato.

En espera, `state.lobbyBots` contiene las identidades de CPU añadidas por la TV. Al arrancar, sus identidades pasan a `players` y `game.players`. `piece` puede devolver `PIECE_TAKEN` si otro participante de la sala reservó antes el mismo personaje.

El WebSocket responde a `clock` con la hora del servidor. Cada pantalla estima la diferencia respecto a su reloj monotónico usando el tiempo de ida y vuelta. `game.motion` indica el instante, duración y datos de cada tramo de dados, desplazamiento, carta, obra o pago. `announcements` contiene las secuencias de los sucesos simultáneos que forman una ventana. La presentación consulta esos sucesos en la vista correspondiente del dispositivo. El primer tramo tiene 320 ms de margen de entrega y una pantalla que llega tarde entra en el tramo vigente. Hasta `motion.until` el servidor rechaza nuevas decisiones y las CPU esperan. Si la decisión cambia el turno, la vista publica `turnBefore` hasta el final de la secuencia y las pantallas muestran después `turnAfter`.

Los sucesos `transfer` llevan `payer`, `recipient`, `amount`, `source` y `reason`. Un lado nulo representa la banca. `motion.transfers` marca además `at`, `duration` y `settlesAt`, el instante de actualización del saldo en pantalla. El abono de Salida indica `moveSeq` y se programa en el punto de cruce, dentro del mismo movimiento. La acción `pay-debt` liquida la deuda pendiente cuando el jugador reúne el importe.

El suceso `card` incluye `cardEffect`. El efecto `cash` identifica las cartas cuya instrucción indica el importe fijo de un pago o cobro con la banca. Si la transferencia se resuelve en la misma ventana, la carta presenta el importe y `motion.transfers` sigue marcando cuándo cambia el saldo.

Si la bancarrota liquida una deuda con otro jugador, el suceso `bankrupt` incluye `liquidation` con el acreedor, los identificadores de los títulos, los nombres de las cartas entregadas, el efectivo y el abono de la banca. `developments` indica los edificios retirados. La liquidación tiene su propio tramo aunque solo se entreguen bienes. Las transferencias relacionadas llevan `source: 'bankrupt'` y actualizan los saldos durante ese tramo.

`game.auction.turnId` identifica al único jugador que puede enviar `bid` o `pass` en la revisión vigente. Es un turno de puja independiente de `game.turnId`. El servidor avanza en el orden de juego tras una decisión válida y devuelve `NOT_AUCTION_TURN` si intenta decidir otro jugador. El suceso público `buy` incluye `auction: true` al adjudicar el título. Los campos `actor`, `tile` y `amount` identifican al ganador, el título adjudicado y el importe final.

`me.privateData.districtWorks` contiene las operaciones conjuntas válidas por título y su importe. `build-district` y `sell-district` reciben la casilla de referencia en `tile`. El servidor recalcula el presupuesto y emite una sola operación `build` o `sell` con todos los cambios en `developments` para que compartan el tramo de animación.

`game.rollWindow` identifica cada oportunidad de tirar y marca las que proceden de dobles. El móvil usa ese identificador y el estado de custodia para presentar una vez las opciones de salida al jugador detenido, o los dados al jugador en libertad. El pago o el uso del salvoconducto habilita el diálogo de dados dentro de la misma oportunidad. `end-turn` solo está disponible para el titular en la fase `end`, una vez resueltas las tiradas obligatorias y las acciones pendientes.

Tras una desconexión se conserva la identidad. Si quedan móviles participantes conectados, la IA puede actuar por el ausente al cabo de 45 segundos. Cuando todos los móviles se desconectan el servidor pausa las decisiones automáticas hasta que regrese uno. La siguiente instantánea contiene el estado completo. Las animaciones se reconstruyen desde él.

[Comandos de reglas y condiciones](rules.md).

`close-room` usa el `roundId` vigente. Desde el selector, una conexión de invitado asociada a la sala puede cerrarla. La TV también puede hacerlo en espera. El cierre invalida las sesiones y devuelve las pantallas a selección. El estado de cada sala incluye `count` con las plazas ocupadas; el máximo se obtiene de la configuración del juego.
