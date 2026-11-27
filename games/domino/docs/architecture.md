# Arquitectura de Dominó

## Dominio y transporte

- `domain/hub.mjs`: salas, participantes, unicidad global de nombres, sesiones, permisos y fases. Los bots son perfiles de servidor en `room.players`, sin token ni dispositivo; `syncBots` crea o retira sus identidades al validar `settings.botCount`. Las plazas humanas reservadas cuentan para el límite y una partida siempre requiere una persona preparada y conectada. El rival automático de una persona usa el mismo mecanismo.
- `domain/match.mjs`: baraja, reparto, salida, jugadas, robo por posición, pases, cierre, puntuaciones, victorias y rival automático. `previewPlacement()` orienta una candidata como una jugada real y calcula su destino sobre una copia del cursor; no modifica la partida.
- `domain/board.mjs`: fija posición, giro y escala de cada ficha una sola vez. Brazos independientes que crecen por extremos, cruzan dobles y giran tras cinco fichas en cada tramo recto (el inicial cuenta ambos extremos y la salida), o antes si se alcanza un borde. Escala de dominio 0,30 para reservar las filas de hasta 56 fichas dentro del tapete de 19,1×15,7 unidades. La cámara compensa esa escala para conservar el tamaño inicial de pantalla; no se modifican los recursos. Las colocaciones previas permanecen inmutables.
- `transport/server.mjs`: HTTP de salud y WebSocket persistente, latidos, límites y deduplicación por ID de solicitud. No decide reglas visuales ni de partida.

`lobby → playing → results`; cada reparto es una partida completa. Otra partida conserva puntos y victorias de participantes preparados y conectados y renueva identificadores. Cancelar borra jugadores, credenciales y resultados, mantiene TV en espera y devuelve jugadores al selector. `reset` devuelve también las TV al selector. El servidor rechaza `roundId`, `gameId` o `revision` anteriores. El bot actúa desde `hub.tick()` tras una pausa de 1,4 s, usando las mismas reglas y acciones que las personas.

`me.privateData` contiene únicamente la mano y destinos del receptor. Cada movimiento legal privado incluye `placements` por lado. El pozo permanece en servidor: el cliente solo conoce su cantidad y selecciona un índice de su revisión. El índice se valida antes de extraer. `drawingId` comunica quién está robando sin mostrar valores. Una colocación pública incluye `tileId` y revisión para animación; un robo nunca los publica. Ver [protocolo](protocol.md).

## Presentación e interacción

- `public/app.js`: entrada, perfiles, espera y ciclo de vida de la vista. `gameplay.js`: coordina tablero siempre visible, mano, destinos, pozo, controles y resultados sin reconstruir los lienzos en cada estado.
- `public/bot-settings.js`/`bot-settings.css`: flechas de cantidad de bots, límites según perfiles humanos, estado pendiente y conexión. La preparación de TV actualiza este controlador sin reconstruirlo para conservar el foco; el servidor conserva la autoridad sobre plazas, identidades y reglas.
- `board-view.js`: encuadre por límites ocupados, rotación visual, proyección a píxeles, destino cercano y trayectoria temporal de colocación. Es cálculo puro, compartido por 2D y 3D.
- `table-layout.js`: proyección de colocaciones públicas y distribuciones en píxeles de mano y pozo. Dibujo y zonas táctiles usan las mismas posiciones.
- `scene.js`: modelos GLB originales con cámara ortográfica cenital, encuadre automático, vistas de mano/pozo y animaciones. La mesa se representa en TV; el tablero móvil usa fondo CSS y las mismas fichas, sin cargar el modelo de mesa innecesariamente.
- `static-board.js`: imágenes PNG originales con el mismo encuadre y trayectoria de colocación. Conserva los nodos de imagen/sprites durante el vuelo para no recrearlos ni recargarlos en cada fotograma. La imagen de mesa puede quedar recortada al acercar la cámara, mientras las fichas permanecen encuadradas. No importa Three.js.
- `hand-gesture.js`: proyecta el movimiento hacia el tablero real y distingue la salida de la mano durante la ordenación.
- `hand.js`: mano completa en filas, orden local por proximidad bidimensional, selección, pulsación mantenida y drag hacia el tablero. `drag-ghost.js`: representación 3D del gesto, reutilizada y movida mediante CSS fuera del recorte de la mano.
- `stock-picker.js`: una escena con fichas boca abajo y botones superpuestos para todas las posiciones del pozo; no obtiene sus valores. Se libera al cerrar el pozo.
- `turn-indicator.js`/`turns.css`: estado de turno, anuncio único y dirección. `play-board.css`: composición vertical, destinos, pozo y encuadre central TV.
- `results.js`/`player-cards.js`: resultados, tarjetas y contadores. Sus nodos permanecen estables mientras no cambie el resultado, conservando los clics en «Otra partida».
- `orientation.js`, `viewport.js`, `dialogs.js`: orientación vertical solicitada, altura visible, avatares cuadrados y confirmaciones integradas según el [contrato común](../../../docs/interface-contract.md). Soluciones copiadas localmente de Bingo, sin dependencia de ese juego.

