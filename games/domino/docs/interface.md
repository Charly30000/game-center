# Interfaz y sesiones

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

Selección/creación de sala → selector de pantalla → perfil → espera → partida → resultados. Las salas son enlaces reales a `?room=<código>`; la URL identifica la sala antes de recuperar una identidad. Son públicas en la LAN, sin contraseña. Nombre y avatar se confirman antes de jugar; los nombres son únicos en todo Dominó, tras normalizar y recortar. La TV representa también perfiles pendientes y desconectados.

Perfil, teclado, avatares cuadrados, confirmaciones integradas, navegación y recuperación siguen el [contrato común](../../../docs/interface-contract.md). El formulario conserva sus nodos al recibir estados ajenos. Elegir avatar retira el foco del nombre sin reconstruirlo. Los veinte avatares se ajustan en cinco columnas y cuatro filas, con altura de `visualViewport` y sin scroll. Las salas se paginan de cuatro en cuatro. Se muestran como Sala 1, Sala 2 y siguientes, asignadas por el servidor. Crear sala es un solo botón y siempre existe una sala por defecto. El perfil empieza con el avatar aleatorio del servidor, que puede cambiarse antes de confirmar.

La preparación y la partida del jugador solicitan **orientación vertical**, incluida la recuperación y el botón de pantalla completa. **Girar pantalla** permite alternar entre ambas orientaciones desde el perfil hasta los resultados. La interfaz se adapta también al giro físico. La TV también tiene un botón de giro manual. No se persiste el rol TV. Una recuperación activa pide confirmación integrada, rota la credencial y revoca el dispositivo anterior. No se usan confirmaciones nativas del navegador. [Control común de orientación](../../../docs/interface-contract.md#orientación-y-navegación).

## Espera y resultados

No hay selector de rondas ni botón «Vaciar jugadores». Las tarjetas compactas muestran avatar, estado y victorias; nombres largos con elipsis y nombre completo accesible. La cabecera indica participantes y preparados. La TV inicia mediante una ventana integrada con el resumen de jugadores. «Modelos 3D y animaciones» está activado por defecto, se sincroniza entre TV y solo se configura en espera.

La preparación incluye «Bots» con flechas de aumentar y reducir y la cantidad entre ambas, igual que los otros juegos. Se permiten 0–7, sujetos a las ocho plazas totales; las personas pendientes o desconectadas también reservan sitio. Las tarjetas de bot llevan la etiqueta «Bot» y aparecen en todas las TV. Solo la TV modifica su cantidad y el servidor valida cada cambio. Las flechas conservan el foco, ignoran pulsaciones repetidas mientras espera la respuesta y se bloquean en sus límites o sin conexión. El resumen de inicio distingue personas y bots; si una persona empieza sola sin añadirlos, informa del rival automático. La recuperación solo ofrece personas.

El control vive en `bot-settings.js` y mantiene sus nodos al recibir estados de otra TV. En pantallas pequeñas el panel de reglas tiene desplazamiento interno para poder alcanzar flechas, efectos e inicio sin desplazar la página. Las tarjetas de preparación ajustan sus avatares al alto disponible y conservan nombres y estados dentro de la tarjeta. Los resultados compactos muestran una sola línea de resumen con los puntos de cada participante, evitando duplicarlos en una fila que no cabe. Los recursos visuales y la presentación de la mesa se conservan.

Los resultados mantienen «¡Ganaste!» o «Perdiste…» para el jugador y «¡Dominó!» para TV; ante un empate la TV y los empatados muestran «¡Empate!». Las tarjetas incluyen a todos los participantes del reparto (`game.seats`), también con cero puntos, bots o desconectados; no se incorporan espectadores por tener puntos anteriores. Siguen el [contrato común](../../../docs/interface-contract.md#confirmaciones-y-ciclo-de-sesión). Se ordenan por puntuación y solo los ganadores de esta partida llevan borde destacado y la etiqueta Ganador de esta partida. La TV ofrece «Otra partida» y «Cancelar». Los botones conservan sus nodos ante estados repetidos para no perder pulsaciones. Otra partida conserva participantes conectados, puntos y victorias; cancelar borra la sesión, mantiene las TV en espera y devuelve los móviles al selector. `reset` devuelve también las TV al selector. Una jugada ganadora termina su animación de colocación antes de mostrar los resultados.

## Móvil: tablero y mano simultáneos

La referencia son las capturas aportadas por el usuario: tablero sencillo, rivales con avatares/conteos y mano privada. En vertical la mano queda debajo; siempre que el ancho supera al alto, tablero y mano aparecen uno al lado del otro, también en tabletas y ventanas grandes. El tablero azulado y el pozo verde se distinguen visualmente. Se conservan los modelos GLB y los renders PNG originales; cambia la composición y la cámara, sin modificar esos recursos. La mano, el tablero y las fichas boca abajo del pozo usan los modelos 3D existentes. WebGL es necesario en el móvil; si no está disponible se muestra un aviso.

La mano muestra todas las fichas simultáneamente, con tamaños más pequeños y dos filas para la mano inicial. Con muchas fichas añade las filas necesarias y adapta el tamaño al espacio, sin paginación ni desplazamiento. Modelo y zona táctil comparten centros y dimensiones, también al redimensionar. Cada fila reserva una banda para sus etiquetas numéricas. Para ordenar se mantiene pulsada una ficha durante 350 ms y se arrastra dentro de la mano; se elige el destino por proximidad en ambas coordenadas y el orden se conserva durante la espera. Flechas e Inicio/Fin mueven el foco entre fichas visibles.

Al seleccionar una ficha compatible durante el turno aparecen círculos amarillos en sus destinos legales. Estos centros y giros los calcula el servidor. Se puede arrastrar la ficha hacia el tablero (hacia arriba en vertical, hacia la izquierda en la distribución lateral) y soltarla junto al círculo: se elige el destino legal más cercano dentro de la tolerancia, siempre que se suelte sobre el tablero. Soltar lejos no juega ni consume la ficha. Una pulsación mantenida para ordenar puede convertirse en colocación al sacar la ficha del borde de la mano que mira al tablero. Durante el gesto, una representación 3D de la misma ficha sigue el dedo; el destino próximo se ilumina.

También se puede tocar un círculo tras seleccionar la ficha. «Colocar», junto a la cabecera de la mano, conserva una alternativa accesible; cuando ambos lados son válidos abre la elección integrada de extremo. Una revisión nueva o una desconexión invalida el gesto; el servidor vuelve a comprobar turno, mano, revisión y lado. Mientras se espera no se destacan fichas compatibles ni seleccionadas ni se muestran destinos de colocación; se puede seguir ordenando la mano. No se pueden colocar fichas mientras se espera.

## Cámara y crecimiento

El tablero está siempre visible: ya no hay botones «Ver tablero»/«Mis fichas». Empieza con fichas grandes y el encuadre se aleja únicamente al crecer los límites ocupados. Se incluye espacio para los destinos amarillos. El tramo inicial cuenta cinco fichas entre ambos extremos, incluida la salida; después cada brazo gira tras cinco fichas de su tramo recto; los conectores del giro reservan espacio para los dobles. En una superficie vertical la presentación gira la cadena un cuarto de vuelta para aprovechar el alto; las coordenadas de la partida permanecen comunes. Las curvas y los dobles siguen las colocaciones del servidor.

Arrastrar sobre el tablero permite desplazarlo; dos dedos permiten acercar/alejar y girar la vista. «Centrar» vuelve al encuadre automático. Una jugada o robo nuevo restaura el encuadre para que la cadena completa vuelva a caber. El cambio de escala es de presentación y no recoloca fichas del dominio.

## Pozo por pulsación

Sin jugada y con pozo, el móvil abre automáticamente un panel verde con **todas** las fichas disponibles boca abajo. Se muestran en una cuadrícula ajustada al espacio, sin páginas, sin valores visibles y sin gesto de robo. Tocar cualquiera solicita la ficha de esa posición, validada por el servidor. Los botones se bloquean durante la petición y sin conexión; cada pulsación aceptada roba una sola ficha. Si todavía no encaja ninguna, el panel conserva las restantes; si ya hay jugada, se retira y la ficha recibida aparece seleccionada en la mano con su animación. Sin jugada y con pozo agotado se abre una modal integrada que explica que ninguna ficha encaja y el pozo está vacío. Solo ofrece Pasar turno, contiene el foco y exige pulsar para enviar el pase validado por el servidor. Aparece una vez por revisión; Escape/Atrás la cierra sin pasar y el botón Pasar permite reabrirla. Desconexión, cambio de turno, resultados, salida o revocación invalidan la confirmación; al recuperar un pase pendiente puede volver a ofrecerse.

Solo se publican el número de fichas del pozo y quién está robando. Sus valores e identificadores nunca se envían a los demás participantes. El resto de pantallas mantiene su tablero y el aviso de que ese jugador está robando.

## TV y señales de turno

La TV conserva la mesa y los avatares alrededor, el anillo naranja de dirección y el borde dorado del jugador activo. El tablero empieza cercano y se encoge conforme necesita más espacio, manteniendo toda la cadena dentro del área central reservada. No hay gestos ni selector de modo durante la partida. El modo 2D usa los PNG originales y no carga Three.js ni GLB; movimiento reducido y fallo de WebGL conservan la vista estática.

El móvil mantiene una franja grande «Espera tu turno» o «¡Es tu turno!», con la acción correspondiente. Al recibir el turno aparece un aviso central de 1,8 segundos, sin confirmación ni bloqueo de controles. Robo, selección y estados repetidos no lo repiten. Se retira al salir del turno, terminar la partida, perder conexión o desmontar la vista. Durante desconexión se muestra «Reconectando…». Se usa texto además de color y una región de estado accesible.

## Colocación compartida

Al aceptar una jugada, el servidor publica la ficha ya jugada, su autor y una revisión identificable. Las pantallas que ya estaban en la partida animan esa ficha durante 520 ms desde el asiento del autor hasta su posición final, con giro y elevación en 3D, y desplazamiento equivalente con los PNG en 2D. En el propio móvil el origen está junto a su mano. La ficha privada no se revela antes de confirmar la jugada. Cada evento se reproduce una vez; no se repite por selección, estados duplicados o al recargar una partida. Con movimiento reducido se coloca directamente. No se transmiten posiciones del dedo antes de confirmar.

La marca GameCenter permanece visible en la cabecera y enlaza al centro. Durante la partida pide confirmación integrada; salir no cancela la sala y conserva la credencial para recuperar la mano. Ver [navegación común](../../../docs/interface-contract.md#orientación-y-navegación), [protocolo](protocol.md), [reglas](rules.md) y [verificación](verification.md).

## Sonido por dispositivo

El altavoz de la cabecera controla únicamente esa pantalla. La TV acompaña reparto y jugadas; el móvil recibe respuestas propias y el aviso de turno. Cada participante escucha victoria o derrota, con empates como victoria y espectadores en silencio. Se conservan los textos e indicadores visuales. Ver [sonidos, permisos y licencias](audio.md).

## Puntos en mano y premios

En un cierre gana la menor suma de las fichas en mano; igualar esa suma mínima produce un empate. Cada empatado suma un punto acumulado. Los acumulados ordenan la clasificación de mayor a menor, pero no desempatan el reparto actual. Los resultados identifican los puntos en mano y rotulan la clasificación como Puntos acumulados. Ver [reglas y fuentes contrastadas](scoring.md).
