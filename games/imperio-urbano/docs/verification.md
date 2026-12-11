# Verificación de Imperio Urbano

## Catálogo de 20 personajes

Pasaron las 73 pruebas de Imperio Urbano y 2.100 partidas simuladas en Docker. Chromium comprobó los 20 retratos, la selección y el bloqueo de la última ficha a 320×568, 390×844 y 568×320, y su retrato durante la partida en TV 1080p y móvil. El recorrido 3D comprobó las placas de propietario y dos fichas nuevas en la Casa de Guardia. Las capturas se guardaron en `artifacts/imperio-urbano/personajes-20/`.

El recorrido combinado de identidad agota la espera de la lista de turnos a 320×480. El mismo fallo se reprodujo al ejecutar la versión anterior en Docker. El recorrido de personajes con `--personajes` pasó completo.

La revisión de las tarjetas comprobó en Chromium que los nombres de las 20 fichas y un nombre de reserva de 39 caracteres caben dentro de sus tarjetas a 320×480, 320×568, 350×640, 390×844, 480×320 y 568×320. También verificó que se puede desplazar la cuadrícula hasta ver entera la última tarjeta y acceder a la asignación automática.

El sorteo de fichas para todos los participantes sin reserva pasó las 73 pruebas del juego y 2.100 partidas simuladas en Docker. La prueba de sala comprobó el reparto sin duplicados entre personas y CPU, la conservación de la reserva y un nuevo sorteo en la revancha. Chromium comprobó el cambio de una ficha reservada a **Asignación automática** y el reparto al iniciar.

La exportación individual conserva las 23 mallas, colores, materiales y transformaciones. Pasaron las 73 pruebas del juego en Docker. Chromium comprobó que la TV 3D descarga el dado y los dos archivos de ficha asignados en una partida de dos participantes.

## Ventanas de liquidación automática

Chromium en Docker comprobó un presupuesto y un aviso con los 28 títulos del tablero. Los títulos quedaron dentro de sus tarjetas y se pudo desplazar el contenido hasta el último. Los botones de confirmación quedaron después del último título y fueron accesibles al desplazar el presupuesto a 320×480, 320×568 y 568×320. El aviso se comprobó en móvil vertical y horizontal y en TV a 1280×720.

## Reglas y servidor

La suite general del proyecto pasó **363 de 363 pruebas** en Docker el 29 de noviembre de 2026. La batería incluye 24 casos del motor de Imperio Urbano, sesiones, orientación, relevo de jugadores desconectados, privacidad de ofertas, aceptación concurrente y repetición de mensajes. Una prueba de recursos descomprime los GLB publicados, identifica las 40 cartelas texturizadas, los 40 solares, las ocho fichas, dado, casa y hotel, y lee las imágenes WebP de mapa, vista general y miniaturas.

Con la regla de tratos al cierre se completaron **2.100 partidas sembradas**, 300 por cada tamaño entre dos y ocho plazas. Las 1.212.233 decisiones respetaron los invariantes de dinero, cartas, propiedades, edificios y participantes activos. La partida más larga llegó a 808 turnos. [Detalle de reglas y simulación](rules.md).

## Partidas en navegador

Playwright utilizó Chromium dentro de un contenedor sin red externa, una sala del servidor real y contextos de navegador independientes. Se probaron dos personas, una persona con un bot, cuatro personas con un bot y ocho personas. En la partida de dos personas los botones de compra y subasta se accionaron desde el móvil. El tramo largo hasta la victoria se automatizó enviando las decisiones al WebSocket de esos mismos móviles. La prueba recorrió resultados y revancha.

Se verificaron la recarga de sesión, el aviso al jugador activo, la privacidad durante la propuesta y el desglose de la liquidación en TV. Se perdieron deliberadamente los gráficos WebGL de una TV para comprobar que la sala seguía funcionando con el tablero plano. Los móviles y la TV en modo ligero no solicitaron Three.js ni los GLB.

Una batería complementaria de dos móviles utilizó posiciones controladas para llegar de forma reproducible a hipotecas, construcciones, contraofertas, cartas de salida y bancarrota. Se probaron 320×568, 390×844, 568×320 y 844×390, las 40 casillas, el callejero, zoom y la caducidad del borrador al pasar turno. Las capturas de TV cubren 1080p y 4K.

## Evidencia de la ejecución

