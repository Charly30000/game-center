# Interfaz y sesiones

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

Salas → selector de pantalla → perfil → espera → partida → resultados. Sigue el [flujo común](../../../docs/template-flow.md) y el [contrato](../../../docs/interface-contract.md). Identidad índigo con cuatro colores, portada original y selectores propios. Los avatares autorizados están copiados localmente.

El perfil conserva el input y la selección ante estados ajenos. Avatar aleatorio inicial, cuadrícula de veinte botones cuadrados y selección que retira el teclado. Nombres normalizados únicos en todo el juego. Las listas largas y la configuración tienen desplazamiento interno; no se desplaza la página. La TV desplaza sus listas de participantes y pausa al interactuar.

Varias TV comparten sala, opciones y mesa. Solo ellas configuran, inician, cancelan y piden revancha. El inicio requiere una persona conectada y dos participantes totales; la confirmación resume también bots. Los perfiles pendientes no se incorporan a una partida ya iniciada.

El límite de robo y el número de bots se ajustan con flechas de aumentar y reducir, con la cantidad entre ambas, siguiendo la interacción de Bingo con controles propios de 4 Colors. No requieren escribir números. Las flechas se desactivan en los extremos: 1–108 cartas y 0–9 bots, reduciendo el máximo de bots según las plazas humanas, incluidos perfiles pendientes. El servidor confirma cada cambio y lo sincroniza con las otras TV. Mientras confirma una cantidad se ignoran pulsaciones repetidas y se conserva el foco. El límite se oculta al elegir robo hasta carta jugable.

## Mesa y mano

La TV ve participantes alrededor de una mesa ovalada, conexión, cartas restantes, una flecha circular grande de dirección, color, deuda, mazo y descarte apilado; las caras de manos ajenas permanecen privadas. El asiento activo tiene borde dorado y la etiqueta «SU TURNO», también al invertir el sentido. El móvil ve también a todos los participantes alrededor de su mesa y su mano. Su asiento se sitúa abajo y los demás se colocan siguiendo el orden del servidor, rotando únicamente la presentación; invertir el sentido cambia la flecha, sin recolocar los asientos. La mano conserva desplazamiento horizontal. Los símbolos y números distinguen cartas además del color.

