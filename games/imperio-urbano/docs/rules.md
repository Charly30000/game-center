# Reglamento de Imperio Urbano

Este reglamento recoge las reglas vigentes de Imperio Urbano. El servidor, la maqueta y los mandos usan la misma definición del tablero de 40 casillas. Los precios, los alquileres por nivel y los importes de hipoteca se consultan en [Tablero y títulos](../public/board-data.js). Las instrucciones de cada carta están en [Mazos](../domain/cards.mjs).

## Preparar la partida

Se necesitan entre dos y ocho participantes y al menos una persona preparada y conectada. El reparto incluye a todos los perfiles confirmados, también si perdieron la conexión antes de empezar, y las plazas de CPU añadidas en la TV. Al empezar cada partida o revancha, el servidor conserva las fichas reservadas y sortea las restantes entre los participantes con asignación automática y las CPU. Cada ficha libre tiene la misma probabilidad en cada extracción y solo se puede asignar una vez en la partida. Cada participante recibe 1.500 y empieza en la Puerta del Alba.

El **Sorteo del Puerto** fija el orden de cada partida y revancha. El servidor lanza dos dados por participante y ordena de mayor a menor suma. Solo repiten quienes empatan por las mismas plazas y mantienen reservadas esas posiciones hasta resolver el empate. Si un grupo sigue empatado después de doce lanzamientos, se sortea su orden entre las plazas empatadas. Las tiradas, los desempates y el resultado se conservan en la partida para que todas las pantallas muestren el mismo orden. Los mazos se barajan por separado mediante Fisher–Yates. El último participante solvente obtiene una victoria y un punto.

## Dados y calles

Al comenzar un turno ordinario debes lanzar dos dados. Puedes finalizar el turno cuando hayas completado todas las tiradas obligatorias y resuelto la jugada. Cruzar o alcanzar la Puerta del Alba al avanzar con los dados paga 200. Las cartas de avance declaran si se cobra por su propio trayecto. Una orden de custodia y un retroceso carecen de ese cobro. El cobro al cruzar se muestra durante el trayecto. La ficha solo se detiene en la Puerta del Alba si es su destino.

Con dobles vuelves a tirar en cuanto se resuelva la casilla y sus acciones pendientes. El tercer doble consecutivo envía directamente a la Casa de Guardia. Un visitante puede circular libremente. La detención cierra la jugada. Al comenzar un turno detenido puedes pagar 50, entregar un salvoconducto o buscar dobles hasta tres veces. Si quieres pagar la fianza y necesitas efectivo, puedes reunirlo mediante ventas de edificios o hipotecas. Los dobles usados para salir permiten avanzar sin tirada adicional. Tras el tercer fallo debes entregar un salvoconducto o abonar la fianza desde el mando. Después avanzas con los dados que ya salieron.

Una propiedad libre se puede comprar al precio impreso. Mientras se decide, su comprador puede hipotecar bienes propios o vender construcciones. Rechazar abre una subasta para todos los solventes con efectivo, incluido quien rechazó. La primera oportunidad corresponde al titular del turno de la partida si puede pujar. Después, una sola persona a la vez puede pujar o retirarse, siguiendo el orden de juego en rondas sucesivas. El mejor postor espera mientras su oferta siga siendo la más alta, y el turno salta a quienes se han retirado o carecen de fondos para superar la puja. Cada puja es un entero positivo, superior a la anterior y cubierto por el saldo. La retirada es definitiva para ese lote. El mejor postor paga cuando se queda sin rivales. Si todos pasan antes de la primera puja, el título sigue en la banca. Los títulos embargados por la banca se subastan por separado con el mismo orden.

El alquiler se cobra automáticamente. Una calle sin construir duplica la renta base al completar su barrio. Una hipoteca suspende solo la renta del título afectado. Las estaciones pagan 25, 50, 100 o 200 según el número en propiedad. Un servicio paga cuatro veces la tirada y los dos servicios juntos pagan diez veces. Las cartas de enlace ferroviario duplican el alquiler de estación. La inspección de suministros utiliza una tirada nueva a multiplicador diez. Las tasas son fijas, 200 y 100. El parque gratuito no reparte el dinero de la banca.

