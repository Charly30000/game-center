# Televisión y mandos

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

La entrada conserva el recorrido de Game Center por salas, dispositivo y perfil. La TV selecciona efectos y rivales automáticos. Con los efectos habilitados puede cambiar durante la partida entre la ciudad 3D y el tablero plano desde su propia pantalla. Las demás TV de la sala conservan su elección de vista. Los móviles comparten el perfil y el estado de preparación con la sala.

El mando del jugador prefiere la orientación vertical y se adapta a horizontal. **Girar pantalla** permite cambiar entre las dos orientaciones en Jugador y TV. [Control común de orientación](../../../docs/interface-contract.md#orientación-y-navegación).

En vertical, el plano ocupa todo el ancho en TV, Jugador y Jugador anfitrión. La maqueta de TV ajusta su encuadre, y el tablero se puede recorrer con desplazamiento vertical si la altura es escasa. En la vista TV del anfitrión, el fondo queda detrás del diálogo y el botón **Ver jugador** permanece accesible.

La espera muestra una tarjeta por cada rival añadido desde el selector, con un avatar sorteado al añadirlo, el nombre «CPU X» y la etiqueta «Bot». La numeración evita nombres duplicados entre salas. Cada CPU conserva su avatar mientras siga en la sala. Todas las TV ven las altas y bajas de inmediato y habilitan el inicio al alcanzar el mínimo de participantes.

La portada y la entrada muestran el emblema de la torre del puerto. El selector ofrece tarjetas ilustradas para Televisión, Jugador y Jugador anfitrión. En móviles estrechos en vertical, Televisión y Jugador comparten la primera fila y Jugador anfitrión ocupa el ancho de la segunda. Al terminar, la TV y el móvil ganador muestran el trofeo, y los móviles derrotados muestran el puerto al anochecer. La clasificación destaca a quien ganó y conserva la opción de revancha en TV. [Arte de la interfaz](../art/README.md#portada-y-avatares).

En el selector, el contador de jugadores y el botón «Cerrar sala» comparten fila con «Elige tu pantalla». En las ventanas más estrechas, el nombre de la sala pasa debajo para dejar sitio a los controles.

Tras confirmar su perfil, cada jugador puede reservar uno de los 20 personajes del tablero o elegir **Asignación automática** para recibir una ficha libre por sorteo al empezar. La cuadrícula ajusta sus columnas al ancho disponible y se puede desplazar. La asignación automática y el estado de la reserva quedan a la vista. El selector bloquea las fichas ocupadas y muestra quién las eligió. Las tarjetas crecen en altura cuando el nombre ocupa varias líneas. La reserva se conserva al recuperar el perfil. El avatar de perfil se puede compartir.

La TV presenta el Sorteo del Puerto antes del primer turno. Durante la partida muestra las fichas, el orden y los saldos. La cámara de dirección sigue las tiradas, los movimientos y las obras. Las placas 3D indican nombre y color del dueño de cada calle. En una obra de barrio, la cámara encuadra todos los solares afectados mientras cambian sus edificios a la vez. En la Casa de Guardia, las fichas detenidas se sitúan en la celda de barrotes y las visitas la rodean hasta la explanada exterior. La cámara encuadra la celda y la explanada para que se vean ambos grupos. Si se pierde WebGL, la TV continúa en el tablero plano.

Cada título hipotecado muestra un cartel de **Hipotecada** en la maqueta, en el espacio de las construcciones. Al hipotecar un título individualmente, la cámara se acerca al solar y el cartel cae y rebota hasta quedar colocado. Al rescatar la hipoteca, el cartel sale despedido hacia arriba y desaparece. Ambos avisos aparecen arriba, con la maqueta iluminada.

Las filas de «Orden de juego» mantienen su altura. Cuando falta espacio, la lista tiene desplazamiento propio y muestra al jugador activo al cambiar el turno. Durante el mismo turno se puede recorrer manualmente. Las zonas desplazables del juego utilizan barras finas con pista transparente.

El móvil del titular abre los dados automáticamente al inicio de un turno en libertad y cuando obtiene una tirada adicional. Un jugador detenido recibe primero la ventana de la Casa de Guardia con sus opciones de salida. El toque sobre los dados confirma la tirada. La TV y los móviles muestran el mismo resultado antes de que se mueva la ficha y los dados quedan en el centro del tablero. El cobro de Salida coincide con el cruce y su aviso se puede saltar en cada pantalla. Cuando alguien saca carta, la ventana muestra el mazo, el título, la instrucción completa y quién la sacó. Los importes fijos entre el jugador y la banca se leen directamente en la carta. Los pagos entre jugadores y los importes calculados se detallan en esa misma ventana. Las pantallas mantienen la misma secuencia al volver a la partida en mitad de la jugada.

Las tarjetas ilustradas anuncian acciones como compra, venta, construcción e hipoteca. Las acciones y los pagos que se resuelven a la vez comparten una ventana. En los pagos entre jugadores, todas las pantallas muestran las fichas de quien paga y quien recibe, y una moneda recorre el trayecto. Los tratos cerrados reúnen las tarjetas de los títulos, los créditos y las demás condiciones con los pagos correspondientes. La TV y los móviles esperan a que se cierre automáticamente el último aviso para habilitar la siguiente decisión o mostrar el cambio de turno. Al edificar un hotel, se retiran las cuatro casas y el edificio nuevo surge en la TV en un encuadre propio con iluminación dorada.

La **Liquidación por bancarrota** muestra las fichas del deudor y del acreedor en la TV y los móviles. Presenta cada título entregado con su tarjeta y marca de hipoteca, las cartas de salida, el efectivo y el abono de la banca por las construcciones. Su ventana dura 7,5 segundos. Si la bancarrota decide la victoria, la clasificación aparece después de ese tramo.

Al construir o vender construcciones, la TV 3D muestra el aviso arriba y mantiene la maqueta iluminada. En una obra de barrio, cada solar afectado muestra su propio efecto de construcción. El **aviso de liquidación automática** dura 4 segundos en la TV y todos los mandos. Identifica quién ha reunido fondos y para qué, y muestra las tarjetas ilustradas de las propiedades afectadas, el ingreso y el saldo resultante. Si los títulos no caben de una vez, el contenido se desplaza dentro de la ventana.

El móvil cuenta con Ciudad, Títulos, Caja, Jugadores y Tratos. Tocar una calle abre su ficha. **Tratos** abre una modal para elegir destinatario. Al recibir una oferta, la modal se abre automáticamente y se puede cerrar tocando fuera. La oferta sigue accesible desde Tratos. [Gestión de títulos y pagos pendientes](mobile.md).

La TV mantiene las condiciones visibles mientras la propuesta o contraoferta siga pendiente, incluso al recuperar la conexión. Los avisos de otras jugadas pueden ocupar momentáneamente el diálogo.

En la TV y el móvil, la subasta muestra la tarjeta ilustrada del título, la ficha y el nombre de quien tiene el turno y, desde la primera oferta, la ficha, el nombre y el importe de la **Mejor puja**. Ambas tarjetas se actualizan con la subasta y siguen visibles en la TV y en Ciudad al cerrar la ventana. Los botones **Pujar** y **Retirarme** aparecen en el móvil de quien tiene el turno. Al adjudicarse, el aviso sincronizado muestra la ficha y el nombre del ganador, el importe final y el título adjudicado.

La sesión admite varias TV. Los jugadores pueden recuperar el control tras recargar o confirmar el traslado de identidad en otro dispositivo. [Reglamento](rules.md) · [Protocolo](protocol.md).
