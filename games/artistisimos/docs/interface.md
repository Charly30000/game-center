# Interfaz y sesiones

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

Salas → selector de pantalla → perfil → espera → partida → resultados. Sigue el [flujo común](../../../docs/template-flow.md) y el [contrato](../../../docs/interface-contract.md). El perfil conserva el borrador y la selección ante estados ajenos. El avatar inicial es aleatorio, elegirlo retira el teclado y el nombre normalizado es único en el juego.

La TV inicia tras confirmar los perfiles preparados y exige al menos uno conectado. Los perfiles confirmados sin conexión también conservan su plaza. El rol TV se elige en cada apertura. Un token válido recupera la identidad del jugador. Tomar una identidad conectada exige confirmación y revoca la pantalla anterior. Las nuevas altas quedan reservadas al vestíbulo. Volver o salir desde el logo durante la partida requiere confirmación. Cancelar borra la sesión, devuelve las TV a espera y los jugadores al selector.

Solo el jugador solicita pantalla completa. Durante la preparación se prefiere la orientación vertical. Al empezar la partida se libera el bloqueo para poder girar el dispositivo. Durante la partida en pantalla completa, «Girar pantalla» pide al navegador cambiar a la orientación opuesta. Si el navegador rechaza la petición, se indica que puede girar el dispositivo manualmente. Fuera de pantalla completa aparece el icono «Volver a pantalla completa» cuando el navegador ofrece esa función.

Durante la partida, Volver y el nombre de la sala comparten la cabecera con Game Center. Al comenzar cada turno, un mensaje grande identifica al artista. El reloj muestra los segundos restantes.

La clasificación durante el turno y al finalizar la partida se muestra en la TV. Durante el turno incluye a todos los participantes con su puesto, puntos y estado. Va a la izquierda del lienzo o debajo en pantallas estrechas y verticales. El jugador puede ver sus propios puntos en su dispositivo.

Al ganar puntos, aparece un «+X» verde junto al total del jugador en la clasificación. Si la misma persona gana más puntos mientras el indicador sigue visible, se suman en el mismo aviso. El artista recibe su propio aviso cuando le corresponden puntos.

Las flechas de la sala permiten cambiar el número de rondas. El artista ve la palabra arriba, elige entre tres grosores y puede borrar toda la pizarra con un botón. Cuando cambia el espacio disponible, la pizarra adopta el formato vertical, estándar o panorámico que corresponda. Los trazos se conservan al ajustar su escala de forma uniforme y el cambio se sincroniza con las TV. En pantallas táctiles y estrechas, «Color y grosor» abre un panel flotante. La barra queda debajo del lienzo en vertical y a la derecha en pantallas bajas y horizontales. El chat conserva el borrador al abrir el teclado y compacta la cabecera cuando queda poca altura.

El botón de sonido guarda la elección en cada dispositivo. La reproducción se habilita con la primera interacción con la página. Las animaciones respetan la preferencia del dispositivo por reducir el movimiento. El resultado muestra los puntos de la partida y las estrellas conservan las victorias de la sesión.

El campo de respuesta recibe el foco al aparecer en cada turno de adivinanza, siempre que no haya un diálogo abierto. Si el jugador cambia el foco, las pistas y los mensajes respetan su elección.

Al acertar, solo ese jugador ve un modal con los puntos ganados en el turno. Puede cerrarlo con «Continuar» o Escape y el aviso queda visible en el chat. El modal se cierra al cambiar de turno o llegar a los resultados. El reloj y la partida siguen avanzando mientras está abierto.
