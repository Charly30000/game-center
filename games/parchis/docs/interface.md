# Interfaz y sesiones

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

Salas → selector de pantalla → perfil → preparación → sorteo inicial → partida → resultados. Se conserva el [flujo común](../../../docs/template-flow.md) y el [contrato de interfaz](../../../docs/interface-contract.md).

## Preparación y equipos

La TV elige tablero de 3/4/5/6 colores, uno de cinco acabados ilustrados, juego por equipos y cantidad de bots mediante flechas. Cada bot nuevo empieza en dificultad normal. Su tarjeta permite cambiar dificultad, equipo y casillero; la TV no cambia los equipos o casilleros humanos. Al bajar la cantidad de bots se retiran los últimos añadidos. Las tarjetas toman la altura de su contenido y sus selectores; tanto agrupadas por equipos como sin grupos, las filas no pueden solaparse.

Todos aparecen inicialmente en el centro compartido, que admite a todos a la vez. Después de confirmar su perfil, cada persona ve un parchís virtual con avatares grandes y selecciona una casa libre tocándola. También puede volver al centro para intercambiar o dejar su posición al azar; al confirmar desde TV solo se sortean las casas libres para quienes sigan ahí. El servidor reserva la elección de forma atómica, conserva el color y rechaza casas ocupadas. Desde ese móvil elige también su equipo. Si se juega por equipos, la TV agrupa las tarjetas dentro de recuadros de equipo. Varias TV comparten instantáneamente la configuración. El servidor publica `startAvailability`: los botones de inicio y revancha permanecen desactivados mientras falte una persona preparada y conectada o el mínimo de participantes. La confirmación de inicio se invalida también si esa persona se desconecta con el diálogo abierto. El título del botón indica el motivo.

El selector ofrece Madera, Jardín, Cosmos, Halloween y Navidad. Navidad solo contiene decoración, luces, abeto, nieve y regalos, sin personajes. La TV mantiene siempre visible el tablero de preparación, con jugadores en casas o centro sincronizados en directo, sin botón de ampliación. Los fondos propios de Parchís siguen el tema elegido. El tablero mostrado al jugador para elegir casa es el mismo que se utilizará en la partida. Se dibujan casillas, casas, metas, seguros y números como SVG sobre un único fondo del tema. Tamaño y sentido no requieren imágenes adicionales. El recorrido pasa de escala 0,86 a 0,94; se conservan las casas y el espacio exterior de nombres.

Las variantes están en una modal accesible. «Final de la partida» agrupa los radios «Acabar cuando gana un jugador» y «Acabar si solo queda un jugador»: siempre hay uno seleccionado, inicialmente el primero. Cambiar la selección sincroniza ambas condiciones juntas en todas las TV, también con la modal abierta. El número de fichas se modifica exclusivamente mediante sus dos botones; el título y el valor pertenecen a un grupo, sin la activación implícita de una etiqueta HTML. Tocar otras partes no incrementa ni reduce el número. Se conservan foco y desplazamiento al recibir estados.

## Sorteo y turno

Al iniciar se lanza automáticamente un dado por participante, incluidos los bots. Se muestran todos los dados y sus resultados. Después solo se animan los dados de quienes siguen empatados, identificando su grupo; los demás conservan el dado y el puesto conseguido. Los desempates se resuelven de mayor a menor dentro de cada grupo, manteniendo la prioridad de las tiradas anteriores, hasta que todos los puestos están decididos. La pantalla indica los puestos que siguen empatados y los ya fijados. Los colores elegidos no cambian al ordenar. Las tiradas de sorteo no se suman a las estadísticas de la partida.