La presentación de cartas de importe fijo pasó **432 de 432 pruebas** generales en Docker. Chromium comprobó en TV y móvil que el cobro de la devolución y el pago de una multa aparecen una sola vez. Las reparaciones muestran el total calculado y los pagos a varios jugadores se desglosan por destinatario.

La subasta por turnos pasó **432 de 432 pruebas** generales y **2.100 de 2.100 partidas simuladas** en Docker. Los casos del motor comprueban que solo el participante habilitado puede pujar o retirarse y que se mantiene el orden si el líder cae en bancarrota. El recorrido de partidas en Chromium comprobó la puja y la adjudicación con TV y móviles.

La elección de la Casa de Guardia pasó **432 de 432 pruebas** generales en Docker. Chromium comprobó en vertical y horizontal que el jugador detenido recibe primero las opciones de salida, puede abrir los dados para intentar dobles, usar un salvoconducto o pagar la fianza desde la ventana o desde Títulos tras reunir fondos.

La sincronización de ventanas y turno pasó **432 de 432 pruebas** generales en Docker. Chromium comprobó la carta y sus pagos en una sola ventana en TV y móvil, el rechazo de decisiones mientras aparece el aviso, el cierre voluntario de Salida y la reproducción con un retraso de 650 ms. El servidor conserva el turno público anterior hasta que termina la presentación del trato caducado.

La revisión de avisos del móvil pasó **431 de 431 pruebas** generales en Docker. Chromium comprobó desde un tercer móvil que el alquiler entre otros participantes abre la ventana animada con ambas fichas, que las compras y cobros se presentan en tarjetas centradas a 320×568 y 568×320 y que los pagos múltiples siguen disponibles en la crónica tras cerrar el aviso.

La ventana de liquidación pasó **431 de 431 pruebas** generales en Docker. Chromium comprobó los títulos hipotecados, las cartas y el desglose de importes en la TV a 1440×900 y en móviles a 320×568 y 568×320. También verificó el cierre independiente en cada dispositivo, la clasificación posterior y el aviso en un tercer móvil cuando el traspaso consiste únicamente en un título hipotecado.

La liquidación de bancarrota entre jugadores pasó **430 de 430 pruebas** generales en Docker y **2.100 de 2.100 partidas simuladas**. Chromium verificó el aviso previo, la entrega de efectivo y salvoconductos, la transmisión de títulos con hipoteca y el abono al acreedor de **325 ¤** por ocho casas y un hotel antes de mostrar la victoria.

La revisión de actividad y subastas pasó **430 de 430 pruebas** generales en Docker. Chromium comprobó desde un tercer móvil que el alquiler entre otros jugadores, una compra, un abono de la banca y un pago repartido se anuncian incluso con Caja abierta. El recorrido móvil verificó la subasta en 320×568, 568×320 y en TV a 1440×900, incluidos el título ilustrado, la mejor puja, la reapertura de la ventana y la tarjeta con el nombre del ganador.

La revisión de identidad se comprobó con el servidor del juego en Chromium dentro de Docker. Se recorrieron el selector, dos perfiles, inicio, victoria en TV y móvil, derrota en móvil y revancha. Se revisaron capturas de TV a 1920×1080 y móvil a 320×568, 390×844 y 568×320. La prueba guarda portada, selector y resultados en `artifacts/imperio-urbano/identidad/`.

La revisión de tarjetas de bots pasó **364 de 364 pruebas** en Docker. Se comprobó la sincronización entre dos TV, la reserva de nombres entre salas y la continuidad de las identidades al iniciar. El recorrido en Chromium comprobó el rival automático, las altas y bajas desde el selector y el diseño a 1920×1080 y 390×844. Las capturas son `sala-bots-1080.png` y `sala-bots-movil.png`.

La revisión de piezas, sorteo, tratos y obras pasó **369 de 369 pruebas** en Docker. El recorrido de navegador comprobó la reserva única de piezas, el orden en TV, la modal de tratos en móvil, la restricción al titular, las respuestas y las condiciones en TV. Pasaron además las comprobaciones de movimiento 2D en TV y móvil y la presentación 3D de las placas de dueño, construcción, demolición y conversión en hotel. Con las reglas nuevas se completaron **2.100 simulaciones** y se validaron 1.231.223 acciones. [Reglamento y semillas](rules.md).

