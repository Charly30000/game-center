# Verificación del proyecto

Las comprobaciones generales del centro cubren construcción Docker, publicación del puerto, aislamiento de juegos, arranque bajo demanda y retirada por inactividad. Se ejecutan dentro de contenedores, sin instalar herramientas en el anfitrión ni cambiar sus variables de entorno.

## Giro en TV y Jugador anfitrión — 8 de diciembre de 2026

Pasaron 430 pruebas con `npm test` en Docker. En Chromium, `tests/browser/host-view.mjs` comprobó el giro desde TV independiente y desde ambas vistas del anfitrión en los seis juegos y en la plantilla con y sin salas. La orientación simulada se conservó tanto al iniciar como al volver de TV, mostrar resultados, pedir revancha y recuperar pantalla completa. El flujo de la plantilla con WebSocket pasó 142 comprobaciones. [Control común de orientación](interface-contract.md#orientación-y-navegación).

## Giro de pantalla — 7 de diciembre de 2026

Pasaron 430 pruebas con `npm test` en Docker. En Chromium, `tests/browser/host-view.mjs` comprobó **Girar pantalla** en los seis juegos y en la plantilla con y sin salas. La API de orientación simulada verificó los cambios de vertical a horizontal y de vuelta, la visibilidad en pantalla completa y en modo instalado, la liberación al salir y el aviso ante un rechazo. La cabecera se comprobó a 320×568 y 568×320. El flujo de la plantilla con WebSocket completó 142 comprobaciones sin errores. [Control común de orientación](interface-contract.md#orientación-y-navegación).

El recorrido de Artistísimos con su servidor pasó en Chromium y WebKit, con siete tamaños de pantalla.

La ampliación del botón se verificó en los seis juegos y en la plantilla con y sin salas. La prueba comprueba que aparece en perfil, espera, partida y resultados, que una pulsación en pestaña normal solicita pantalla completa antes del giro y que el botón sigue visible al salir de pantalla completa. El flujo de la plantilla volvió a pasar sus 142 comprobaciones y Artistísimos pasó en Chromium y WebKit.

## Jugador anfitrión — 7 de diciembre de 2026

- Pasaron 430 pruebas con `npm test` en Docker. Los ocho casos de `tests/host-device.test.mjs` verifican permisos, cambio de vista, continuidad de la plaza, reconexión desde resultados, revancha, empate y cancelación.
- `tests/browser/host-view.mjs` recorrió los seis juegos del catálogo y dos copias de la plantilla en Chromium a 320×568, 568×320 y 1280×720. Comprobó la carga de las tarjetas, los cambios manuales y automáticos, el acceso a la cabecera con diálogos abiertos y la retirada del lienzo 3D de TV en Bingo, Dominó, 4 Colors e Imperio Urbano.
- El mismo recorrido pasó tras sustituir las ilustraciones por el móvil con el distintivo de ajustes. [Ilustraciones de Jugador anfitrión](assets/README.md#jugador-anfitrión).
- `tests/browser/template-flow.mjs` completó 142 comprobaciones sin errores de navegador. En ambas variantes de la plantilla se verificó la recuperación de la vista TV del anfitrión tras recargar con el WebSocket del juego. [Flujo del Jugador anfitrión](template-flow.md#jugador-anfitrión).

## Cabecera del selector y plazos de inactividad

- Chromium y WebKit comprobaron los cinco juegos a 1280×720, 390×844, 320×568 y 568×320. Verificaron que el título, el cupo y «Cerrar sala» comparten fila, junto con la confirmación y el cierre. Las dos variantes de la plantilla completaron 140 comprobaciones en Chromium.
- Pasaron las 36 pruebas del gestor, la caducidad y el generador. Con reloj simulado se verificó la retirada del proceso a las cuatro horas, el plazo predeterminado de una hora por sala y el ajuste a 15 minutos. Compose pasó la validación de configuración.

## Game Center 2.0.0 — 3 de diciembre de 2026

- `npm test` pasó 398 pruebas en Docker. Incluye arranques concurrentes, puertos dinámicos privados, nueva apertura tras una caída, salida al perder el canal IPC, retirada por inactividad, y caducidad de salas con reloj simulado.
- Chromium y WebKit recorrieron los cinco juegos desde el catálogo real en Docker. Se comprobó el cupo desde el listado y el selector, la TV con dos perfiles móviles, la reconexión, el inicio, la cancelación del cierre y el regreso a selección de todos los dispositivos tras confirmar el cierre. Los controles se comprobaron a 1280×720, 390×844, 320×568 y 568×320.
- La plantilla generada con y sin selector de salas pasó 140 comprobaciones de navegador. La prueba del generador arrancó además su punto de entrada real como proceso hijo y verificó HTTP y WebSocket.
- La integración de Bingo completó una partida de 89 turnos por WebSocket, con dos televisiones, reconexión y revancha. También comprobó la retirada real del proceso por inactividad y su nuevo arranque al volver al juego.
- La prueba de navegador de Imperio Urbano pasó en un contenedor aislado con mesas de 1, 2, 4 y 8 personas. Verificó la compra, la subasta, el cambio de vista 3D a 2D, la recuperación tras perder WebGL y la revancha.
- Dominó pasó su recorrido de navegador con 79 comprobaciones de tamaño y sin errores de JavaScript. 4 Colors pasó 18 casos de resultados entre televisión y móvil.
- Parchís pasó 21 comprobaciones visuales de cámara y 120 de puntuación. El recorrido ampliado volvió a agotar la espera del salto de la segunda ficha de una salida doble, un caso ya registrado en la [verificación de Parchís](../games/parchis/docs/verification.md). El recorrido del catálogo, reconexión, inicio y cierre de sala pasó en Chromium y WebKit.
- `docker compose config --quiet` validó Compose. Los scripts de arranque se probaron con comandos simulados dentro de contenedores Linux y PowerShell. No se verificó un arranque en Windows nativo ni en dispositivos físicos.

## Recuperación de jugadores al empezar

Pasaron **392 pruebas** en Docker. Los ensayos de dominio verificaron el reparto para perfiles confirmados sin conexión en los cinco juegos, la recuperación por credencial y por selección manual y la revancha. En cuatro juegos se simularon dos horas de ausencia antes de cada reparto. Las bases generadas con y sin salas también conservaron la plaza. Chromium verificó el caso de Bingo con un móvil cerrado justo antes de iniciar, además de las 140 comprobaciones del recorrido de la plantilla.

## Iconos y pantalla completa

Las **385 pruebas** de la suite general pasaron en Docker. `tests/browser/shared-controls.mjs` comprobó el catálogo y los cinco juegos en Chromium y WebKit a 320×568, 390×844 y 568×320. Verificó la carga de los SVG compartidos, las variantes de audio, que los controles caben en la cabecera y que el botón de pantalla completa se oculta al simular una API ausente. Con la API simulada se comprobó también la activación desde el botón, la salida de pantalla completa y el aviso al rechazar la petición. El recorrido utiliza tamaños de iPhone en navegador, con la comprobación en un iPhone físico pendiente. [Contrato común](interface-contract.md#orientación-y-navegación).

La plantilla con y sin salas pasó también las **140 comprobaciones** de su recorrido en Chromium.

## Todos los participantes en resultados — 27 de noviembre de 2026

Se aplica el [contrato común de resultados](interface-contract.md#confirmaciones-y-ciclo-de-sesión) a Bingo, Dominó y las nuevas copias del generador; 4 Colors y Parchís ya incluían a todos los participantes. Los ganadores actuales siguen destacados y no se incorporan espectadores por tener puntuaciones anteriores. La documentación que produce `scripts/game-documentation.mjs` también recoge este comportamiento.

- **31 pruebas aprobadas, cero fallos**, ejecutando `tests/results-roster.test.mjs`, `tests/game-scaffold.test.mjs`, `games/domino/tests/presentation.test.mjs` y `games/parchis/tests/results.test.mjs`. Incluyen TV y móviles, participantes sin puntos o victorias, desconectados, bots donde existen, empates y exclusión de espectadores. Las dos copias realmente generadas, con y sin salas, se comprueban con todos los participantes a cero. También pasan las pruebas existentes del generador y de clasificación de Parchís.
- **72 casos de Chromium aprobados, cero errores JavaScript**, con `tests/browser/results-roster.mjs`: cuatro juegos y dos copias nuevas de la plantilla generadas únicamente en `/tmp`, TV/jugador a 320×568, 390×844, 568×320, 844×390, 1280×720 y 1920×1080. Se usan sus vistas, estilos y recursos reales, con estados controlados de resultados y el máximo de participantes: 40 en Bingo y cada plantilla, 8 en Dominó, 10 en 4 Colors y 6 en Parchís. Bingo conserva también el espacio del presentador en TV.
- Se comprueba que estén todas las tarjetas, solo se destaque al ganador actual, no haya desbordamiento de página, los controles permanezcan separados de la lista y pueda alcanzarse el último participante mediante el desplazamiento interno. Se guardan **24 capturas** e informe en `artifacts/results-roster/report.json`; se inspeccionaron capturas de Bingo móvil, Dominó móvil y plantilla en TV.

Todo se ejecutó en contenedores temporales sin red, con el código de trabajo montado en solo lectura y las dependencias existentes. Estas comprobaciones montan pantallas de resultados con datos controlados; no sustituyen una partida completa ni una prueba en dispositivos físicos. No se ha repetido la suite general completa ni desplegado el código o reiniciado servicios.

## Plantilla común con salas opcionales — 20 de noviembre de 2026

La suite general pasa **119 pruebas** en Docker temporal sin red ni socket Docker. Comprueba que los archivos del ciclo común generado son idénticos con y sin salas, efectos sincronizados y ausencia de rondas o finalización arbitraria desde TV, permisos, datos privados, finalización interna validada, estadísticas, revancha, cancelación y reposición de la última sala. Se ejecutan también las cinco pruebas copiadas a las bases generadas, incluidas orientación configurada, rechazo de APIs y pantalla completa explícita en escritorio.

`tests/browser/template-flow.mjs` genera dos juegos exclusivamente en `/tmp` y pasa **140 comprobaciones visuales e interactivas**, sin errores JavaScript ni confirmaciones nativas. Recorre salas numeradas, TV/Jugador, perfil de 8 y 20 personajes, teclado, espera, dos TV, inicio confirmado, espacio de juego, cancelación, recuperación y toma de sesión, pérdida y recuperación de WebSocket, resultados, empate y revancha. Verifica que TV no solicita orientación ni muestra pantalla completa; el jugador conserva su control de restauración. La ayuda de reconexión utiliza la URL compartible del centro y conserva la sala, incluso entrando desde localhost.

Se revisan 1920×1080, 1280×720, 390×844, 320×568, 667×375 y 568×320, además de alturas de teclado 420/700/844. Las listas de 40 perfiles mantienen su scroll interno, se desplazan en TV y se pausan al interactuar. El formulario conserva el mismo input ante estados ajenos y las acciones de resultados conservan sus nodos ante duplicados. Capturas e informe local en `artifacts/template-flow/`; informe de suite en `artifacts/unit-report.txt`.

`tests/browser/scaffold.mjs` delega en esta misma batería; no hay una segunda lógica de recorrido. El servidor `scaffold-server.mjs` pertenece a la revisión histórica anterior y no es necesario para la batería actual. El [flujo común](template-flow.md) sustituye los ejemplos anteriores de rondas, Vaciar jugadores y Finalizar partida. No se han modificado los juegos existentes, registrado juegos en el catálogo real ni reiniciado servicios. Chromium emulado no sustituye dispositivos físicos ni acredita la mecánica que se añada a cada juego.

## Recreación de juegos al arrancar — 10 de noviembre de 2026

La suite general pasa **92 pruebas** en un contenedor temporal sin red ni socket Docker. Las nuevas comprobaciones de mantenimiento utilizan un adaptador Docker simulado: retirada de juegos propios en marcha y detenidos, limpieza de juegos fuera del registro, exclusión de otras instancias y del centro, recreación de todo el catálogo con la imagen/configuración compartidas y ausencia de órdenes de inicio. También comprueban que el centro adopta los juegos detenidos y arranca exclusivamente el solicitado bajo demanda.

El arranque Linux se ejecuta con `ip` y `docker` simulados: orden construir → detener centro → recrear juegos → encender centro; URL detectada transmitida a todos los comandos; fallo de construcción sin detener servicios; fallo de mantenimiento sin continuar; y modo de consulta sin Docker. En Windows se ejecutó `powershell -NoProfile -ExecutionPolicy Bypass -File tests/start-script.windows.ps1`: cuatro escenarios equivalentes con Docker sustituido por una función, incluidos orden y restauración del entorno del proceso. Se validó además la sintaxis del `.ps1` con el parser de PowerShell. No se ejecutaron los scripts contra el Docker real, ni se detuvo o recreó ningún servicio existente.

La inspección de solo lectura que motivó el cambio encontró el centro con la imagen nueva y `gamecenter-domino` con otra imagen antigua sin `layoutVersion`. La imagen nueva sí produce `layoutVersion: 1`. Para aplicar la nueva secuencia hay que volver a ejecutar el script del proyecto; véase [operación](operations.md#uso-diario). El mantenimiento real y su duración quedan pendientes de esa ejecución autorizada por el usuario.

## Plantilla y comando de creación — 9 de noviembre de 2026

Historial de la plantilla anterior. El contrato vigente y las pruebas actuales están en la revisión del 20 de noviembre y en el [flujo común](template-flow.md).

La imagen pasa **61 pruebas automatizadas**. Se comprobó también `npm run game:create` con `--dry-run` y todas las decisiones explícitas, sin escribir ningún juego real. El diálogo se prueba con respuestas inválidas consecutivas, repregunta inmediata, orientación 1/2 y selección de juegos por número. Se verifica la numeración creciente desde Bingo (1), el orden aunque el JSON esté desordenado y el rechazo uniforme de números, identificadores y puertos duplicados.

Las pruebas de `tests/game-scaffold.test.mjs` crean proyectos temporales: validan decisiones obligatorias, simulación sin escritura, rechazo de IDs/rutas inválidos y destinos existentes, registro y puerto, estructura completa, avatares copiados sin dependencia del origen, nombres simultáneos y unicidad obligatoria entre todas las salas incluso tras desconectar al propietario, privacidad, dos TV, aislamiento, sesiones y reset. Comprueban salud y WebSocket reales, deduplicación de solicitudes, CLI no interactivo y ejecución de los tests que recibe un juego de un solo jugador. Un bloqueo existente se respeta.

`tests/browser/scaffold-server.mjs` genera dos juegos únicamente en `/tmp` y sirve una pasarela de pruebas sin socket Docker ni puertos públicos. `tests/browser/scaffold.mjs` utiliza un solo Chromium con contextos independientes: portada propia del catálogo, dos TV, nombre recortado y duplicados, reglas compartidas, inicio, recuperación y toma de sesión, credencial conservada al volver al selector, TV no persistida, salas aisladas y retorno coordinado desde resultados. Comprueba la interfaz en 1920×1080, 1280×720, 667×375, 568×320, 390×844 y 320×568. Artefactos temporales en `artifacts/scaffold/`.

Tras unificar el catálogo se volvió a ejecutar esta revisión sin errores: las tarjetas siguen el orden 1/2/3 y todas cargan su portada propia. La portada autónoma de Bingo conserva BIN / GO!, la ilustración y las fuentes incrustadas; se comprobó su carga en los seis tamaños y se revisaron visualmente las capturas de 1280×720 y 320×568.

Las pruebas no crean juegos en el catálogo real y no reinician servicios existentes. La plantilla es una base de entrada y preparación: no certifica mecánicas futuras ni compatibilidad con cada TV física. Los juegos generados mantienen su propia documentación de verificaciones pendientes.

La revisión adicional conecta 40 jugadores mediante WebSocket, comprueba el desplazamiento automático de sus tarjetas al retirar el puntero y permite vaciar el lobby desde TV. El registro único real `server/games.json` contiene solo Bingo, con número 1; los juegos de prueba se crean exclusivamente en proyectos temporales.

La verificación de reglas, sesiones, interfaz y recursos propios de cada juego se mantiene en su documentación:

- [Bingo: pruebas y límites de verificación](../games/bingo/docs/verification.md).

Consultar [operación](operations.md) para los comandos generales y el README de cada juego para su ejecución y validación específicas.

La conexión por QR se cubre con pruebas de selección de dirección y puerto, y decodificación independiente del QR renderizado en ocho tamaños. Se comprueban la entrada por localhost, cambio de IP y ausencia de una dirección compartible. Con un catálogo largo se verifica que el QR queda fijo a la izquierda mientras solo se desplazan las tarjetas en escritorio, y que en móvil aparece al principio del listado con scroll normal. El arranque Linux se verifica en un contenedor con interfaces y Docker simulados, sin iniciar servicios reales. Véanse [detalle y ejecución](connection.md#verificación). La revisión inicial del QR se realizó con una batería de 37 pruebas; las pruebas de cámara física y distancia de lectura no se han ejecutado.
