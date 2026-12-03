# Protocolo

Ruta pública `/ws/four-colors` hacia WebSocket interno `/socket`. Mensajes `type`, `requestId` y `payload`; máximo 8 KB, 35 mensajes/s, caché de 50 solicitudes por conexión y latidos cada 15 s.

## Sesiones y preparación

- `hello`: role guest/tv/player y roomId; token o claimPlayerId con force para recuperación confirmada. Token solo en ACK privado. No se pueden reclamar bots.
- `create-room`: solo desde selección, devuelve roomId. Sala 1, Sala 2… asignadas por servidor. Máximo 24 y reposición de la última al cerrarse/caducar.
- `profile`: name y avatar; jugador en lobby. Normalización NFKC, trim explícito, longitud 3–40 y reserva global.
- `settings`: TV en lobby, roundId vigente. effects boolean, stackMode none/same/mixed, penaltySkip boolean, colorChoice manual/random, drawMode limit/until, drawLimit entero 1–108 y botCount entero 0–9. Bots más personas/perfiles pendientes no pueden superar 10.
- `start/restart/cancel/reset`: solo TV con fase y roundId vigentes. Start/restart necesitan una persona conectada y 2–10 participantes.

## Mecánica

Todas las solicitudes siguientes incluyen roundId y revision vigentes. Solo personas participantes pueden enviarlas; la TV no puede jugar.

| type | Campos adicionales | Validación |
| --- | --- | --- |
| play | cardId, color para comodín manual, announce opcional boolean | Mano propia, turno, carta jugable y color válido |
| draw | Ninguno | Turno; deuda pendiente o ausencia de jugadas; no haber robado ya una jugable ni estar esperando confirmar el pase |
| pass | Ninguno | Turno, awaitingPass activo tras robo completado sin jugada (ordinario o penalización sin salto), ausencia de cartas jugables y ninguna deuda pendiente; nunca permite renunciar a una jugada |
| announce | Ninguno | El solicitante es quien debe avisar de última carta |
| catch | Ninguno | Existe aviso pendiente de otro participante |

Los identificadores de carta y los arrays de cartas jugables son derivados del servidor. Una solicitud atrasada se rechaza con STALE_TURN; un roundId atrasado con STALE_ROUND. Una solicitud duplicada con el mismo requestId por conexión reutiliza su ACK y no repite el efecto. Las acciones de bots/desconexión se ejecutan internamente con las mismas reglas; las personas conectadas no tienen vencimiento de turno.

state publica sala, fase, jugadores, estadísticas, settings, result y game. game incluye revision, turnId, direction, color, pendingDraw, pile (hasta ocho descartes), discardCount, totalDiscarded, deckCount, recycleCount, counts, order, lastEvent, catchable, drawn, awaitingPass y stalled. Cada jugador recibe su propia mano y playable en me.privateData; TV y visitantes no reciben manos. No existe una acción finish ni puntuación aportada por el cliente.

awaitingPass mantiene turnId tras un robo sin jugada, también al pagar una penalización con penaltySkip=false. Solo una acción pass aceptada avanza al siguiente; el cliente muestra una confirmación sin temporizador y con una única acción, sin cancelación, además de un botón inferior que envía pass directamente como alternativa. Ambos se habilitan con el estado autoritativo, sin contar robos en el cliente. Escape o recibir de nuevo el mismo estado no envía acciones ni cierra la ventana; los estados repetidos pueden recuperar una confirmación que haya desaparecido. Si no hay suministro para nadie, la comprobación de cierre espera también el último pase confirmado. Con penaltySkip=true, cobrar la deuda sigue saltando el turno automáticamente; con false permite jugar o confirmar pase, nunca iniciar un segundo robo ordinario.

El transporte añade clientBuild al nivel superior de cada state: huella SHA-256 del código propio del juego y game.json, calculada una vez al iniciar el proceso. No identifica una partida ni cambia sus revisiones. La conexión recuerda la primera huella y recarga la página si llega otra, conservando el token local y sin enviar jugadas. Tolera estados de servidores anteriores sin clientBuild. Esto no instala código nuevo en una pestaña que todavía no incorpora esta comprobación.

recycleCount cuenta exclusivamente restablecimientos del mazo a partir de descartes, dejando fuera la carta superior y todas las manos. Empieza en 0 en cada partida y se representa como «Mazo rehecho» cuando la pantalla dispone de espacio para los contadores. Se sigue publicando y actualizando aunque una mesa compacta lo oculte. Los giros de pantalla y el anclaje del jugador en su móvil son decisiones de presentación y no alteran order ni direction.

No se publica deadline ni se impone un tiempo para jugar, elegir color o robar a una persona conectada. El transporte invoca tick cada 250 ms: pausa de bot aproximada de 1,1 s y recuperación automática de un desconectado tras 8 s desde su detección. Reconectar invalida su automatismo pendiente. Ver [reglas](rules.md).


totalDiscarded es el total acumulado de cartas descartadas durante la partida: incluye la carta inicial (valor 1), suma cada play aceptado y permanece intacto durante robos y reciclados. discardCount sigue siendo el tamaño actual de la pila.

Al finalizar, result.handStats contiene, por ID de participante, maxHandSize (máximo simultáneo) y cardsReceived (siete iniciales más todos los robos efectivos). Lo calcula el dominio y el Hub valida y copia esos valores; no se aceptan estadísticas desde un cliente. Se incluye a todos los participantes de la partida, también bots y desconectados.

result.matchStats contiene cardsPlayed (jugadas aceptadas: totalDiscarded menos la carta inicial automática) y recycleCount (restablecimientos efectivos del mazo). Son enteros seguros no negativos, capturados en el servidor después de la jugada y las penalizaciones finales, también si termina sin ganador. El Hub los valida y copia al resultado que reciben TV y móviles. Se conservan al recuperar una sesión; start/restart descartan el resultado anterior y reinician los contadores. Ninguna acción del cliente puede fijarlos.

## Eventos para presentación

En una jugada aceptada, `lastEvent.pendingDraw` conserva la suma de +2/+4 tras esa carta (0 sin deuda). Esto permite representar la suma incluso cuando una jugada ganadora ya la ha cobrado. En ese caso `lastEvent.draws` enumera exclusivamente `playerId` y `count` de los robos finales, sin valores ni IDs de cartas robadas. Los eventos draw/caught incluyen la cantidad efectiva disponible.

La revisión de game identifica el cambio que se anima. Ni duración de animación, arrastre ni notificación conceden permisos o gobiernan el turno. La interacción de mazo conserva la acción draw del protocolo; soltar una carta conserva play, con las mismas validaciones autoritativas.

`close-room` usa el `roundId` vigente. Desde el selector, una conexión de invitado asociada a la sala puede cerrarla. La TV también puede hacerlo en espera. El cierre invalida las sesiones y devuelve las pantallas a selección. El estado de cada sala incluye `count` con las plazas ocupadas; el máximo se obtiene de la configuración del juego.