Las cartas de bloqueo y cambio de sentido repiten en ambas esquinas el símbolo central, tanto en imágenes 2D como en los modelos 3D. La esquina inferior está girada media vuelta. Los originales y la regeneración selectiva se documentan en [recursos](../art/README.md#esquinas-de-bloqueo-y-cambio-de-sentido).

En horizontal de poca altura se distribuyen mesa y mano en dos columnas para conservar cartas y tablero legibles. En vertical se conserva la mano bajo la mesa. El cambio de color manual abre un selector integrado con foco contenido, Escape y botón Volver; una revisión nueva invalida una elección pendiente. «¡Última!» arma el aviso antes de jugar; los avisos atrasados y pilladas se validan en servidor.

Fuera de pantalla completa se conservan las preferencias vertical para preparación y horizontal para partida/resultados si la API las admite. En pantalla completa se libera el bloqueo inicial para permitir girar el dispositivo. **Girar pantalla** permite pedir explícitamente la orientación opuesta desde el perfil hasta los resultados. La TV también ofrece el botón de giro manual. [Control común de orientación](../../../docs/interface-contract.md#orientación-y-navegación).

El modo 3D se importa solo durante una partida con efectos activos y sin preferencia de movimiento reducido. Un fallo de WebGL o del GLB conserva el descarte 2D. Desactivar efectos no descarga Three ni modelos. Las manos usan PNG 2D.

## Sonido

4 Colors reproduce 17 archivos WAV locales de `public/assets/audio/`: cartas, robo, cambio de sentido, bloqueo, elección de color, penalización acumulada, última carta, barajado, inicio y final. Diez proceden de recursos CC0 y siete son efectos originales exportados a WAV. Victoria utiliza una versión abreviada de «Victory Fanfare Short», de cynicmusic, de unos 4,77 segundos que suena una sola vez. Conserva arranque y cierre mediante un fundido, siguiendo el carácter de fanfarria enérgica descrito en [audio de Bingo](../../bingo/docs/audio.md) y [audio de Dominó](../../domino/docs/audio.md). La melodía de derrota se conserva. No utiliza archivos ni código de audio de esos juegos. [Créditos y procedencia](../public/assets/audio/CREDITS.md).

Los archivos se cargan y guardan en memoria al activar el sonido; no hay síntesis durante la partida ni música de fondo. Un fallo al descargar o decodificar un efecto no bloquea el juego. Las descargas pendientes no pueden reproducirse tras silenciar, salir o cambiar de sesión.

La TV acompaña los eventos públicos de la mesa. Cada móvil reproduce sus propias jugadas y robos, un aviso de su turno y otro cuando debe confirmar el pase; también diferencia victoria y final de partida. La selección de avatar, confirmación del perfil y errores tienen una respuesta breve. Los sonidos se basan en estados aceptados por el servidor y no alteran turnos ni esperas.

El botón de altavoz en la cabecera activa o silencia solo ese dispositivo; recuerda la elección en `four-colors.audio.muted`. Los efectos están habilitados inicialmente, pero el navegador necesita una interacción para abrir el audio. Si lo bloquea, el botón permite intentarlo de nuevo. Un navegador sin Web Audio conserva el juego completo y oculta el control.

El icono sigue el estado real del contexto de audio. Una suspensión o interrupción del navegador no cambia la preferencia de silencio: al volver al primer plano se intenta reanudar y el siguiente toque puede completar la activación. Las pulsaciones táctiles, su final y los clics pueden desbloquearlo, además del teclado. El altavoz conserva la intención del inicio de la pulsación aunque el contexto se recupere antes del clic, evitando que una pulsación para activar termine silenciando.

Una reactivación que no responde caduca a los 1,5 segundos y permite otro intento. Una pulsación explícita puede sustituir un contexto con activación pendiente; también se reconstruye si se cerró o falló. La creación y reanudación se solicitan directamente durante el gesto. Las respuestas y descargas del contexto anterior no reactivan audio ni borran la caché nueva. Los WAV, los turnos y la partida se conservan. El silencio elegido por el usuario sigue activo al volver de otra aplicación.

Referencia de plataforma: [estados e interrupciones de Web Audio, incluido Safari iOS](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state#resuming_interrupted_play_states_in_ios_safari) y [activación mediante interacción en Chrome](https://developer.chrome.com/blog/autoplay/#web-audio).

Recibir estados idénticos, recuperar una sesión o reactivar el sonido no reproduce eventos pasados. Ocultar la pestaña, desconectar, salir o perder la identidad detiene también los sonidos ya programados. El sonido funciona con cartas 2D, modelos 3D y movimiento reducido, independientemente del interruptor de modelos.

## Recuperación y salida

El rol TV no se guarda. Un token válido recupera al jugador; una credencial caducada vuelve a entrada. Recuperar desde otro dispositivo pide confirmación integrada y revoca la pantalla anterior. Los bots no aparecen como identidades recuperables. No se crean participantes nuevos durante una partida. La TV explica cómo recuperar una identidad humana.

GameCenter permanece visible y confirma salir durante partida; Atrás cierra primero las ventanas y permite volver al selector sin cancelar a los demás. Una desconexión bloquea acciones locales y conserva identidad y mano. No existe límite de tiempo para personas conectadas; el servidor solo automatiza bots y desconexiones según las [reglas](rules.md).

Cada tarjeta de resultados muestra «Máximo en mano» y «Cartas recibidas», calculados por el servidor para esa partida e incluyendo la penalización final. La lista conserva desplazamiento interno para poder ver a todos los participantes.

Sobre la lista, tanto TV como móvil muestran dos cajas permanentes: «Cartas jugadas» y «Mazo rehecho». Resumen y lista usan espacios separados para que los contadores sigan visibles al desplazarse por los participantes. Cartas jugadas cuenta cada jugada aceptada, incluida la última y las cartas vueltas a jugar tras reciclar; excluye la carta inicial automática, el reparto y los robos. Mazo rehecho incluye también un reciclado necesario al cobrar la penalización final. El servidor guarda ambos valores en el resultado y los conserva al recuperar una sesión; cada revancha empieza sus contadores desde cero.

El resultado pertenece al servidor. Otra partida vuelve a repartir a todos los perfiles confirmados, también a quienes perdieron la conexión, con al menos una persona preparada y conectada. Conserva bots y estadísticas y genera un nuevo roundId. Cancelar limpia identidades, reglas y estadísticas solo de esa sala: TV en espera, móviles en selector. Reset devuelve también las TV al selector. Los resultados conservan sus controles ante estados repetidos.


## Gestos, mazo y avisos

Las cartas jugables del turno propio muestran contorno y halo dorados y elevación, sin marcas sobre las caras; las demás permanecen atenuadas. No aparece Pasar turno si existe una carta jugable, incluida la recién robada. Esta prohibición también se valida en servidor.

Cuando el robo termina sin jugada y el jugador conserva el turno, una ventana explica que no hay cartas compatibles y ofrece únicamente «Pasar turno». Se aplica tanto al límite ordinario como al pago de +2/+4 sin perder turno. Además aparece un botón «Pasar turno» debajo de la mano, que envía el pase directamente si la ventana no se muestra. Ambos utilizan el mismo permiso del servidor: robo completado, turno propio, ausencia de deuda y de cartas jugables. El jugador conserva el turno sin límite de tiempo hasta confirmarlo; Escape no cierra la ventana. El foco queda contenido en su único botón y una revisión nueva invalida la confirmación anterior. No se permite seguir robando mientras el servidor espera ese pase.

La ventana se sincroniza antes de los efectos decorativos y después de resolver cada solicitud. Un estado repetido, reconectar o volver a una pestaña visible pueden recuperarla si ha desaparecido; no se limita a un único intento por revisión. El botón inferior permanece independiente de esa apertura y se bloquea mientras se procesa el pase o no hay conexión.

La conexión recuerda la compilación del servidor. Si recibe otra, recarga la página una sola vez antes de entregar el estado al código anterior, conservando la credencial del jugador. Esto permite recuperar mano y pase pendiente cuando la sala sigue activa. Un estado repetido o una reconexión con la misma compilación no recargan. Las pestañas anteriores a esta protección necesitan una recarga manual para incorporarla; cambiar una imagen Docker no sustituye el JavaScript ya ejecutado en una pestaña.

En móvil hay una franja permanente «¡Es tu turno!» o «Espera tu turno», con la acción disponible. Al recibir turno aparece además un aviso de 1,8 segundos; no se repite al robar, recibir estados idénticos o cambiar tamaño. La TV destaca al participante activo alrededor del tablero y la flecha circular se invierte cuando el servidor cambia el sentido.

Se puede tocar una carta jugable o arrastrarla hasta el tablero, con ratón o pantalla táctil. La imagen acompaña el gesto y el destino se ilumina. Mantener brevemente una carta inicia también el arrastre; desplazar horizontalmente dentro de la mano permite recorrer manos largas, y salir hacia el tablero convierte el gesto en colocación. Soltar fuera, Escape, cambio de revisión, desconexión, pestaña oculta o desmontaje cancelan sin jugar. Se evita el clic residual del arrastre. Un comodín manual sigue pidiendo el color antes de enviarse.

Cuando hay espacio, TV y móvil muestran las cartas restantes en una caja bajo el mazo; debajo aparece «Mazo rehecho: N» (abreviado «rehecho: N» en móvil), sincronizado desde el servidor y con etiqueta accesible completa. Cuenta solo los reciclados del descarte y se reinicia en cada reparto nuevo. Debajo de la pila aparece «N descartadas»: total acumulado de jugadas más la carta inicial, sin reiniciarse al reciclar. Su descripción accesible distingue ese total de las cartas presentes en la pila. Ambos grupos reservan filas propias, fuera del área de cartas.

En el modo jugador, si la zona de mesa mide como máximo 480 px de ancho o 300 px de alto, se ocultan visualmente esos contadores y se libera su fila. Esta prioridad de cartas y participantes fue autorizada por el usuario el 21/11/2026; las cantidades siguen actualizadas por el servidor. La decisión depende del espacio real de la mesa, también al girar o entrar en pantalla completa. No se reduce la mano para hacer sitio a las cifras. El mazo conserva la proporción 2:3 para que sus capas decorativas no sobresalgan como bandas vacías; el descarte recupera un tamaño legible. La TV mantiene sus contadores.

El mazo de cartas boca abajo sustituye al botón inferior de robo. Cuando se puede robar, se ilumina con un contorno dorado y muestra «Toca para robar» o «Robar +N»; también admite teclado y nombre accesible. La TV lo representa sin permitir actuar por un jugador. Tras la aceptación, hasta seis reversos decorativos vuelan hacia la mano/asiento del receptor, independientemente del total real; el aviso central informa del total completo y las nuevas cartas propias se destacan. No se revelan cartas robadas a otros dispositivos.

Cada carta jugada vuela desde el asiento del autor hacia el descarte durante unos 540 ms; en el móvil de su autor parte de su mano. Funciona tanto con PNG 2D como con mesa 3D. El último descarte se oculta durante su vuelo para evitar duplicarlo. En 3D, cada carta se coloca por encima del volumen real de la anterior, incluidos números y símbolos en relieve, con separación de seguridad. Durante cargas nuevas o fallidas se oculta el canvas antiguo y se utiliza el descarte 2D actualizado; las imágenes 2D tienen orden de capas explícito. La última jugada puede completar su animación antes de mostrar resultados, sin retrasar el resultado del servidor.

El encuadre 3D del jugador ajusta la cámara ortográfica al volumen proyectado de la pila y a la proporción disponible; conserva margen durante la animación de llegada. Evita recortar o empequeñecer el descarte por usar una altura de cámara fija en un espacio estrecho. El encuadre de TV y los archivos de cartas permanecen sin cambios.

El descarte del jugador busca una ampliación visible del 25 %, tanto en 2D como en 3D. Se miden las cartas realmente proyectadas, incluido el margen de la animación, en lugar del rectángulo transparente completo del canvas. Si hace falta, la pila se desplaza ligeramente dentro de la mesa para aprovechar espacio libre; el límite protege los asientos y contadores. Se recalcula al girar, cambiar la distribución o terminar de cargar el modelo, sin modificar el tamaño del mazo ni el de la mano. La TV conserva su tamaño y posición.

Los cambios de color muestran un panel central ilustrado con el color y nombre elegido. Cada +2/+4 muestra el total acumulado grande en el centro; un +4 combina color y suma en el mismo aviso. Duran hasta 1,8 segundos, no capturan foco ni bloquean acciones, y se actualizan con el siguiente evento relevante. La suma pendiente permanece en la mesa hasta pagarla. El robo también tiene un aviso central con reversos y cantidad.

Una jugada que deja una sola carta muestra «¡Última carta!» con el avatar y una imagen de carta, también para bots. Si la misma jugada cambia de color o acumula deuda, se combina en ese panel para conservar toda la información. Solo se activa ante una transición aceptada a una carta, sin repetirse por estados idénticos. Este aviso visual no sustituye la acción «¡Última!» ni evita la penalización por olvidarla.

Movimiento reducido mantiene estos mensajes y cantidades, pero elimina desplazamientos y pulsos. Pestaña oculta, desconexión y salida retiran vuelos y avisos pendientes. El interruptor de preparación controla los modelos 3D; las animaciones ligeras de cartas se conservan en 2D.
