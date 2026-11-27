# Verificación de 4 Colors

## +4 con otras cartas del color activo · 27/11/2026

Se retiró la restricción que impedía jugar un +4 sin deuda cuando la mano contenía otra carta del color activo. El servidor lo incluye en los identificadores jugables enviados al móvil y valida su jugada como comodín, conservando las opciones de acumulación. Ver [reglas](rules.md).

- Suite específica completa en Docker temporal: **63 pruebas aprobadas, cero fallos** con el código de trabajo montado en solo lectura y sin red.
- Regresiones de jugada con otra carta del color activo, color manual y aleatorio, deuda de cuatro, pago y avance de turno. Se comprueba también que no se pueda robar o pasar con el +4 jugable y que se conserven las 108 cartas.
- Las seis combinaciones de acumulación ninguna/mismo tipo/mixta y deuda inicial +2/+4 conservan sus permisos. Las respuestas prohibidas no alteran la partida; la mano privada solo habilita cartas durante el turno propio.
- `git diff --check` sin errores de espacios en los archivos modificados. No se han cambiado la presentación ni los recursos, ni se han repetido pruebas de navegador para esta corrección de dominio.

Las pruebas aisladas no actualizan los contenedores activos. Queda pendiente [incorporar los cambios](operations.md#incorporar-los-cambios); no se han reiniciado servicios ni descartado partidas existentes.

## Reactivación del sonido móvil · 22/11/2026

- Suite específica completa: **60 pruebas aprobadas**, con siete regresiones nuevas de recuperación de audio. Incluyen estados suspendido e interrumpido, intento de reanudación sin respuesta, caducidad, contexto cerrado, rechazo de resume, retorno al primer plano, silencio voluntario, salida durante la activación y descargas del contexto antiguo que llegan después del nuevo.
- `browser.mjs --audio-only`: aprobado con los 17 WAV reales y cero errores de página. Chromium móvil emulado prueba suspensión real del contexto y recuperación con un toque; recuperación del contexto cerrado; activación pendiente simulada y sustitución por un contexto real; respuesta antigua sin efecto; recuperación mediante touchend/click; y una recuperación entre pointerdown y click que conserva la intención de activar.
- Después de reactivar se comprueba reproducción de otro efecto, así como silencio persistente tras recarga y cabecera en las seis resoluciones existentes. Informe actualizado en `artifacts/four-colors/audio-report.json`.
- Suite completa de Chromium repetida: **62 capturas, 176 distribuciones de mesa y cero errores inesperados**. Pasan arrastre táctil y de ratón, jugadas, recuperación, resultados y audio durante partidas reales de TV y móvil. Informe actualizado en `artifacts/four-colors/report.json`.

Las interrupciones específicas de iOS se simulan en las pruebas de controlador; la suspensión nativa se verifica en Chromium. Esto no equivale a bloquear un teléfono físico, recibir una llamada ni ejecutar Safari/iOS real. Queda pendiente esa comprobación en dispositivo. Ejecutado en Docker temporal, sin desplegar ni reiniciar servicios existentes.

## Resumen de cartas jugadas y mazo rehecho · 22/11/2026

- Suite específica completa: **53 pruebas aprobadas**. Se comprueba el resultado sin ganador y cero jugadas, la carta ganadora y el reciclado al cobrar su +2, copia estable del resultado, validación de estadísticas, igualdad entre TV y móvil, recuperación de sesión y reinicio de contadores en revancha. Las 24 combinaciones de reglas contrastan el resumen final con el número real de jugadas automáticas aceptadas.
- Chromium con `browser.mjs --results-only`: **18 casos y 16 capturas aprobados**, TV y jugador en 320×568, 390×844, 568×320, 667×375, 844×390, 1280×720 y 1920×1080. Incluye ceros y cantidades grandes, diez participantes, separación de etiquetas y cantidades, controles accesibles y ausencia de desbordamientos. Informe en `artifacts/four-colors/results-report.json`.
- Suite completa de Chromium repetida: **62 capturas y cero errores inesperados**. Una partida real confirma que TV y móvil muestran los mismos `matchStats` del servidor al finalizar y conserva estadísticas individuales, recuperación, revancha y cancelación; también pasan las comprobaciones existentes de mesa y acciones. Informe actualizado en `artifacts/four-colors/report.json`.

Ejecutado en Docker temporal sin desplegar ni reiniciar servicios existentes.

## Archivos de audio y finales musicales · 22/11/2026

- Suite específica completa: **51 pruebas aprobadas**, once sobre audio y sus archivos. Comprueban eventos de cartas normales y especiales, color, deuda, última carta, robo, pase, turno y resultados; privacidad entre jugadores, deduplicación, rondas e identidades, silencio persistente, desconexión, pestaña oculta, salida, falta de API y rechazo del navegador. Una carga pendiente no suena después de silenciar y una descarga fallida se puede reintentar.
- Inventario e integridad de **17 archivos WAV PCM mono/24 kHz/16 bits**, todos distintos entre sí y de los WAV existentes en Bingo y Dominó por SHA-256. Manifiesto coherente con los archivos publicados: diez adaptaciones CC0 y siete efectos originales, con autores y procedencia documentados.
- Chromium con `browser.mjs --audio-only`: descarga y decodificación real de los **17 WAV**, muestras finitas y sin saturación; además, contexto real desbloqueado mediante un clic, ausencia de reproducción duplicada o atrasada, silencio persistente tras recargar y liberación del contexto al salir. La partida crea fuentes de archivo y no osciladores. Se prueba el sonido de selección de avatar en la aplicación real.
- `victory.wav` utiliza «Victory Fanfare Short» de cynicmusic (CC0), abreviada de 11,86 a **4,77 s** por petición del usuario. Conserva arranque y cierre mediante un fundido cruzado de 0,4 s. `defeat.wav` conserva la pieza de Cal McEachern/Trex0n (aprox. 3,7 s). Se compararon manifiesto y archivos con la versión anterior: los otros 16 WAV permanecen idénticos por SHA-256. La exportación selectiva escribió únicamente victoria y su entrada del manifiesto.
- Cabecera con altavoz y botón de pantalla completa en 320×568, 390×844, 568×320, 667×375, 1280×720 y 1920×1080: seis capturas sin desbordamientos ni controles superpuestos. Informe en `artifacts/four-colors/audio-report.json` y muestra de los WAV, en el orden de `FOUR_COLORS_AUDIO`, en `sounds-preview.wav` de la misma carpeta.
- El acortamiento pasó `audio-assets.test.mjs` y `browser.mjs --audio-only`: integridad de archivos, decodificación de los 17 WAV, reproducción sin saturación, silencio y seis resoluciones de cabecera. Las 51 pruebas y la suite completa de Chromium (62 capturas, cero errores inesperados) corresponden a las revisiones anteriores; no se han repetido para acortar únicamente este recurso. Informe de audio actualizado en `artifacts/four-colors/audio-report.json`; informe completo anterior en `artifacts/four-colors/report.json`.

Ejecutado en Docker temporal con el código montado, sin desplegar la imagen ni reiniciar servicios. La validación automática comprueba archivos y reproducción programada; queda pendiente escuchar y ajustar el volumen en altavoces físicos de móviles y TV.

## Controles de cantidades · 22/11/2026

Prueba aislada de Chromium en Docker con `browser.mjs --settings-only`: aprobada. Comprueba aumentar y reducir el límite de robo (1–108) y bots (0–9), máximo de bots con ocho y diez plazas humanas reservadas, ocultación del límite en robo ilimitado, activación por teclado, conservación del foco durante la petición y rechazo de pulsaciones duplicadas mientras espera confirmación. Una petición rechazada conserva el valor confirmado.

Se verificaron seis tamaños (320×568, 390×844, 568×320, 667×375, 1280×720 y 1920×1080), con 12 capturas: cantidades y flechas separadas del texto, botones de al menos 44×44 px y acceso mediante el desplazamiento interno. Informe en `artifacts/four-colors/settings-report.json`.

También se repitió la suite completa de navegador: aprobada, 62 capturas y cero errores inesperados. Verifica cambios de ambas cantidades sincronizados entre dos TV por WebSocket, inicio con nueve bots, cancelación y un segundo inicio con un bot, además de las pruebas existentes de mesa y partida. Informe en `artifacts/four-colors/report.json`. Las dos ejecuciones usaron contenedores temporales con el código montado, sin desplegar ni reiniciar servicios.

El apartado «Resultados» recoge la validación inicial del 21/11/2026; las repeticiones posteriores se indican en sus respectivas secciones.

## Resultados

- 40 pruebas específicas del juego aprobadas: dominio, recursos, nombres, recuperación, orientación, conexión y transporte real. Incluyen espera de un día sin avanzar un turno humano, ausencia de deadline público, desconexión durante 8 segundos y reconexión que cancela la automatización.
- Partidas automáticas con 10 participantes en las 24 combinaciones de acumulación, salto, color y robo. Conservación de exactamente 108 cartas e identificadores únicos durante cada partida.
- Casos concretos de bloqueo/sentido con dos y tres, acumulación en ambas direcciones, pago con/sin salto, elección de color, robo limitado e ilimitado, agotamiento y reciclado preservando la superior, aviso/pillada, última penalización y puntuación.
- Bots limitados por plazas, nombres globales entre salas, prohibición de reclamarlos, permisos de TV, privacidad y sincronización de manos tras automatismos.
- 55 caras/reverso con SVG, PNG 2D y 3D de 256×384 y GLB válidos. Los modelos no incluyen el cubo de la escena del usuario ni dependen de texturas externas.
- Chromium con transporte real del juego: 62 capturas, cero errores de página/recursos inesperados. Perfiles a 320×568, 390×844, 568×320 y 667×375; mesa de jugador también a 360×640, 844×390 y 768×1024; TV a 1280×720 y 1920×1080. Los diez asientos están dentro de la mesa, alrededor de ella y sin solapamientos en ambos tamaños de TV.
- Preparación con 10 participantes, cambio de opciones, inicio confirmado, jugada sincronizada, recuperación confirmada y revocación de pantalla anterior, resultados, revancha y cancelación.
- Modo 2D y movimiento reducido sin descargar Three/GLB; modo 3D con GLB de Blender. Fallo de descarga GLB conserva imagen útil.
- Arrastre real de ratón y táctil con CDP: una jugada por gesto, soltar fuera no juega ni envía un clic residual, una revisión nueva invalida el gesto y retira su imagen. La pulsación de carta sigue disponible.
- Vuelos PNG compartidos, tanto en 2D sin Three como sobre la mesa 3D; las cartas ajenas de robo se animan solo con reversos. Cadena +2/+4 con aviso central +6, color Azul elegido visible, robo de seis desde el mazo y cambio a dirección inversa.
- Franja y asiento activo, avisos de turno que no se repiten con estados idénticos, avisos de color/deuda por encima de los vuelos y conservación de resultados/revancha tras la última animación. Movimiento reducido elimina los vuelos sin perder la información del estado.

Informes y capturas locales en `artifacts/four-colors/`, ignorados por Git. `report.json` enumera geometría y comprobaciones. `unit-tests.log` conserva el resultado de la suite general.

## Nuevas comprobaciones del 21/11/2026

- Los 55 GLB reales se verificaron en 55 pilas de ocho cartas: 440 colocaciones sin intersecciones, separación mínima de 0,012 unidades. El modelo más grueso mide aproximadamente 0,1225; la separación fija anterior era de 0,04. Captura de una pila completa de ocho y alternativa 2D sin render atrasado superpuesto.
- Asiento propio siempre centrado abajo y orden horario conservado para todas las posiciones con 2–10 participantes en pruebas unitarias. Chromium verifica 58 perspectivas con 2, 4, 6, 7 y 10 participantes en vertical/horizontal, además de los tamaños móviles anteriores; sin solapamientos de asientos.
- Pantalla completa nativa de Chromium mantenida al redimensionar de vertical a horizontal; no se solicitan bloqueos de orientación. Las pruebas unitarias cubren cambios de fase y bloqueos anteriores que terminan tarde. Sigue pendiente la comprobación física del sensor del móvil.
- Pase rechazado sin mutar estado cuando existe carta jugable, incluida la recién robada o una respuesta de acumulación. La UI no ofrece ese pase y destaca las cartas con halo y contorno, sin tick sobre las caras.
- Robo ordinario sin jugada conserva el turno hasta confirmar. Se rechaza seguir robando mientras espera; el cierre sin suministro espera el último pase. Chromium comprueba espera sin avance automático, modal con un único botón, Escape sin cerrarla, foco contenido, estados repetidos sin avanzar y cambio de turno al confirmar.
- Confirmación con límites de robo 1, 2 y 4. La modal ausente se recupera al repetir el estado y al recargar la sesión pendiente. El botón inferior no aparece antes de completar el robo ni con carta jugable; después está habilitado y situado debajo de la mano. Ocultando deliberadamente la modal con CSS, el botón pasa directamente y avanza una sola revisión: comprobado con límites 1 y 4 en 320×568 y 568×320, con capturas de ambas orientaciones.
- Contador del mazo en caja, restablecimientos debajo y total de descarte en su propia columna cuando hay espacio. Comprobaciones de geometría entre las etiquetas visibles y todos los asientos, y ocultación del grupo en mesas compactas. Capturas móviles tomadas sin el aviso transitorio de inicio tapando el tablero.
- Aviso ilustrado de última carta con avatar y reverso, sin repetirse ante el mismo estado. Se comprueba también una jugada +4 con color Azul y última carta combinados en un mismo panel.
- Reciclado contado dos veces con conservación de la carta superior, manos ajenas intactas y ninguna carta privada en el nuevo mazo. Valores sincronizados entre TV/móvil, visibles cuando hay espacio. Total descartado empieza en 1, suma jugadas y se conserva durante reciclado; se muestra debajo de la pila en mesas amplias.
- Resultados con máximo simultáneo y total recibido para cada participante, incluidos robos de castigo y penales finales. Copias de estado aisladas y reinicio por reparto; capturas de resultados de diez participantes en TV y móvil.

## Mesa compacta y encuadre de cartas

Se corrigió la regresión introducida al reservar una fila para los contadores: en vertical pequeño dejaba demasiado poca altura para las cartas. Además, limitar el ancho del mazo manteniendo una altura fija rompía la proporción de su botón y dejaba bandas decorativas vacías. Ahora la mesa compacta libera esa fila y oculta las cifras, conforme a la prioridad indicada por el usuario; no se reduce el tamaño de la mano para colocarlas. La TV mantiene la presentación de sus cartas y contadores.

- 176 distribuciones verificadas en Chromium: jugador a 320×568, 360×640, 390×844, 568×320, 667×375, 844×390 y 768×1024; con 2, 3, 4, 6, 7 y 10 participantes, turno propio/ajeno y modos 2D/3D. TV a 1280×720 y 1920×1080 con 2 y 10 participantes, también 2D/3D.
- Ocho descartes simultáneos, imágenes y GLB reales. Se comprueban tamaño mínimo y proporción de las cartas, ausencia de intersecciones con asientos, contadores visibles sin solapamientos u ocultos cuando falta espacio, y página sin desbordamiento. Las capturas de este conjunto ocultan solo el aviso transitorio de turno para inspeccionar la mesa estable; el flujo completo conserva sus pruebas de avisos.
- El encuadre móvil se comprueba con los 55 modelos en pilas de ocho y cinco proporciones de ventana: 275 encuadres. Todos los vértices de las cajas quedan dentro de cámara, incluido el margen de la llegada animada. La revisión de distribución conservó los recursos; la corrección posterior de símbolos se detalla en su apartado.
- El modo `--layout-only` produjo 28 capturas y `board-report.json`; el informe detalla también las dimensiones de mazo, cara superior del descarte y asientos. Las 39 pruebas específicas se ejecutaron en la revisión inicial y aprobaron; salida en `specific-tests.log`. El comportamiento de dominio y transporte no se modifica en esta revisión visual.
- La ejecución completa posterior aprobó también las 148 distribuciones, los 275 encuadres y el resto del flujo de partida: 52 capturas y ningún error inesperado; resultado en `report.json`.
- El primer aumento de hasta el 8 % resultaba poco visible y podía quedar anulado en 3D porque se medía el canvas completo. Se comprobó que ese código estaba efectivamente desplegado. La corrección usa la huella proyectada de las cartas, busca un aumento del 25 % y permite desplazar la pila dentro del espacio libre. Las pruebas verifican el límite del 25 %, el tamaño original de TV y la ausencia de cartas sobre los asientos.
- Se añadieron 12 casos específicos de partida con una sola carta en el descarte, un jugador y dos bots: seis tamaños móviles en 2D y 3D. Todos alcanzaron el 25 % de ampliación (mínimo exigido por la prueba: 20 %). Se guardaron capturas antes/después en 390×844 y capturas ampliadas en 320×568. Las pruebas con ocho descartes incluyen también a esos tres participantes y exigen que la ampliación sea perceptible, además de proteger los jugadores.
- La nueva ejecución completa aprobó las 176 distribuciones y los 12 casos de una carta, junto al flujo de juego y los 275 encuadres: 62 capturas y ningún error inesperado. Con tres participantes, tanto las pilas de ocho como el descarte de una carta alcanzaron el 25 % en todos los tamaños móviles comprobados; la medición verifica también que las cartas ampliadas no invadan los asientos.

## Símbolos de las esquinas

Se corrigieron solo las ocho caras de bloqueo/cambio de sentido, en los cuatro colores. Blender reutilizó la geometría central para ambas esquinas, con escala 0,30 y giro inferior de 180 grados. Se regeneraron SVG, PNG 2D/3D, GLB, biblioteca Blender y galería; el estado selectivo registra 8 de 8. La escena activa del usuario conservó Cube, Camera y Light, sus posiciones y su selección.

- La suite específica aprobó 40 pruebas. Para cada GLB de acción se comparan las posiciones de los vértices y los índices de las caras de las cuatro piezas de esquina con las dos piezas centrales; se comprueban también escala, posición, giro inferior y ausencia de los antiguos índices de texto. Los SVG usan tres referencias a una misma definición, sin sustitutos X o <>.
- Chromium cargó los 16 renders de acción (ocho frontales y ocho en perspectiva), todos de 256×384. Las 16 comparaciones de silueta entre centro y esquinas de los PNG frontales superaron el umbral 0,85; el mínimo observado fue 0,9176. Hoja de revisión en `action-cards.png` y métricas en `action-cards-report.json`.
- Los 188 recursos de las otras 47 caras conservaron exactamente sus hashes SHA-256. No se cambiaron reglas, reparto, distribución de mesa ni recursos de otros juegos.
- La ejecución completa posterior a regenerar las cartas aprobó también el transporte y flujo de partida, las 176 distribuciones, los 12 casos de una carta y los 275 encuadres con los GLB actualizados: 62 capturas, hoja adicional de cartas y cero errores inesperados. La comparación de siluetas también queda incorporada a esa ejecución completa.

## Revisión del robo y de pantallas anteriores

Se consultó solo el estado público de la partida activa: límite 2, acumulación mixta, sin perder turno al pagar, evento de robo ordinario de dos cartas, awaitingPass=true y turno humano conservado. El usuario confirmó que recargar la pantalla hizo aparecer modal y pase. No se reclamó su identidad, no se enviaron jugadas ni se reiniciaron servicios. Las verificaciones aisladas anteriores no cubrían una pestaña que seguía ejecutando código de otra versión.

Se reprodujo además una regresión independiente: pagar una penalización sin salto y sin jugada dejaba iniciar otro robo ordinario. La prueba falló antes de corregir el dominio; ahora exige confirmar pase inmediatamente después de pagar. Las nuevas comprobaciones son:

- 7.776 escenarios de robo ordinario: las 24 combinaciones de acumulación, salto, color y modo de robo, todos los límites enteros 1–108, y carta jugable ausente, primera o al final del recorrido. Se comprueban suministro insuficiente, parada al encontrar jugada, rechazo de otro robo y conservación de las 108 cartas.
- 1.920 estados de pago: mismas 24 configuraciones, límites 1/2/4/108, deudas 2/4/6/8, sin jugada, jugada primera/última, suministro vacío o incompleto. Son estados controlados del dominio, incluidos importes de deuda que no se originarían con todas las opciones de acumulación; las secuencias legales de acumulación se comprueban por separado. Con salto avanza; sin salto permite jugar o confirmar pase, sin segundo robo ordinario.
- Diez intentos adicionales de robo rechazados sin mutar estado con 2, 3 y 10 participantes; un turno posterior vuelve a disponer de su propio límite.
- 192 partidas por WebSocket: 24 configuraciones, límites 1/2/4/108 y presencia/ausencia de jugable. Configuración propagada al iniciar, mano privada frente a TV, revisión atrasada, solicitud repetida con el mismo identificador, rechazo de un segundo robo con revisión nueva y recuperación de la misma mano/pase mediante token. Se comprueba también clientBuild en los estados públicos y privados.
- Cuatro pruebas de conexión: misma compilación sin recarga, otra compilación con una única recarga y token conservado, compatibilidad con servidores sin identificador y ACK tardío sin duplicar el robo.
- Chromium ejecuta 48 escenarios adicionales: robo ordinario y pago de +2 para las 24 configuraciones. Comprueba modal y botón tras límite o pago sin salto, ausencia de modal cuando se encuentra jugada o se salta por configuración, y mazo bloqueado después de pagar. Simula dos cambios de compilación: una recarga por cambio, sin bucle, misma identidad, mano, partida y revisión, y pase pendiente recuperado sin una acción automática.

## Suite general y límite conocido

La comprobación general anterior a esta revisión de mesa dio **139 aprobadas de 140**. La única fallida era la prueba preexistente `ciclo común generado, rooms=false: inicio, resultados, revancha y cancelación`, en `tests/game-scaffold.test.mjs`: `Cannot access 'initialRegistry' before initialization` (fixture línea 79). Ese archivo no se ha modificado: registra pruebas antes de inicializar una constante mediante await de nivel superior. Esta revisión ha vuelto a ejecutar la suite específica y Chromium; no se presenta la suite general como aprobada ni como repetida ahora.

El primer intento de la suite con el código montado no encontraba dependencias al resolver desde /workspace; se completó un volumen aislado con las dependencias existentes de la imagen. El resultado anterior corresponde al entorno corregido.

Pendiente prueba manual con teléfonos y mandos de TV físicos, redes LAN reales, teclados de sistema y pérdida de Wi-Fi. Chromium y las pruebas de orientación con API simuladas no sustituyen esos dispositivos. No se ha verificado instalación PWA ni persistencia tras reinicios (el estado es volátil).
