# Protocolo

Ruta /ws/artistisimos → WebSocket interno /socket. Los clientes envían type, requestId y payload. Se admiten 8 KB por petición y 35 mensajes/s. Hay latidos cada 15 s y deduplicación de las últimas 50 peticiones por conexión.

- hello recibe role guest/tv/player, roomId cuando corresponda, token o claimPlayerId y force. El token solo se entrega en el ACK privado.
- create-room crea la siguiente sala numerada; close-room exige roundId vigente y se controla desde el selector o desde TV en espera.
- profile recibe name y avatar; solo jugador en espera.
- settings recibe rounds entero 1–5 y roundId. Se controla desde la TV en espera.
- start/restart/cancel/reset se controlan desde TV y requieren roundId.
- Las acciones de juego incluyen roundId y turn. choose-word lleva index (0–2). board-format permite al artista cambiar el formato portrait, standard o wide al elegir o dibujar. guess lleva text (hasta 100 caracteres y un intento cada 450 ms). ink lleva color (índice de paleta), width (3, 7 o 14) y points (entre 1 y 16 pares de enteros en 0–1000). clear vacía la pizarra. El artista elige y dibuja. Los demás envían intentos.

state publica fase, sala, jugadores, estadísticas, settings, result, serverNow y game. game contiene ronda, turno, artista, fase del turno, deadline, formato de pizarra, máscara, aciertos, chat y puntos. answer se publica al revelar el turno. me.privateData del artista contiene options al elegir o word al dibujar. El acierto se publica como aviso con puntos sin incluir el texto enviado. Un invitado carece del estado de partida.

Tras identificar o recuperar una TV o al artista, state incluye drawing con revision y batches de la pizarra actual. Las demás actualizaciones de dibujo usan mensajes drawing con roundId, turn, revision y batch del estilo [color, width, points], o batch nulo para limpiar. Los lotes de salida usan coordenadas centradas y grosores en el mismo espacio de dibujo. Al cambiar el formato, state publica game.format y game.boardScale para volver a trazar con una escala uniforme. Solo la TV y el artista reciben los mensajes de dibujo. Los trazos se acotan a 18 000 puntos, 4 000 lotes y una extensión máxima de 16 000 unidades desde el centro. Las revisiones empiezan de cero en cada turno.

ACK/error conservan requestId. revoked invalida la pantalla anterior. Repetir un ID con el mismo mensaje no repite la acción; cambiar contenido se rechaza. Después de una desconexión, las acciones sin confirmar caducan.
