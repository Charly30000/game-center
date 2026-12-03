# Parchís

Parchís para una TV compartida y un móvil por persona, con salas públicas, tableros de 3–6 colores, equipos, bots y reglas configurables. Una persona puede jugar contra CPU. Cada participante mueve de una a ocho fichas; el servidor decide dados, movimientos, capturas y ganadores.

## Cómo jugar

1. Entra en una sala y elige Televisión en la pantalla compartida.
2. En cada móvil, entra en la misma sala, elige Jugador y confirma nombre y avatar. Todos aparecen primero en el centro. Después toca una casa libre para elegirla o vuelve al centro para recibir una casa aleatoria al confirmar desde TV; las casas elegidas se respetan. Si se juega por equipos, elige el tuyo. Los nombres son únicos en todo Parchís.
3. Desde TV previsualiza y elige el tablero y tema, activa equipos si quieres y añade/quita bots mediante flechas. Ajusta nivel, casa y equipo de cada CPU desde su tarjeta. Abre «Reglas de la partida» para las variantes. Las fichas siempre se levantan y se posan casilla a casilla. La última opción de la modal, «Seguir la ficha con zoom en la TV», viene activada por defecto: acerca la cámara, sigue el recorrido y vuelve a la vista completa. Puedes desactivarla para mantener el tablero completo en TV sin cambiar el movimiento. Hacen falta dos participantes como mínimo, sin superar los colores, y siempre al menos un jugador real preparado y conectado, también para la revancha.
4. Inicia y espera el sorteo: todos tiran una vez y solo los empatados vuelven a lanzar dentro de su grupo, de mayor a menor, conservando los puestos ya decididos. En tu turno toca o arrastra el dado 3D; en 2D se toca. Al terminar el giro, toca una ficha para ver su destino y tócala otra vez para confirmar. Otra ficha cambia la selección. Puedes usar las fichas del tablero o los botones inferiores, también en móvil vertical; desliza esa fila si no caben todos. Puedes ampliar con los controles +/−, la rueda o dos dedos, arrastrar el tablero y pulsar «Centrar» para recuperar la vista completa. El check «Seguir ficha» viene activado y permite activar o desactivar el seguimiento con zoom en tu móvil durante la partida; recuerda tu elección y recupera el encuadre manual al desactivarlo. Lleva todas a meta con cuenta exacta.
5. Toca las estadísticas del móvil para cambiar entre progreso/puntuación, equipos, dados por jugador, fichas comidas, probabilidades previstas/realizadas y evolución. En vertical ocupan todo el ancho, con mensajes encima y debajo. En TV cambian cada ocho segundos. La TV prepara la revancha o cancela la sesión. Al cancelar, la sala conserva el tablero, tema y reglas elegidas para la siguiente partida; [alcance de la conservación](docs/protocol.md).

El tablero clásico tiene 68 casillas rectangulares numeradas, seguros circulares, pasillos de siete casillas y casas anulares; los demás tamaños amplían esa estructura. Las fichas no muestran números y pueden compartir casilla sin solaparse. Los turnos y las capturas se anuncian en grande durante un instante, y la casa activa permanece destacada. Tocar el aviso de turno lo cierra; en TV también desaparece al lanzar el dado. Las fichas comidas vuelven en línea recta a su casa y las capturas nombran al atacante y a las víctimas, y los nombres del tablero usan cajas contrastadas. El progreso usa barras y dos decimales, con el cálculo documentado en [progreso](docs/progress.md). Temas ilustrados Madera, Jardín, Cosmos, Halloween y Navidad, esta última sin personajes. Los fondos siguen el mismo tema y la TV muestra siempre el tablero antes de empezar, con las elecciones en directo. Cada tema usa un único fondo y una capa SVG con mapas exactos de todos los recorridos, sin duplicar imágenes por tamaño o sentido. En móvil se amplía la zona jugable y el tablero ocupa casi todo el ancho. La partida admite vertical, horizontal y pantalla completa opcional, con modo 2D ligero y modelos 3D temáticos originales creados en Blender. El lanzamiento es una animación determinista, sin motor de física de cuerpos rígidos.

## Reglas y decisiones

[Reglas y tres opciones de penalización por tres seises](docs/rules.md) · [Decisiones confirmadas](docs/decisions.md).

En equipos cada persona mueve sus propias fichas. Al sacar con cinco sobre una salida con dos ocupantes, puede enviarse a casa una ficha aliada de otro color; las propias nunca se capturan. Una sola ocupante sigue protegida. Esta excepción no permite capturar aliados con movimientos normales. Las condiciones de finalización son dos opciones de radio excluyentes, con una siempre seleccionada. «Acabar cuando gana un jugador» es la predeterminada; el ganador recibe un punto y, en equipos, cada integrante del equipo ganador recibe un punto. «Acabar si solo queda un jugador» conserva todos los puestos: con N participantes concede N−1 puntos al primero, reduciendo uno por puesto hasta cero. Los puntos del equipo se suman y cada integrante recibe su total. Hay avisos de llegada y medallas para todos los puestos; los resultados muestran a todos, incluso con cero puntos. [Clasificación y puntuaciones](docs/results.md). «Proteger las fichas en seguros frente a tres seises» viene activado por defecto: conserva la ficha penalizable en cualquier seguro del recorrido. Puede desactivarse en las reglas; pasillo y meta permanecen protegidos.

Las salas son públicas en LAN, sin contraseña, máximo 24, nombres numerados y una disponible por defecto. Las salas se cierran tras una hora sin jugadores humanos conectados. Los avatares de Bingo están copiados con autorización en esta carpeta. El estado es volátil: reiniciar el servidor pierde salas, partidas y sesiones. Un jugador desconectado conserva su identidad; después de 20 segundos en su turno actúa un relevo automático, y puede recuperar el control al volver. Sin observadores la sala pausa su mecánica.

## Sonido

Diez efectos en archivos WAV con grabaciones de fichas y dados de Aidan_Walker y Wuzzy, y fanfarrias de cynicmusic y Cal McEachern, todos con licencia CC0. Dado y movimientos se escuchan en todos los dispositivos que estén en partida; previsualizar fichas nunca emite sonido. Dados, pasos, turnos, capturas, meta y regreso penalizado siguen la animación. Victoria y derrota conservan las fanfarrias completas de 4 Colors: unos 4,77 y 3,67 segundos, respectivamente. La interfaz inicial (salas, roles, perfiles y preparación) siempre permanece en silencio, incluidos clics y errores. El altavoz de la cabecera permite silenciar cada dispositivo y recuerda la elección; el audio de la partida y sus resultados se habilita tras interactuar. [Catálogo, procedencia y funcionamiento](docs/audio.md).

## Desarrollo y operación

Juego 4 del catálogo, ID `parchis`. Proceso independiente bajo demanda; solo el centro publica puerto. Se ha completado la base existente del asistente, sin volver a generarla ni importar sistemas particulares de otros juegos.

[Arquitectura](docs/architecture.md) · [Avatares grandes y cámara](docs/board-camera.md) · [Movimiento de fichas](docs/piece-movement.md) · [Puestos y resultados](docs/results.md) · [Interfaz](docs/interface.md) · [Protocolo](docs/protocol.md) · [Operación y comandos](docs/operations.md) · [Verificación y límites](docs/verification.md) · [Recursos y procedencia](art/README.md).







El selector Televisión/Jugador muestra las plazas ocupadas y el máximo, y permite cerrar la sala con confirmación. Una hora sin jugadores humanos conectados cierra la sala, aunque quede abierta una TV.