## Cámara y geometría

`fitBoard()` obtiene los límites de fichas y destinos privados, añade margen y limita la densidad máxima. Una cadena corta se ve grande; al crecer se reduce el factor píxeles/unidad sin cambiar sus coordenadas. Cada dispositivo aplica su rotación de vista; vertical usa un cuarto de vuelta. La proyección pura sitúa también los círculos y permite elegir el extremo más cercano al soltar. Se rechazan soltados fuera del área del tablero o demasiado lejos de un destino legal.

La TV no permite navegación manual y reserva espacio central separado de las tarjetas. El móvil permite arrastre, pellizco y giro con dos dedos. «Centrar» y una nueva revisión restauran el encuadre automático. El orden de la mano permanece local y se conserva durante la espera; nunca se envía al servidor.

## Animación entre pantallas

El evento de colocación se identifica con `game.id` y la revisión que lo aceptó. Solo una transición posterior al primer estado de la vista inicia el vuelo; las repeticiones y recuperaciones no reproducen eventos anteriores. La ficha se desplaza desde el asiento del autor hasta su colocación; cada pantalla proyecta el origen a su composición. La vista 3D añade un giro y elevación usando el mismo modelo. 2D anima el mismo recorrido con el atlas existente. Los demás jugadores no reciben la ficha durante el gesto privado: la animación comienza al confirmar la jugada.

Duración de vuelo 520 ms. Una jugada ganadora aplaza localmente el resumen 560 ms para terminar de representar la colocación; el resultado ya está decidido por el servidor. Movimiento reducido elimina el vuelo y la espera. El aviso «¡Es tu turno!» usa una clave distinta, de partida/identidad/jugador activo, para no repetirse al robar.

## Aviso de pase y resultados

`pass-notice.js` controla la modal integrada de pase a partir de canPass, identidad, partida y revisión del servidor. Deduplica avisos, invalida confirmaciones atrasadas y permite reabrir con Pasar; no decide ni adelanta turnos. `results.js` distingue empate y muestra los puntos de mano separados de los premios acumulados.

## Audio

`audio-cues.js` deriva los eventos de los estados del servidor sin decidir reglas. `domino-audio.js` reproduce efectos Web Audio locales por rol, controla silencio y desbloqueo por gesto y cancela reproducciones pendientes. No depende de efectos 3D ni importa código o recursos de otros juegos en ejecución. Ver [audio y licencias](audio.md).

## Recursos y operación

Los modelos 2D/3D y sus texturas no se han modificado. Se reutilizan geometrías y materiales GLB; cámara y transformaciones son de presentación. Las escenas dibujan bajo demanda, limitan densidad a 1,6, pausan al ocultar la página y liberan su contexto WebGL al desmontarse. Las cargas son diferidas: TV 2D no importa el 3D; móvil carga tablero/mano y solo añade pozo o representación del drag cuando procede.

Sin importaciones específicas desde otro juego. Estado en memoria, contenedor de solo lectura, sin persistencia de sesiones tras reinicio. Si se requiere persistencia, usar SQLite y almacenamiento exclusivo del juego. [Operación](operations.md), [verificación](verification.md).