Un aviso grande superpuesto anuncia cada turno durante un instante en TV y en el móvil activo. En móvil vertical se centra sobre el tablero, usando su misma altura para que las estadísticas y la fila inferior de fichas no cambien su posición. La TV y la vista horizontal conservan el centrado sobre la zona completa de partida. La casa correspondiente permanece resaltada en el tablero. Los nombres se muestran en cajas claras opacas con texto oscuro y negrita, en preparación y partida. Las casas superiores tienen su etiqueta encima; en el tablero de seis colores, las casas laterales usan el margen exterior y admiten dos líneas. Los nombres largos se abrevian visualmente y conservan el texto completo accesible. Las capturas muestran «Ficha comida» en TV y móviles implicados. El aviso de turno se puede cerrar tocándolo o mediante su control accesible de teclado; ese toque solo cierra el aviso y no lanza el dado ni mueve fichas. Mantiene el cierre automático y, en TV, se cierra también en cuanto empieza el lanzamiento. Una vez cerrado no reaparece en el mismo turno. El aviso de captura indica quién come y a quién, incluyendo ambas víctimas si las hay. No se repite el aviso por actualizaciones de estado ni por cada seis del mismo turno; los eventos caducan. La columna lateral se reserva a estadísticas e instrucciones, sin listado redundante del jugador activo.

## Fichas y ayudas

Los avatares de las casas se mantienen grandes también durante la partida, usando el mismo cálculo de tamaño que en preparación, incluso con seis jugadores. Esta condición y los controles de ampliación, desplazamiento y centrado del jugador están documentados en [avatares y cámara](board-camera.md). La cámara es local y conserva su posición al recibir estados; un gesto de cámara no cuenta como toque de ficha.

Las fichas no muestran números y usan borde oscuro, aro marfil y reflejo para distinguirse también sobre casillas de su color. Dos en una misma casilla se colocan una al lado de otra a lo largo del lado ancho de la casilla, sin solaparse. La casa conserva las posiciones apropiadas para una a ocho fichas.

Primero se toca una ficha legal: se selecciona y aparece su recorrido y un destino fantasma. Un segundo toque sobre esa misma ficha confirma el movimiento. Tocar otra ficha cambia la selección sin mover la anterior. Se puede seleccionar directamente sobre el tablero o mediante los controles alternativos sin numeración, tanto en vertical como en horizontal, con el mismo comportamiento y etiquetas accesibles. En móvil vertical estos botones ocupan una franja inferior de altura fija, con objetivos táctiles de 44 píxeles y desplazamiento horizontal para acceder a todas las fichas. Las ayudas solo aparecen en el móvil de turno, nunca en TV.

Durante el giro no hay fichas seleccionables ni destinos, y se conserva la posición pública previa de las fichas, incluso si el resultado conlleva penalización. Al terminar, el servidor revela el estado y las jugadas disponibles. Después de una animación de movimiento, los controles de un premio vuelven a estar disponibles sin requerir otro mensaje de red.

Las fichas siempre se levantan y se posan en cada casilla. La última opción de la modal es «Seguir la ficha con zoom en la TV», activada por defecto: la TV acerca la cámara, sigue cada recorrido y vuelve al tablero completo. Desactivada, la TV conserva la vista completa y las fichas mantienen su animación. El jugador tiene un check «Seguir ficha», activado por defecto y modificable durante la partida, que recuerda su elección en el navegador y recupera su encuadre manual al desactivarlo. Los controles esperan a que termine el movimiento y el resultado de una jugada ganadora espera también al regreso de la cámara. Véanse [movimiento, tiempos y referencia inspeccionada](piece-movement.md).

Al capturar, la víctima vuelve en línea recta a su posición de casa después del aterrizaje del atacante. En TV, el seguimiento acompaña ese regreso y encuadra juntas las víctimas de una captura múltiple; el jugador también sigue ese regreso si mantiene activado su propio check. El servidor impide la siguiente acción hasta terminarlo.

## Llegadas y resultados

En «Acabar si solo queda un jugador», cada llegada se anuncia con nombre y medalla numerada en TV y móviles. Las casas del tablero conservan las medallas de quienes han terminado. Hay una medalla por puesto, hasta el total real de participantes, en todos los tamaños de tablero. Los avisos esperan al aterrizaje y se muestran completos antes del siguiente turno o del resultado final.

Los resultados muestran a todos los participantes de la ronda, también con cero puntos, ordenados por llegada. Cada tarjeta distingue puesto, equipo, puntos de la partida y acumulado; la estrella muestra los puntos acumulados de la sesión. Las tarjetas no reducen la altura de nombres y puntos para encajar en una fila fija. En TV caben todos los jugadores sin scroll; en móvil el listado se desplaza internamente hasta la última tarjeta. Cabecera y acciones usan paneles contrastados con el fondo del tema. [Puntuación individual y compartida](results.md).

