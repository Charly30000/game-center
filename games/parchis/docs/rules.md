# Reglas y variantes de Parchís

## Mecánica

Toda partida y revancha requiere al menos un jugador humano preparado y conectado al iniciarse. El reparto incluye a todos los perfiles preparados, incluso si se desconectaron antes de empezar, además de los bots configurados. Cada jugador conserva su casa y puede volver mientras exista la sesión. Durante la partida se aplica el relevo de desconexión.

Dos a seis participantes, incluidos bots, ocupan colores distintos de un tablero de 3, 4, 5 o 6 colores. Cada color tiene de una a ocho fichas. Se sale de casa con cinco, se recorre el circuito en el sentido acordado y se entra en el pasillo propio hasta alcanzar la meta con cuenta exacta. La salida es obligatoria si es legal, salvo variante. El seis concede otro lanzamiento; una cuenta sin movimiento legal se consume.

Las capturas fuera de seguros envían al rival a casa y conceden veinte indivisibles. Llegar a meta concede diez con otra ficha. Si un premio no puede contarse se pierde; una captura durante el premio puede generar otro. Los movimientos normales no capturan compañeros. Máximo dos fichas por casilla, salvo meta.

Los seguros permiten coexistir colores. Al sacar una ficha en la salida propia solo puede capturarse si ya había dos fichas en ella. Si solo hay una, permanece protegida, ambas comparten la casilla y no se concede premio de captura. Con dos ocupantes se pueden enviar a casa fichas de otros colores, incluidas las aliadas, pero nunca fichas propias. La variante `exitLastOnly` selecciona la última ficha de otro color en llegar; desactivada, captura todas las de otros colores. No se da prioridad a rivales frente a aliados. Por ejemplo, una roja y una amarilla aliadas en la salida roja permiten que Rojo saque con cinco, envíe la amarilla a casa y deje dos rojas. Si ya hay dos rojas, no puede sacar otra y contará cinco con una ficha que esté fuera si existe un movimiento legal.

La captura de una aliada al salir concede veinte si `exitCaptureBonus` está activada y se registra en capturas, pérdidas, matriz por víctima, probabilidades y aviso de captura. En una salida doble se comprueba la ocupación antes de cada salida: la primera puede compartir con una aliada o rival y la segunda capturarla al encontrarse ya dos fichas.

Las variantes de salida doble se combinan mediante OR: «siempre», «todas en casa» y «primera vez». La segunda ficha solo sale si hay sitio. Empezar con una fuera cuenta como primera salida realizada. Capturar dos en una salida concede una sola cuenta de veinte.

Dos fichas propias forman puente. En seguros bloquean siempre. Si se permite saltar barreras fuera de seguros, esas barreras normales pueden atravesarse sin aterrizar en ellas y el seis solo obliga a romper puentes propios en seguro. Desactivado, también bloquean y obligan los del circuito normal. Se puede activar la barrera mixta de distintos jugadores en un seguro.

## Reglas adicionales

- **Puentes en el pasillo de llegada** (`laneBridges`): dos fichas propias forman un puente también dentro del pasillo coloreado. Bloquea el paso de las demás fichas propias, incluso con salto de barreras activado. El seis obliga a abrir uno de los puentes. Desactivada, dos fichas pueden compartir casilla del pasillo, pero no bloquean el paso; no cabe una tercera.
- **Contar solo 6 tras la primera ficha en meta** (`stopTwelveAfterGoal`): desde que una ficha propia alcanza la meta, el seis cuenta seis casillas y anula cualquier avance extra, tanto de siete como de doce. Antes de esa primera meta conserva el valor configurado. No se activa al entrar en el pasillo ni modifica los premios de diez o veinte. Ambas opciones empiezan desactivadas. Se mantiene el identificador interno histórico por compatibilidad con los mensajes de configuración.

## Orden inicial y casilleros

Todos los participantes, incluidos bots, empiezan en el centro compartido. Cada persona puede elegir una casa libre o volver al centro; la TV controla estas elecciones solo para los bots. Al confirmar el inicio, el servidor asigna sin reemplazo casas libres a quienes continúen en el centro, respetando todas las reservas explícitas. Dos jugadores pueden intercambiar casas pasando por el centro. No se permiten dos propietarios de un color. El orden de juego es independiente del casillero.

El servidor lanza un dado para todos y ordena los resultados de mayor a menor. Solo vuelven a lanzar quienes empatan, compitiendo dentro de su propio grupo: los cincos entre sí, los treses entre sí, etc. Cada desempate vuelve a ordenar de mayor a menor únicamente ese grupo. Si persisten empates, solo se relanzan esos subgrupos, tantas veces como haga falta. Las posiciones ya resueltas y la prioridad entre grupos anteriores permanecen fijas: un seis del grupo de treses no adelanta al grupo de cincos. Los colores permanecen fijos. Cada revancha comienza de nuevo con una tirada de todos y el sorteo no cuenta para las estadísticas de dados.

