# Reglas de 4 Colors

Referencia consultada el 20/11/2026: [instrucciones oficiales clásicas de Mattel](https://service.mattel.com/instruction_sheets/W2085.pdf) y [edición española/inglesa de 108 cartas](https://service.mattel.com/instruction_sheets/42001.pdf). Establecen 2–10 jugadores, reparto de 7 y las funciones de números, bloqueo, sentido, +2 y comodines. El nombre y las ilustraciones de esta implementación son propios; la imagen aportada se utiliza solo como referencia de composición.

## Partida

- 108 cartas: por color, un 0 y dos de cada 1–9, bloqueo, cambio de sentido y +2; además cuatro cambios de color y cuatro +4. Son 54 caras distintas y un reverso.
- Se necesitan 2–10 participantes contando bots y al menos una persona preparada y conectada. Se reparten 7 cartas. La primera carta de mesa es numérica: decisión propia para empezar sin efectos especiales. El orden inicial es el de entrada en la sala y el mazo se baraja en servidor.
- Se juega una carta del color activo, del mismo número/símbolo, o un comodín. Un +4 sin deuda puede jugarse aunque se tengan otras cartas del color activo: es una variante propia, sin faroles ni procedimiento de desafío. Durante una deuda se aplican las opciones de acumulación.
- Bloqueo salta al siguiente. Cambio de sentido invierte el orden. Con dos participantes, ambos devuelven el turno a quien los juega.
- Los comodines cambian el color según la opción elegida. El +2 o +4 abre una deuda al siguiente, que puede pagarla o acumular si las reglas lo permiten.
- Gana quien vacía su mano. Si su última carta impone una deuda, el siguiente roba la suma antes del cálculo del resultado; ya no puede responder tras la jugada ganadora.

## Configuración desde TV

Las opciones se validan en servidor y se comparten entre las TV. Se bloquean durante partida y resultados; revancha conserva las mismas reglas.

| Opción | Valores | Predeterminado |
| --- | --- | --- |
| Acumulación | Ninguna; mismo tipo; mixta | Ninguna |
| Perder turno al pagar | Sí / no | Sí |
| Cambio de color | Elegido / aleatorio | Elegido |
| Robo sin jugada | Hasta jugable / hasta un límite | Límite |
| Límite de robo ordinario | Entero de 1 a 108 | 2 |
| Bots | Entero de 0 a 9, sujeto a las plazas ocupadas | 0 |
| Modelos y animaciones | Activados / desactivados | Activados |

Las acumulaciones y el robo de varias cartas son variantes propias. «Mismo tipo» permite +2 sobre +2 o +4 sobre +4; «mixta» permite también +2 sobre +4 y +4 sobre +2. Durante una deuda no se exige color al responder con una penalización compatible. Ningún bloqueo o cambio de sentido evita la deuda. Pagar retira la suma completa; el límite ordinario no reduce penalizaciones. Si no se pierde turno, quien paga puede jugar con su mano ampliada; si no tiene jugada, confirma el pase. Pagar una penalización no da derecho a iniciar otro robo ordinario en el mismo turno.

## Robar y reciclar

El robo ordinario solo está disponible sin una carta jugable. Se extraen cartas de una en una hasta encontrar una jugable o alcanzar el límite; con «hasta jugable» se ignora ese límite. Encontrar una carta jugable detiene el robo y obliga a jugar esa carta; no se permite pasar con una jugada disponible. El servidor rechaza el pase incluso si el cliente fabrica la solicitud. Si se alcanza el límite o se agota el suministro sin encontrarla, se conserva el turno hasta que el jugador confirme «Pasar turno» en una ventana explicativa con esa única acción, sin cancelación ni cierre con Escape. El mismo pase está disponible directamente debajo de la mano como alternativa si no aparece la ventana. Durante esa espera no se puede seguir robando. Los bots y jugadores desconectados confirman mediante su automatismo habitual. La pérdida de turno configurada al pagar una penalización sigue aplicándose al cobrarla.

Al vaciarse el mazo se barajan todas las descartadas excepto la última, que permanece con el color activo intacto. Puede reciclarse en medio de una penalización. Si todas las demás cartas están en manos y no queda suministro, se roban solo las disponibles: nunca se crean cartas ni se espera indefinidamente. Si todos pasan por falta de suministro sin mover la mesa, termina sin ganador ni puntos. Una jugada o un robo efectivo reinicia esa comprobación.

El indicador «Mazo rehecho: N» aparece en TV y en mesas de jugador con espacio suficiente. En mesas pequeñas se ocultan los contadores para priorizar cartas y participantes, según la [distribución de interfaz](interface.md#gestos-mazo-y-avisos). Empieza en 0 por partida y aumenta una vez por cada agotamiento que obliga a barajar el descarte. No cuenta el barajado inicial ni un intento sin suficientes descartes. Solo vuelven a robo cartas ya jugadas, nunca cartas que todavía estén en manos; la superior permanece sobre la mesa.

Debajo del descarte se muestra su total acumulado: empieza en 1 por la carta inicial de mesa, aumenta con cada jugada aceptada y no baja al reciclar la pila. Se diferencia del número actual de cartas sobre la mesa. Robar no aumenta ese total; la misma carta puede sumarse de nuevo cuando se vuelve a jugar tras un reciclado.

## Última carta y puntuación

Con dos cartas se puede activar «¡Última!» antes de jugar. Si se omite y queda una carta, se abre una ventana hasta la siguiente jugada, robo o pase: quien olvidó avisar puede corregirlo con «¡Última!», o un rival puede pulsar «¡Te pillé!» y hacerle robar dos. La primera acción válida recibida por el servidor decide y actualiza la revisión. Los bots avisan al jugar su penúltima carta.

Cada mano es una partida completa, sin objetivo automático de 500 puntos. Su ganador suma las cartas de los demás: números por su valor, acciones de color 20 y comodines 50. Las victorias y puntos se acumulan en «Otra partida». Cancelar borra estadísticas e identidades de esa sala.

Al finalizar se muestran dos estadísticas por participante, también para bots: **Máximo en mano**, mayor cantidad simultánea; y **Cartas recibidas**, total que pasó a su mano. Ambas incluyen las siete iniciales y todos los robos realmente disponibles, incluidos castigos y la penalización de la última jugada. Jugar una carta no reduce el total recibido. Estas estadísticas son de esa partida y vuelven a siete en la siguiente, independientemente de puntos y victorias acumulados.

El resumen general final muestra **Cartas jugadas**, número de jugadas aceptadas sin la carta inicial automática (equivale a `totalDiscarded - 1`), y **Mazo rehecho**, número de reciclados efectivos. Volver a jugar una carta reciclada cuenta como otra jugada. Robar o repartir no aumenta Cartas jugadas. El resumen incluye la jugada ganadora y los reciclados al pagar su penalización; también se muestra si la partida termina sin ganador por falta de suministro. Ambos contadores son exclusivos de esa partida y vuelven a cero en la revancha.

## Bots y continuidad

Los bots se muestran en preparación, ocupan plazas y reservan nombres globalmente, incluso entre salas. No desplazan personas ni perfiles pendientes y no se recuperan como identidad humana. Solo consultan su propia mano y el estado público: prefieren cartas de color de mayor puntuación, conservan comodines y eligen el color más abundante de su mano.

Hay una pausa aproximada de 1,1 segundos entre sus decisiones. Una persona conectada puede decidir, elegir color y robar sin límite de tiempo; no existe vencimiento de turno ni cuenta atrás pública. Si se desconecta, el servidor espera 8 segundos desde detectar esa desconexión antes de una jugada automática. Reconectar cancela ese automatismo mientras el jugador siga conectado. La identidad y mano siguen recuperables. Las salas caducan tras una hora sin jugadores humanos conectados. El centro retira el proceso del juego tras 24 horas sin conexiones.