## Dado y estadísticas

El dado 3D se toca o se lanza arrastrando; el dado 2D se toca. Cada tema tiene un modelo GLB original creado en Blender: madera, hojas de jardín, estrellas de cosmos, naranja/violeta de Halloween y verde/rojo con copos de Navidad sin personajes. El servidor genera el número con azar criptográfico. El arrastre solo aporta un vector acotado para la trayectoria visual, sin modificar probabilidades. Número, semilla, duración e instante autoritativo son compartidos por TV y móviles. No se usa un motor de cuerpos rígidos. Las animaciones se pausan en segundo plano y recuperan la posición temporal al volver. Three.js y el GLB elegido se cargan solo al activar 3D. En 2D no se solicitan esos recursos. WebGL renderiza al cambiar o durante el giro, se pausa en segundo plano y se libera al salir; si no está disponible se mantiene el dado 2D. Los efectos de audio se reproducen desde archivos WAV CC0; el altavoz de la cabecera controla el silencio local. [Catálogo y comportamiento por dispositivo](audio.md).

El progreso usa barras y porcentaje con dos decimales sobre todo el recorrido, siguiendo la [fórmula comprobada en la app](progress.md); casa cuenta cero y salida uno. Las metas se indican aparte y el 100,00 % exige todas las fichas en meta. También hay barras por equipo. La TV cambia automáticamente de estadísticas cada ocho segundos y el móvil cambia al tocarlas. Se muestran los [apartados y cálculos comprobados de la app](statistics.md): progreso con puntuación, distribución por jugador, capturas por víctima, probabilidad teórica y capturas realizadas, y evolución con leyenda. Los premios fijos y la protección de salida intervienen en la previsión.

Las barras de progreso aprovechan todo el ancho de su bloque, con el nombre y el porcentaje encima y las metas/puntuación debajo. En fichas comidas, los bloques de jugadores se reparten en filas según el espacio disponible; dentro de cada bloque, las cantidades y fichas de los otros jugadores se ajustan también en varias líneas. El nombre y el total pueden pasar a líneas distintas en paneles estrechos.

La TV muestra las estadísticas de todos los jugadores a la vez en cada apartado, sin zonas de scroll: dispone de una columna más ancha en horizontal, una presentación compacta y un ajuste medido al espacio disponible cuando es necesario. El ajuste incluye las cantidades por víctima y la leyenda de evolución. Los listados del móvil conservan su desplazamiento interno.

En móvil vertical, el tablero ocupa el máximo ancho posible y las gráficas usan el ancho completo debajo. Las instrucciones aparecen justo encima de la caja y el último registro justo debajo, seguido de la franja de fichas. Se reserva su espacio aunque no haya movimientos disponibles para evitar saltos al cambiar de turno. En pantallas bajas el tablero ajusta su altura para que los botones queden accesibles. El tablero y las estadísticas ocupan regiones estables: cambiar la página estadística no redimensiona el tablero. Preparación no desplaza automáticamente las tarjetas, conserva foco/desplazamiento en las actualizaciones necesarias y evita repintados si el contenido no cambió. Los avisos se superponen sin ocupar espacio en el flujo. Las listas y paneles mantienen desplazamiento interno, con anclaje automático desactivado.

## Orientación y recuperación

El perfil solicita vertical cuando se admite. Preparación y partida se adaptan al espacio disponible; al jugar se libera el bloqueo para admitir ambos giros. Pantalla completa opcional, sin impedir jugar si la API se rechaza. La marca GameCenter permanece visible.

Atrás cierra primero modales. Abandonar un dispositivo no cancela la partida de todos. Recuperar una identidad activa requiere confirmación y revoca la pantalla anterior. Tras veinte segundos sin conexión en su turno actúa un relevo del servidor; al volver recupera el control. Sin conexiones en la sala se pausa la mecánica. Cancelar limpia la sesión y conserva la configuración elegida para preparar otra partida en esa sala; la revancha conserva identidades conectadas, bots y acumulados, con un nuevo sorteo. [Alcance de cancelación y reinicio](protocol.md).

[Verificación real y límites](verification.md).





