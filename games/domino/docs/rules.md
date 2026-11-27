# Reglas de Dominó

## Modalidad elegida

Individual, siete fichas por asiento, doble seis (0–6). En preparación la TV puede añadir o quitar de cero a siete bots, con un máximo de ocho participantes entre personas y bots. Los perfiles humanos, incluidos pendientes y desconectados, reservan plaza y no se desplazan al añadir bots. Se necesita al menos una persona preparada y conectada: los bots no inician una partida por sí solos. Para 2–4 participantes se usa un juego de 28 fichas; para 5–8 se mezclan dos juegos completos: 56 fichas, con dos copias identificables de cada combinación. Esta ampliación es una adaptación solicitada para este juego; no se presenta como reglamento de competición.

Si solo hay una persona conectada y no se han configurado bots, el servidor añade un rival automático al iniciar, siempre que quede una plaza sin reservar. Se registra como un bot y el contador pasa a uno. Los bots tienen nombres normalizados únicos en todo Dominó, también entre salas, se muestran en preparación y resultados y no son identidades recuperables. La revancha conserva sus identidades, puntos y victorias; cancelar o restablecer la sesión los elimina y deja el contador en cero.

El servidor baraja con azar criptográfico y guarda las manos y el pozo. Quien tiene el doble más alto debe abrir con él. Si no se ha repartido ningún doble, sale la ficha de mayor suma. Los empates entre copias los resuelve el orden de asiento. Esta salida se repite en cada nueva partida. Después se sigue el sentido horario indicado por la flecha circular alrededor de la mesa.

Cada turno coloca una ficha en cualquiera de los dos extremos, haciendo coincidir los valores. Los dobles se muestran cruzados y no abren ramificaciones. Si no hay jugada se roba de una en una, hasta obtener una ficha válida o agotar el pozo. No se permite robar con jugada ni pasar mientras queden fichas en el pozo. Con cuatro u ocho personas se reparten todas las fichas y no hay pozo desde el comienzo.

La interfaz permite elegir una ficha boca abajo entre todas las posiciones restantes del pozo. El servidor extrae exactamente esa posición de su baraja previamente mezclada. Sus valores permanecen ocultos hasta que llegan a la mano del receptor. Los círculos amarillos y la animación de colocación solo representan jugadas válidas confirmadas; no cambian las reglas.

## Fin y puntuación de la casa

Gana la partida quien vacía su mano. Si todos pasan consecutivamente con el pozo agotado, gana la menor suma de puntos en mano. Un empate de menor suma concede un punto acumulado a cada empatado y cuenta como victoria compartida para todos ellos. Es una regla propia de este juego. El ganador único suma los puntos que quedan en las manos de sus rivales; el blanco vale cero. Cada reparto es una partida completa, sin número de rondas ni objetivo acumulado obligatorio. En resultados, la TV elige «Otra partida» para barajar y repartir de nuevo conservando los puntos y victorias acumulados de los participantes conectados, o «Cancelar» para vaciar la sesión, mantener las TV en espera y devolver los jugadores a selección, como Bingo. Las tarjetas de ganadores muestran sus puntos y victorias acumulados.

Las desconexiones conservan mano, asiento y turno. Si le toca a una persona desconectada, se espera su recuperación; no se sustituye por un bot ni se juega en su nombre. Una partida cancelada se borra sin adjudicar resultados. Estado en memoria, sin persistencia tras reiniciar.

## Referencia consultada

La distinción entre puntos en mano, premios acumulados y variantes de desempate se desarrolla en [ganadores, puntos y empates](scoring.md).

### Colocación en la mesa

[Pagat: Connecting Games](https://www.pagat.com/domino/connecting.html), consultada el 10 de noviembre de 2026, describe la cadena de dos extremos, las mitades compatibles en contacto y los dobles cruzados. [Masters Traditional Games: reglas de dominó](https://www.mastersofgames.com/rules/dominoes-rules.htm) explica el trazado serpenteante para ajustarlo al espacio. La elección de extremo pertenece al jugador si ambos son válidos.

Como decisión de interfaz solicitada, cada ficha queda fija al colocarla. La primera aparece en el centro; los dos brazos se extienden por mitades opuestas del tapete y giran cerca de sus bordes. Se reserva desde el principio espacio para un máximo de 56 fichas con escala constante, sin recentrar la cadena ni mover lo ya jugado. Las fuentes sustentan la conexión, los dobles y los giros; esta distribución fija concreta es propia del videojuego.

[Pagat: Draw Dominoes](https://www.pagat.com/domino/line/draw.html), consultada el 9 de noviembre de 2026. Describe las reglas y varias variantes de salida, robo, reparto y puntuación. Las decisiones de este documento son la modalidad concreta de este videojuego; el uso de dos juegos de fichas, el rival automático y el flujo de revancha son adaptaciones propias.

También se contrastaron la salida con doble mayor, el sentido horario, el cierre y la suma de puntos con [DominoGames: Draw y Block](https://www.dominogames.com/rules.html). Los repartos y condiciones de robo difieren entre fuentes y modalidades; por eso aquí se fija explícitamente una sola variante.