Las capturas nuevas incluyen `identidad/elegir-pieza.png`, `identidad/sorteo-del-puerto.png`, `mobile-offer.png`, `propuesta-tv.png`, `movimiento-tv-2d.png`, `movimiento-movil-2d.png` y `tv-obras/`. La hoja `ilustraciones-de-acciones.jpg` recoge las imágenes utilizadas por las tarjetas.

La sincronización de tiradas, movimiento y cartas pasó **370 de 370 pruebas** en Docker. Chromium comprobó TV 2D, TV 3D y móvil, con 650 ms de retraso artificial en los estados del móvil y su reloj local adelantado dos minutos. En 2D la entrada en la misma casilla se verificó con una tolerancia de 160 ms. La prueba también recarga el móvil en mitad del recorrido, verifica valores idénticos en ambos dados y lee la instrucción completa de una carta en TV. La captura se guarda en `carta-tv.png`.

La revisión de pagos, salida de la guardia, dobles y títulos pasó **376 de 376 pruebas** en Docker. El simulador completó **2.100 de 2.100 partidas**, con 1.191.610 acciones y un máximo de 687 turnos. Las pruebas cubren el abono de Salida dentro del mismo recorrido, la espera de los bots tras una propuesta, la reserva de la tirada hasta confirmar los dados en el móvil y el pago explícito después de hipotecar para reunir fondos.

Chromium verificó el pellizco, el arrastre y el seguimiento de ficha, los títulos ilustrados, las hipotecas y el alquiler vigente. Las pruebas de TV comprobaron las dos fichas durante un pago, los cambios de saldo, el hotel y la permanencia de los dados en la plaza. Las capturas están en `artifacts/imperio-urbano/`, incluidas `mobile-dice-ready.png`, `mobile-transferencia.png`, `titulo-alquiler-vigente.png`, `titulo-hipotecado-movil.png`, `tv-finanzas/` y `tv-obras/`.

El recorrido posterior a esta revisión volvió a pasar en las cuatro configuraciones de sala. La partida de dos personas alcanzó la victoria en 203 acciones y el informe `partidas.json` registró cero errores. Se esperó a que terminara la animación de liquidación antes de comprobar los resultados y la revancha.

La revisión del inicio de turno, la fianza y las esquinas pasó **378 de 378 pruebas** generales en Docker. Chromium comprobó la apertura de los dados solo para el titular, el cierre voluntario antes de tirar y la tirada adicional tras dobles. El recorrido móvil verificó las 40 casillas en cuatro tamaños, el importe fijo en Títulos al desplazar la ficha de propiedad y el pago manual de una fianza y de un alquiler después de hipotecar. Las capturas son `mobile-dice-ready.png`, `mobile-fianza-desde-titulo.png`, `mobile-deuda-desde-titulo.png` y `propietarios-interior-movil.png`.

La revisión de CPU, personajes, obras y bancarrota pasó **382 de 382 pruebas** en Docker y **2.100 de 2.100 simulaciones** con 1.177.597 acciones. Las pruebas de navegador comprobaron el bloqueo de los personajes reservados, la elección del mismo avatar de perfil por dos personas, el mínimo para iniciar, el coste de compra sin saldo, la confirmación y aplicación de obras conjuntas, el seguimiento de otra ficha y la separación entre detenido y visitante en la maqueta. Las capturas incluyen `identidad/personaje-reservado.png`, `mobile-compra-sin-fondos.png`, `mobile-construir-barrio.png` y `tv-obras/celda-de-guardia.png`.

El sorteo de avatares y fichas de las CPU pasó las **382 pruebas** en Docker. Los ensayos verificaron que el avatar se conserva al actualizar la sala y que las fichas sorteadas respetan las reservas de los jugadores. El recorrido de identidad en Chromium volvió a pasar con las tarjetas de CPU de la sala.

Los archivos locales se guardan en `artifacts/imperio-urbano/`. Se pueden regenerar siguiendo [operación](operations.md).

| Archivo | Contenido |
| --- | --- |
| `suite.txt` | Resultados de la suite general |
| `partidas.json` | Configuraciones, incidencias y medición WebGL de la última partida de navegador |
| `partida-tv-1080.png`, `partida-tv-4k.png` | Vista general 3D y borde de títulos |
| `partida-tv-ligera.png`, `mobile-map-zoom.png` | Tablero clásico compartido y zoom móvil |
| `aviso-turno-movil.png` | Anuncio de turno del participante activo |
| `partida-trato-tv.png`, `mobile-offer.png` | Intercambio público ya aceptado y negociación individual |
| `partida-subasta.png`, `partida-resultados.png` | Puja y resultado de partida |