## Tres seises: tres opciones

El tercer seis se penaliza antes de mover:

1. **Devolver la última ficha movida con el dado:** vuelve a casa la ficha utilizada para la cuenta del segundo seis, aunque ese seis contara siete o doce. Se ignoran las fichas movidas después por un premio de diez o veinte. Después se salta el turno.
2. **Saltar turno sin devolver fichas:** no se mueve con el tercer seis y ninguna ficha vuelve a casa.
3. **Seguir jugando:** se puede utilizar el tercer seis y continuar sin penalización.

La variante que penalizaba la última ficha de cualquier movimiento, incluidos premios, se ha eliminado por petición expresa y el servidor rechaza su antiguo valor `last-moved`.

Cuando corresponde devolver una ficha, vuelve a casa con una animación en línea recta después de terminar el giro del tercer seis. El siguiente jugador espera a que termine ese regreso. Se aplican los ajustes de seguimiento de cámara de TV y de cada jugador. [Tiempos y sincronización](piece-movement.md).

Pasillo y meta protegen siempre la ficha recordada. «Proteger las fichas en seguros frente a tres seises», activada por defecto, también la protege en cualquier seguro del circuito, incluida la salida y el último seguro antes del pasillo. Desactivada, cualquier casilla del circuito permite esta penalización. Se evalúa la posición actual de la ficha recordada, incluso si ella misma avanzó después con un premio; mover otra ficha con un premio no cambia la ficha penalizable. Si está protegida no se sustituye por otra: solo se pierde el turno. El identificador interno histórico `protectLastSafe` se conserva para la configuración, con este alcance ampliado.

## Equipos y final

La TV activa equipos; cada humano elige el suyo desde su móvil y la TV configura los de los bots desde sus tarjetas. Debe haber al menos dos equipos distintos, sin necesidad de tamaños iguales. Cada persona mueve sus propias fichas. Los bots no consideran enemigos a sus compañeros: al puntuar jugadas penalizan una captura aliada, aunque respetan la obligación de sacar con cinco cuando corresponda.

La condición de finalización se elige mediante dos radios excluyentes. «Acabar cuando gana un jugador», predeterminado, termina al llegar el primero y, en equipos, reconoce a todo su equipo. «Acabar si solo queda un jugador» completa la clasificación individual hasta quedar uno sin terminar, también en equipos. Con N participantes, los puestos reciben N−1, N−2, …, 0 puntos. En equipos se suman los puntos individuales y cada integrante recibe el total de su equipo; gana el equipo con más puntos, con empate si corresponde. La primera modalidad concede un punto al ganador o a cada integrante de su equipo, y cero a los demás. Todos los participantes aparecen en los resultados, incluso con cero puntos. Los acumulados se conservan en revancha y se borran al cancelar. [Llegadas, medallas y ejemplos](results.md).

## Valores iniciales y CPU

El movimiento casilla a casilla es permanente. «Seguir la ficha con zoom en la TV» es la última opción de presentación de la modal y empieza activada. Puede desactivarse para mantener la vista completa en TV; las fichas y los tiempos entre acciones son idénticos. No cambia la legalidad, los dados, los premios ni los ganadores. [Movimiento y sincronización](piece-movement.md).

La fuente es [settings.mjs](../domain/settings.mjs): cuatro colores, cuatro fichas, Madera y seis sin fichas en casa = doce. Activados: seguimiento con zoom en TV, final al primer jugador, antihorario, capturar solo la última ficha de otro color al salir, veinte al capturar saliendo, salto de barreras fuera de seguros y proteger las fichas en cualquier seguro frente a tres seises. Tres seises: última ficha del dado. Lo demás empieza desactivado. Resaltado, previsualización por selección y estadísticas permanecen disponibles.

Los nuevos bots tienen dificultad normal. Principiante elige al azar el 85 % de decisiones; normal el 30 %; avanzado utiliza una heurística de progreso, meta, capturas, salidas, seguros y exposición. Siempre eligen movimientos legales y tienen el mismo dado que los humanos, sin acceso a tiradas futuras.

## Referencias

Se revisaron la ayuda y variaciones del APK proporcionado, sin copiar sus recursos o código. Se contrastó la mecánica con [Cayro](https://cayro.es/wp-content/uploads/2025/01/830-ins-830-30-juegos-830-0122-es-en-afl.pdf) y [Ludoteka](https://www.ludoteka.com/clasika/parchis.html). Las variantes solicitadas y documentadas prevalecen.