## Edificios e hipotecas

Los barrios completos permiten construir siempre que todos sus títulos estén libres de hipoteca. El coste por unidad, según el barrio, es 50, 100, 150 o 200. Las mejoras y las ventas se distribuyen de manera uniforme. Una quinta mejora sustituye cuatro casas por un hotel. Hay 32 casas y 12 hoteles compartidos. En esta adaptación digital las primeras solicitudes válidas reciben las unidades disponibles. Dos solicitudes simultáneas no pueden consumir la misma casa.

La banca recompra cada mejora por la mitad de su coste. Para rebajar un hotel se necesitan cuatro casas libres. Si faltan, la operación liquida todas las mejoras de ese barrio a mitad de coste y devuelve las construcciones existentes a la banca. Una propiedad mejorada y el resto de su barrio solo pueden hipotecarse o cambiar de manos tras desmontar todo el grupo.

Desde un título puedes pedir que se construya o venda en las calles del barrio que lo necesiten para alcanzar el nivel deseado de forma equilibrada. El mando confirma las calles afectadas, sus niveles iniciales y finales y el coste o ingreso total. El servidor aplica la operación completa en una sola decisión si siguen disponibles el dinero, las existencias y los títulos.

La hipoteca ingresa la mitad del precio. El rescate cuesta el principal y el 10 % de interés, redondeado hacia arriba. Al recibir un título hipotecado en intercambio o bancarrota se abona el interés. Puede cancelarse inmediatamente por el principal. La primera decisión distinta de rescatar tomada por ese receptor cierra esa oportunidad; posteriormente vuelve a corresponder el interés ordinario.

## Cartas y acuerdos

Todas las casillas de Noticias de la Ciudad comparten su mazo de 16 cartas. Las de Caja del Barrio comparten otro mazo de 16 cartas. Al resolver una carta, esta vuelve al fondo del mazo correspondiente. Solo los dos salvoconductos se conservan fuera de sus mazos hasta utilizarlos, entregarlos o devolverlos a la banca. Las reparaciones distinguen casas y hoteles. Las cartas vecinales permiten cobros o pagos individuales, incluso cuando una persona distinta de quien tenía el turno debe conseguir liquidez.

Solo el titular puede abrir un trato, después de resolver el movimiento, sus pagos y la posible subasta. Elige a otro jugador solvente y puede ofrecer créditos, títulos y salvoconductos. La persona que recibe la propuesta puede aceptarla, rechazarla o responder mediante una contraoferta dentro del mismo trato. Quien envió la propuesta puede retirarla. Al cerrar el turno caducan las propuestas pendientes. Las tiradas adicionales por dobles se resuelven antes de abrir la ventana de tratos.

La televisión muestra el tipo de trato, ambas partes, lo que entrega cada una y los intereses de hipoteca. En los móviles, las condiciones pendientes solo llegan a los dos participantes. Tras aceptar, el resultado del intercambio se publica para toda la sala. El servidor comprueba de nuevo propietario, saldo, cartas y edificios al tramitar la aceptación. La transferencia de ambas partes tiene lugar en una única acción. Una operación inmobiliaria que deje una oferta sin respaldo también la hace caducar.

## Deuda y final

Los pagos obligatorios se resuelven en orden. Si el saldo es insuficiente, el deudor puede vender construcciones o hipotecar títulos. La deuda permanece pendiente tras reunir suficiente dinero y se liquida al pulsar **Pagar deuda**. La fianza obligatoria de la Casa de Guardia también requiere una decisión. Cualquier jugador activo puede declarar la bancarrota desde Caja.

**Reunir fondos automáticamente** calcula qué vender e hipotecar para cubrir un pago obligatorio, una compra pendiente o la fianza voluntaria de la Casa de Guardia. El jugador puede dar prioridad a las ventas o las hipotecas y, si carece de construcciones, pasa directamente al presupuesto de hipotecas. El servidor elige la operación legal de menor ingreso dentro de cada tipo. Cuando no puede seguir con el tipo preferido, recurre al otro y vuelve a comprobar ambos tras cada operación. La selección se detiene al alcanzar el importe. Las ventas respetan el equilibrio del barrio y las existencias de la banca, incluso si hay que liquidar un barrio entero para desmontar un hotel. Solo se ejecutan presupuestos confirmados que cubran el importe. La compra o el pago se decide por separado.

