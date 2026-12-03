# 4 Colors

Juego de cartas familiar para 2–10 participantes, con TV compartida y una mano privada en cada móvil. Combina colores, números y símbolos; gana quien se queda sin cartas. Una persona puede jugar contra bots. Reparto, reglas, turnos y resultados pertenecen al servidor.

## Decisiones iniciales

- Catálogo número 3, ID `four-colors`. Solo el centro publica puerto.
- Salas independientes públicas en LAN, numeración automática, una por defecto, máximo 24; cierre desde el selector y caducidad tras una hora sin jugadores conectados. Confirmadas por el usuario el 20/11/2026.
- 2–10 participantes totales, al menos una persona preparada y conectada al comenzar. Los bots no expulsan personas ni perfiles pendientes.
- Nombres normalizados únicos en todo el juego, también entre salas, de 3–40 caracteres. Avatar inicial aleatorio.
- Copia de avatares de Bingo autorizada explícitamente el 20/11/2026; archivos locales independientes.
- Base ya generada por el usuario mediante el asistente del proyecto; se ha completado sin sobrescribirla ni volver a ejecutar el generador.
- Preparación con preferencia vertical y partida con preferencia horizontal fuera de pantalla completa; en pantalla completa el jugador puede girar libremente entre ambas. La distribución se adapta sin cambiar la partida.
- Varias TV sincronizadas. Cartas apiladas en 2D o GLB de Blender, efectos activados por defecto y alternativa estática. Las manos usan PNG legibles.
- Mesa de TV y móvil con jugadores alrededor, flecha de dirección y asiento activo dorado. En cada móvil el propio jugador queda abajo, manteniendo el orden del servidor. Incluye franja de turno, arrastre, mazo táctil y avisos centrales de color/penalizaciones; vuelos también en 2D. Ver [interacción de mesa](docs/interface.md#gestos-mazo-y-avisos).
- Durante la partida se muestran los restablecimientos del mazo y el total acumulado de cartas descartadas cuando la mesa tiene espacio. En pantallas de jugador pequeñas se priorizan cartas y participantes, ocultando esos contadores. En resultados aparecen el total de cartas jugadas y las veces que se rehízo el mazo; cada participante conserva además su máximo simultáneo en mano y el total de cartas recibidas durante esa partida.
- Estado en memoria, sin persistencia tras reiniciar el servidor. 17 efectos sonoros en archivos WAV propios del juego (recursos CC0 y composiciones originales), con silencio independiente guardado por dispositivo. Ver [sonido](docs/interface.md#sonido).

## Reglas y opciones

Baraja de 108 cartas, 7 por participante. No se puede pasar con una carta jugable, tampoco después de robar; las cartas jugables se destacan con borde y halo dorados y elevación durante el turno propio. Si el robo ordinario termina sin jugada, el turno se conserva hasta confirmar el pase en una ventana o con el botón «Pasar turno» debajo de la mano. Antes de empezar se configuran acumulación desactivada, del mismo tipo o mixta (+2/+4 en ambos sentidos), pérdida de turno al pagar, color elegido o aleatorio, robo hasta jugable o con límite editable (2 por defecto) y hasta 9 bots dentro de las 10 plazas.

El +4 puede jugarse sin deuda aunque haya otras cartas del color activo en la mano. Para responder a una penalización, se respetan las opciones de acumulación. [Reglas completas y diferencias con la referencia](docs/rules.md). Cada mano constituye una partida y tiene su ganador y puntuación; la revancha conserva las estadísticas. No se usa un objetivo automático de 500 puntos.

No se incorporan personas nuevas durante una partida, pero se puede recuperar una identidad humana existente. Las personas conectadas juegan sin límite de tiempo ni cuenta atrás. Solo se automatiza a los bots y, tras 8 segundos, a personas desconectadas. Los bots actúan aproximadamente cada 1,1 segundos. Cuando se agota el mazo se recicla solo el descarte conservando su última carta y sin tocar manos. «Mazo rehecho» cuenta esos restablecimientos desde cero en cada partida.

Pagar +2/+4 sin perder turno permite jugar o confirmar pase si no hay jugada; no abre otro robo ordinario. Las conexiones detectan un cambio de compilación del servidor y recargan conservando la credencial, para evitar seguir ejecutando una pantalla anterior. Las pestañas que aún no incorporan esa detección requieren una recarga manual. Ver [interfaz](docs/interface.md#gestos-mazo-y-avisos) y [operación](docs/operations.md).

La TV inicia con confirmación integrada. Otra partida conserva identidades conectadas, bots y estadísticas; cancelar limpia la sesión y deja las TV en espera. El despliegue no se ha ejecutado ni se han reiniciado servicios existentes.

[Arquitectura](docs/architecture.md) · [Interfaz](docs/interface.md) · [Protocolo](docs/protocol.md) · [Operación](docs/operations.md) · [Verificación](docs/verification.md) · [Recursos](art/README.md).

El selector Televisión/Jugador muestra las plazas ocupadas y el máximo, y permite cerrar la sala con confirmación. Una hora sin jugadores humanos conectados cierra la sala, aunque quede abierta una TV.
