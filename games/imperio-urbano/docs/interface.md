# Televisión y mandos

**Jugador anfitrión** se elige en el selector de pantalla. Consulta el [cambio de vista y la recuperación de sesión](../../../docs/template-flow.md#jugador-anfitrión).

La entrada conserva el recorrido de Game Center por salas, dispositivo y perfil. La TV selecciona efectos y rivales automáticos. Con los efectos habilitados puede cambiar durante la partida entre la ciudad 3D y el tablero plano desde su propia pantalla. Las demás TV de la sala conservan su elección de vista. Los móviles comparten el perfil y el estado de preparación con la sala.

El mando del jugador prefiere la orientación vertical y se adapta a horizontal. **Girar pantalla** permite cambiar entre las dos orientaciones en Jugador y TV. [Control común de orientación](../../../docs/interface-contract.md#orientación-y-navegación).

La espera muestra una tarjeta por cada rival añadido desde el selector, con un avatar sorteado al añadirlo, el nombre «CPU X» y la etiqueta «Bot». La numeración evita nombres duplicados entre salas. Cada CPU conserva su avatar mientras siga en la sala. Todas las TV ven las altas y bajas de inmediato y habilitan el inicio al alcanzar el mínimo de participantes.

La portada y la entrada muestran el emblema de la torre del puerto. El selector ofrece tarjetas ilustradas para Televisión, Jugador y Jugador anfitrión. En móviles estrechos en vertical, Televisión y Jugador comparten la primera fila y Jugador anfitrión ocupa el ancho de la segunda. Al terminar, la TV y el móvil ganador muestran el trofeo, y los móviles derrotados muestran el puerto al anochecer. La clasificación destaca a quien ganó y conserva la opción de revancha en TV. [Arte de la interfaz](../art/README.md#portada-y-avatares).

En el selector, el contador de jugadores y el botón «Cerrar sala» comparten fila con «Elige tu pantalla». En las ventanas más estrechas, el nombre de la sala pasa debajo para dejar sitio a los controles.

Tras confirmar su perfil, cada jugador puede reservar un personaje del tablero o dejar que el servidor le asigne una ficha al empezar. La reserva se conserva al recuperar el perfil. El selector bloquea las fichas ocupadas y muestra quién las eligió. El avatar de perfil se puede compartir.

La TV presenta el Sorteo del Puerto antes del primer turno. Durante la partida muestra las fichas, el orden y los saldos. La cámara de dirección sigue las tiradas, los movimientos y las obras. Las placas 3D indican nombre y color del dueño de cada calle. En una obra de barrio, la cámara encuadra todos los solares afectados mientras cambian sus edificios a la vez. En la Casa de Guardia, las fichas detenidas se sitúan en la celda de barrotes y los visitantes se quedan fuera. Si se pierde WebGL, la TV continúa en el tablero plano.

Las filas de «Orden de juego» mantienen su altura. Cuando falta espacio, la lista tiene desplazamiento propio y muestra al jugador activo al cambiar el turno. Durante el mismo turno se puede recorrer manualmente. Las zonas desplazables del juego utilizan barras finas con pista transparente.

El móvil del titular abre los dados automáticamente al inicio de un turno en libertad y cuando obtiene una tirada adicional. Un jugador detenido recibe primero la ventana de la Casa de Guardia con sus opciones de salida. El toque sobre los dados confirma la tirada. La TV y los móviles muestran el mismo resultado antes de que se mueva la ficha y los dados quedan en el centro del tablero. El cobro de Salida coincide con el cruce y su aviso se puede saltar en cada pantalla. Cuando alguien saca carta, la ventana muestra el mazo, el título, la instrucción completa y quién la sacó. Los importes fijos entre el jugador y la banca se leen directamente en la carta. Los pagos entre jugadores y los importes calculados se detallan en esa misma ventana. Las pantallas mantienen la misma secuencia al volver a la partida en mitad de la jugada.

Las tarjetas ilustradas anuncian acciones como compra, venta, construcción e hipoteca. Las acciones y los pagos que se resuelven a la vez comparten una ventana. En los pagos entre jugadores, todas las pantallas muestran las fichas de quien paga y quien recibe, y una moneda recorre el trayecto. Los tratos cerrados reúnen las tarjetas de los títulos, los créditos y las demás condiciones con los pagos correspondientes. La TV y los móviles esperan a que se cierre automáticamente el último aviso para habilitar la siguiente decisión o mostrar el cambio de turno. Al edificar un hotel, se retiran las cuatro casas y el edificio nuevo surge en la TV en un encuadre propio con iluminación dorada.

La **Liquidación por bancarrota** muestra las fichas del deudor y del acreedor en la TV y los móviles. Presenta cada título entregado con su tarjeta y marca de hipoteca, las cartas de salida, el efectivo y el abono de la banca por las construcciones. Su ventana dura 7,5 segundos. Si la bancarrota decide la victoria, la clasificación aparece después de ese tramo.

El móvil cuenta con Ciudad, Títulos, Caja, Jugadores y Tratos. Tocar una calle abre su ficha. **Tratos** abre una modal para elegir destinatario. Al recibir una oferta, la modal se abre automáticamente y se puede cerrar tocando fuera. La oferta sigue accesible desde Tratos. [Gestión de títulos y pagos pendientes](mobile.md).

En la TV y el móvil, la subasta abre una ventana con la tarjeta ilustrada de Títulos, la mejor puja vigente y la persona a la que le toca decidir. Los botones **Pujar** y **Retirarme** aparecen en el móvil de esa persona. Al adjudicarse, el aviso sincronizado muestra el nombre del ganador, el importe final y la tarjeta que se lleva antes de continuar.

La sesión admite varias TV. Los jugadores pueden recuperar el control tras recargar o confirmar el traslado de identidad en otro dispositivo. [Reglamento](rules.md) · [Protocolo](protocol.md).