Si existe una deuda pendiente con otro jugador, el acreedor recibe todo el efectivo restante, todos los salvoconductos y todos los títulos, que conservan las hipotecas vigentes. La banca recompra las casas y los hoteles por la mitad de su coste original y entrega el importe íntegro al acreedor. Cada hotel se valora por las cinco mejoras que costó construirlo y vuelve a las existencias como hotel. Los títulos se transfieren con todos sus edificios ya retirados.

Si la deuda es con la banca o la retirada es voluntaria sin deuda, la banca recupera las construcciones, cancela las hipotecas y subasta los títulos. La eliminación definitiva deja al último participante como ganador. El modo clásico carece de temporizador o límite artificial de rondas.

## Decisiones automáticas

Los rivales emplean las mismas solicitudes validadas que las personas. La política lee el estado público y el estado personal de ese jugador. Valora liquidez, intereses de adquisición, vecindad de la cárcel, alquiler marginal, posibilidad de completar un grupo y concentración de títulos por rival. Las fichas utilizan tres niveles de reserva de efectivo. Los bots pueden construir, rescatar, hipotecar, valorar pujas y proponer canjes que completen barrios. Usan **Construir en el barrio** si sus próximas decisiones de construcción mejorarían una vez cada calle de ese barrio y pueden completar la operación con sus fondos, reserva y acciones restantes. Las mejoras parciales se ejecutan por calle. Cada pulso ejecuta como máximo una decisión para permitir que los móviles intervengan entre ellas.

Si una persona pierde la conexión, el servidor le concede un plazo para recuperar su identidad. Transcurrido ese plazo, mientras quede alguien jugando con el móvil conectado, la misma política puede actuar por el ausente. Da prioridad al deudor, al jugador con el turno de puja, a los receptores de propuestas y al titular del turno. En deuda intenta conseguir saldo mediante hipotecas y ventas, paga al reunir el importe y declara la insolvencia cuando ya es imposible. Un bot que hace una propuesta al final de su turno espera la respuesta. Si el rival la rechaza, el bot descarta ese intercambio durante el resto de la partida, incluso si cambia el precio de los mismos bienes. Espera el equivalente a dos vueltas de la mesa antes de plantearle una propuesta diferente. La reconexión retira el relevo y conserva la última decisión confirmada. Cuando se desconectan todos los humanos la partida queda en pausa.

## Verificación y reproducción

Las pruebas focalizadas están en [engine.test.mjs](../tests/engine.test.mjs). El [simulador](../tests/simulation.mjs) compara la conservación de efectivo frente a los movimientos netos de la banca, los 28 títulos, 32 cartas, 32 casas, 12 hoteles, la distribución equilibrada, solvencia, posiciones y actores legales después de cada acción. Una excepción identifica semilla, plazas, turno y fase. Un límite de acciones devuelve la semilla sin adjudicar la victoria.

Dentro del contenedor temporal de pruebas ubicado en la raíz del proyecto:

```sh
node --test games/imperio-urbano/tests/engine.test.mjs
node games/imperio-urbano/tests/simulation.mjs 2100 1 12000
```

El simulador rota entre dos y ocho participantes. El primer parámetro define el número de partidas, el segundo la semilla inicial y el tercero el máximo de acciones de cada una.

Con las reglas de dobles, la fianza y el pago explícito de deudas pasaron **31 de 31 pruebas del motor** en Docker. Se completaron **2.100 de 2.100 partidas** de dos a ocho jugadores, 300 por tamaño de mesa, con las semillas 1–2.100. Se validaron 1.191.610 acciones en 14,2 segundos. La partida más larga llegó a 687 turnos. Las verificaciones de integración y pantallas se recogen en [verificación](verification.md).