## Selector de pantalla y orden de juego

La prueba del selector en Chromium comprobó la distribución de las tres tarjetas a 320×480, 320×568, 390×844, 568×320 y 1280×720. En vertical estrecho, Televisión y Jugador comparten fila con los títulos alineados y Jugador anfitrión ocupa la fila inferior. También se revisaron las capturas del selector con las ilustraciones reales en móvil y TV.

Chromium en Docker comprobó que el título, el contador de jugadores y «Cerrar sala» quedan en la misma fila a 1920×1080, 390×844, 320×568 y 568×320. Con ocho participantes, se verificó a 568×320 y 320×480 que la lista conserva la altura de sus filas, se desplaza en ambas direcciones al cambiar el turno y respeta el desplazamiento manual durante el mismo turno. La prueba de finanzas confirmó que siguen apareciendo la transferencia animada y ambos cambios de saldo.

## Cierre de turno tras las tiradas obligatorias

Pasaron las 36 pruebas del motor. El recorrido móvil en Chromium con Docker confirmó que «Finalizar turno» queda oculto al cerrar el diálogo antes de la primera tirada o durante una tirada adicional por dobles, y aparece después de resolver la última tirada.

## Sonido

La suite general pasó **384 de 384 pruebas** en Docker el 1 de diciembre de 2026. La prueba del paquete sonoro comprueba recortes, nivel, formato, huellas digitales y horario de reproducción. La comparación de las huellas de las fuentes y de los WAV publicados con 167 archivos sonoros de los otros juegos dio cero coincidencias exactas.

Chromium en Docker comprobó la reproducción con TV 2D a 1920×1080, TV 3D a 960×600 y móvil a 320×568. Los dados se programaron en TV y móvil con una diferencia inferior a 180 ms en ambas ejecuciones. También se verificaron el orden de Salida, carta y cobro, la música de la TV, la victoria y la derrota, y el silencio del móvil después de recargar. [Grabaciones, licencia y edición](audio.md).

Los controles independientes de música y efectos pasaron **385 de 385 pruebas** en Docker. Chromium comprobó en las mismas resoluciones que la pausa conserva el punto de reproducción, que cada botón silencia solo su canal y que los ajustes se recuperan al recargar.

El audio de acciones ajenas pasó las seis pruebas de audio y horario. Chromium en Docker verificó con TV 2D y 3D que los dos móviles reproducen la tirada, los pasos, el paso por Salida, la carta y el cobro aunque solo uno esté jugando su turno. Los dados se programaron en los dos móviles con menos de 180 ms de diferencia.

## Incidencias y alcance

- La semilla 65 permitió detectar y corregir un canje automático cuyos intereses superaban la liquidez del receptor.
- Se corrigió el contraste del desglose de los tratos en el historial de la TV. Su estilo es independiente de las tarjetas de oferta del móvil.
- En la suite general, un caso del generador podía arrancar antes de que se cargase su registro inicial. Se adelantó la carga del dato de prueba.
- Chromium usó SwiftShader, con renderizado por software. Dos muestras de 27 intervalos de fotograma dieron **5,1 y 7,8 FPS** de media a 930×583 píxeles internos en TV emulada a 1080p. La TV ofrece un cambio directo al tablero 2D durante la partida. Se comprobó el regreso al 3D y la recuperación del mapa tras perder WebGL. El informe `partidas.json` registra la última medición.
- Quedan pendientes la prueba de rendimiento y la escucha en una televisión física y la actualización de la instalación en uso. Los ensayos se realizaron en contenedores temporales.

## Archivos de entrega

El trabajo parte de la carpeta existente `games/imperio-urbano/`. El [mapa de arquitectura](architecture.md) localiza las reglas, el adaptador de sesiones, las pantallas y el tablero común. El [inventario artístico](../art/README.md) describe las fuentes y los archivos que se exportan. Para cambiar la economía o una casilla, actualizar la definición compartida, regenerar los recursos si cambia su rotulación y repetir la simulación y los dos recorridos de navegador.

Fuera de la carpeta del juego se actualizaron la lista del README principal, la entrada existente en `server/games.json` y el orden de inicialización del registro usado por `tests/game-scaffold.test.mjs`. Git se utilizó exclusivamente para consultas de estado y diferencias. La entrega permanece en el directorio de trabajo.
