# Decisiones de implementación

## Confirmadas por el usuario el 23/11/2026

- Salas públicas: conservar el sistema ya generado. Máximo 24 salas en LAN, sin contraseña, numeración automática, [caducidad configurable](../../../docs/operations.md#configuración) y cierre desde el selector de dispositivo o desde TV en preparación.
- Reutilizar los avatares de Bingo mediante copias locales en `public/assets/avatars/`, sin dependencias HTTP, imports o enlaces al juego original.
- Proteger la ficha cuando está activada la opción correspondiente frente a tres seises. La frase «será eliminada» del encargo era una errata. El usuario pidió el 24/11/2026 que esta protección estuviera activada por defecto; sigue siendo desactivable. El 25/11/2026 confirmó que esperaba protección en otro seguro del recorrido: se amplía a todos los seguros, se renombra el ajuste a «Proteger las fichas en seguros frente a tres seises» y se conserva la clave interna `protectLastSafe`. Pasillo y meta permanecen protegidos siempre. [Alcance y premios](rules.md).
- Autorizadas la construcción de imágenes Docker y las pruebas en contenedores temporales, con volumen de dependencias y capturas. No se ha autorizado detener ni reiniciar servicios existentes.
- Corrección visual solicitada durante la revisión: representar Parchís, evitando el aspecto de ludo. Se ha rehecho la geometría de casillas rectangulares numeradas, pasillos de siete casillas, seguros circulares y casas anulares, además de corregir la ilustración de portada.

## Base y aislamiento

- Interfaz inicial silenciosa, aclaración del 26/11/2026: salas, roles, perfiles, recuperación y preparación no emiten clics ni sonidos de error. El desbloqueo de audio por interacción es silencioso; únicamente la partida y sus resultados reproducen sonidos. Al volver a preparación se detienen los que estén en curso.

- Audio del 26/11/2026, revisión actual: se descarta Kenney a petición del usuario. Se usan grabaciones CC0 de fichas de Aidan_Walker y dados de Wuzzy, con recorte alrededor del contacto y normalización audible. Se copian con autorización las fanfarrias CC0 completas de 4 Colors, de cynicmusic y Cal McEachern. La aclaración de duración se refiere a los otros juegos: aproximadamente 4,77 s para victoria y 3,67 s para derrota. Previsualizar o cambiar de ficha nunca emite sonido. Dado y movimientos se escuchan en TV y todos los móviles en partida, con silencio local independiente. El dado admite recepción tardía mientras siga girando. [Catálogo y procedencia](audio.md).

- Aclaración de puntuación del 26/11/2026: cuatro combinaciones. Sin equipos, final al primero concede un punto al ganador y final hasta quedar uno concede N−puesto. Con equipos, final al primero concede un punto a cada integrante ganador; hasta quedar uno suma N−puesto por equipo y acredita el total completo a cada integrante. Sustituye la antigua base de puntos por metas/capturas del final al primero. [Tabla vigente](results.md).

- Revisión del 26/11/2026: al devolver la ficha por tres seises, animar su regreso recto a casa después del giro. Mantener las protecciones existentes y bloquear el siguiente turno hasta completar regreso y cámara. [Línea temporal](piece-movement.md).

- Revisión del 26/11/2026: cada jugador puede cambiar en cualquier momento su propio check de seguimiento de cámara, activado inicialmente. La elección es local del navegador, independiente de TV, y el seguimiento temporal conserva el encuadre manual. [Interacción y almacenamiento](board-camera.md).

- Revisión del 25/11/2026: las fichas comidas vuelven a su casa en línea recta, con duración autoritativa y seguimiento de TV cuando está activado. Varias víctimas regresan juntas y las capturas de una salida doble se completan en orden. [Movimiento](piece-movement.md).
- Resultados y puestos del 25/11/2026: todos los integrantes reciben la puntuación total de su equipo y los resultados incluyen también a quienes tienen cero puntos. El modo «hasta quedar uno» completa la clasificación individual, asigna N−puesto puntos según el número de participantes y suma esos puntos por equipo. Hay medallas para todos los puestos y avisos de llegada en todas las pantallas. [Reglas finales](results.md).

El 25/11/2026 el usuario pidió permitir capturas aliadas al sacar ficha sobre una salida con dos ocupantes, conservando la protección de una ocupante y la imposibilidad de capturar fichas propias. Se respeta la selección de la última ficha de otro color o todas, sin preferencia por equipo, y el premio de veinte configurable. Los movimientos normales conservan su protección entre compañeros. La heurística de bots penaliza una captura aliada opcional. La inspección local de `e.smali` confirma el caso en `a(IZZ)` (obligación de sacar), `i()` (salida roja alrededor de 63950–64090) y `c(String)` (selección por color, retorno a casa alrededor de 25140–25180 y registro por víctima). Se reimplementa en el motor propio, sin copiar código ni recursos. [Reglas vigentes](rules.md).

Al comenzar ya existían `games/parchis/` y su registro como juego 4, con la base del asistente. Se ha completado esa base sin volver a ejecutar `npm run game:create` sobre el destino existente ni sobrescribir otros juegos. Se conserva su flujo de perfiles, salas y sesiones. No se han copiado sonidos, fondos, ilustraciones o smali de la app.

## Decisiones técnicas

- Una persona por color, mínimo dos participantes sumando humanos y bots, incluyendo siempre al menos una persona preparada y conectada para iniciar o repetir; máximo el número de colores del tablero. Una persona puede jugar contra CPU. Las identidades pendientes y desconectadas reservan plaza hasta cancelar o cerrar la sala.
- Sin participantes nuevos tras iniciar. Las identidades existentes pueden recuperar su sesión; los bots no son identidades recuperables.
- Preparación vertical opcional y partida con giro libre: tanto vertical como horizontal. Pantalla completa opcional. La TV puede cambiar de orientación con el botón de giro.
- Estado en memoria por sala, sin persistencia tras reinicio. No se necesita SQLite para estas decisiones.
- Un observador mantiene activa la sala. Tras 20 segundos sin conexión del jugador de turno, el servidor utiliza la heurística normal para continuar; la identidad y sus fichas siguen perteneciendo al jugador. Si no quedan conexiones en la sala, la mecánica se pausa.
- Color elegido por casillero, conservado tras el sorteo. Cinco acabados ilustrados con mapas de casillas, sin cambios de mecánica. El tablero clásico tiene 68 casillas y cada sector adicional añade 17. Los dados usan modelos originales de Blender en WebGL, cargados solo en 3D, con alternativa 2D y sin motor de cuerpos rígidos.
- Cada persona elige equipo y mueve sus propias fichas. La revisión del 25/11/2026 sustituye la finalización temprana por equipo completo: en «Acabar si solo queda un jugador» se conserva la clasificación individual hasta quedar uno y se suman puntos por puesto para los equipos. «Acabar cuando gana un jugador» concede la victoria a todo el equipo del primero. Cada integrante recibe el total de puntos de su equipo. [Resultados vigentes](results.md).
- El usuario pidió el 24/11/2026 condiciones de finalización mediante radios: exactamente una seleccionada, con final al primer jugador como valor inicial. La configuración se sincroniza de forma atómica y se valida también en el servidor.
- Bots: tres niveles propios, sin dados manipulados. No se afirma equivalencia exacta con el algoritmo ofuscado original.
- Audio pendiente por petición expresa. La [investigación de derechos](audio-rights.md) no ha acreditado autorización para los 16 OGG del APK.

Las reglas concretas y sus prioridades están en [reglas](rules.md). Las verificaciones reales y sus límites están en [verificación](verification.md).

## Revisión de preparación y tableros · 23/11/2026

El encargo posterior sustituye las decisiones anteriores que fueran incompatibles:

- Humanos eligen equipo y casa desde su móvil antes de iniciar; la TV solo configura equipo, dificultad y casa de las CPU desde sus tarjetas.
- Cantidad CPU con flechas, siguiendo la interacción de 4 Colors pero con archivos propios. Nivel normal por defecto. Grupos de equipos dentro de recuadros en TV.
- Se retira «última ficha movida, incluidos premios». Solo quedan última ficha del dado, saltar turno y continuar. No se muestra prosa comparativa con aplicaciones de referencia en la interfaz.
- Sorteo inicial de todos los dados y, según la revisión del usuario del 24/11/2026, desempates solo entre quienes comparten resultado dentro del mismo grupo. Las posiciones y prioridades ya decididas se conservan; los nuevos empates forman subgrupos que vuelven a tirar hasta resolverse. Orden descendente dentro de cada grupo y colores conservados. La revancha comienza con una nueva tirada de todos.
- Fichas sin números, dos ocupantes lado a lado, primer toque previsualiza y segundo confirma. Durante el giro no se anticipan posiciones ni ayudas. El progreso representa recorrido mediante barras.
- Cinco temas: Madera, Jardín, Cosmos, Halloween y Navidad. Navidad sin personajes. Imágenes completas y vistas ligeras para 3–6 colores, ambos sentidos y mapas de rutas/casas para 1–8 fichas.

La arquitectura actual sustituye la descripción inicial de tablero solo vectorial: se exportan imágenes WebP sobre ilustraciones originales y se utiliza una capa SVG de interacción con idénticas coordenadas. Véanse [arquitectura](architecture.md), [interfaz](interface.md) y [recursos](../art/README.md).


## Revisión de centro, avisos y reglas · 23/11/2026

- Todos los participantes empiezan en el centro compartido; pueden volver allí para intercambiar o dejar su casa al azar. Solo se sortean los huecos libres al confirmar desde TV y se respetan las reservas explícitas.
- Tablero de preparación siempre visible en TV y elecciones sincronizadas; avatares mayores en móvil. Se retira la ampliación modal.
- Avisos grandes temporales de turno y captura; la casa activa se distingue en el tablero y el lateral se dedica a estadísticas. Bordes de fichas más contrastados y regiones estables sin desplazamiento automático de tarjetas en preparación.
- Nuevas reglas opcionales, inicialmente desactivadas: «Puentes en el pasillo de llegada» y «Contar solo 6 tras la primera ficha en meta». El usuario precisó el 24/11/2026 que tras la primera meta se anula cualquier avance extra del seis: tanto siete como doce pasan a seis cuando la opción está activa.
- Fondos propios que siguen los cinco temas, derivados de las ilustraciones de Parchís. Navidad continúa sin personajes.
- Progreso con dos decimales y cálculo contrastado contra el APK suministrado: [fórmula y evidencia](progress.md). Casa cero, salida uno, meta 55/72/89/106 según tablero; el 100,00 % exige terminar todas las fichas.


## Revisión de avisos, nombres y salida · 23/11/2026

- El aviso de turno se cierra al tocarlo, sin ejecutar acciones sobre el tablero, y conserva su caducidad automática. En TV se cierra además al comenzar el lanzamiento; no vuelve a aparecer por actualizaciones del mismo turno.
- El aviso de captura identifica al atacante y a la víctima o víctimas.
- Los nombres del tablero usan cajas claras con texto oscuro en negrita; la disposición se comparte entre preparación y partida. Las etiquetas superiores y laterales quedan fuera del recorrido, y el nombre completo permanece accesible al abreviar.
- Al sacar ficha, una única ocupante de la salida nunca se captura. Solo se permite la captura al salir si ya hay dos ocupantes, aplicando entonces las variantes de última ficha de otro color o ambas, incluidas las aliadas según la revisión del 25/11/2026. No se modifica la protección de los seguros en movimientos normales.


## Composición ligera, móvil y estadísticas · 24/11/2026

- Se sustituyen los bitmaps por tamaño/sentido por cinco fondos originales y una capa SVG mapeada. Se conservan los temas e ilustraciones; el recorrido pasa de escala 0,86 a 0,94 y las casas mantienen su espacio.
- Las tarjetas de TV toman la altura de su contenido y selectores para no solaparse, tanto en equipos como sin ellos.
- En móvil vertical el tablero aprovecha prácticamente todo el ancho y las estadísticas ocupan el ancho completo debajo; instrucciones y último mensaje quedan junto a la caja. Se conservan regiones estables y desplazamiento interno de listas. A petición del usuario el 24/11/2026, la fila de fichas seleccionables se muestra también en vertical, debajo del registro, con botones de 44 píxeles y desplazamiento horizontal si es necesario. Su espacio permanece reservado entre turnos.
- Cinco dados propios creados con Blender y exportados a GLB, con estilos de los temas y Navidad sin personajes. La escena original del usuario se conserva. El modo 2D no carga Three.js ni los modelos.
- Se reimplementan los apartados y fórmulas estadísticas de la app: puntuación/progreso, equipos, dados por jugador, capturas por víctima, probabilidad prevista frente a capturas realizadas y evolución. La inspección del smali confirma que el cociente de probabilidad se condiciona a las situaciones con amenaza, no al resultado ya conocido.
- La puntuación estadística de partida se distingue del acumulado de sesión, cuyo reparto depende de la modalidad y se comparte por equipo. [Cálculos y evidencia](statistics.md) · [Puntos finales](results.md).
- Revisión del 24/11/2026: el aviso de turno se centra en el tablero únicamente en móvil vertical, con la misma referencia de altura que la zona de juego para evitar desplazamientos por el panel inferior. La TV y la vista horizontal conservan su posición. El apartado de capturas representa cantidades junto a fichas de los colores de las víctimas, tras comprobar la presentación de la app de referencia.
- Ajuste de estadísticas del 24/11/2026: las capturas usan bloques con salto de línea según el ancho disponible, tanto entre jugadores como entre fichas dentro de cada bloque. Las barras de progreso ocupan todo el ancho de su fila, con nombre y porcentaje encima y los detalles debajo.
- Revisión de TV del 24/11/2026: todos los jugadores deben ser visibles en cada apartado estadístico sin scroll. La TV usa distribución propia, más ancho en horizontal y ajuste al tamaño real del contenido; no oculta filas para evitar desbordamientos. El móvil mantiene sus listas desplazables.
- Revisión del 24/11/2026: mantener grandes los avatares también en partida y documentarlo para evitar regresiones; preparación y juego comparten un tamaño de 88–112 unidades SVG. Cada jugador puede ampliar y desplazar su tablero, con un botón «Centrar» para recuperar la vista completa. La cámara no altera ni la partida ni las otras pantallas. [Detalles](board-camera.md).
- Corrección del dado del 24/11/2026: mantenerlo anclado a (500, 500), el centro del tablero, al aplicar la cámara del jugador; no fijarlo al centro de la pantalla. Su capa se recorta al área visible del tablero para no cubrir las estadísticas al desplazar.
- Avatares del tablero, 24/11/2026: mostrar en círculo las imágenes tanto durante la partida como en la selección de casa, incluyendo las casas y el centro compartido. Preparación y juego usan el mismo efecto visual, conservando tamaño, posición y recursos originales, en TV y móvil.
- Movimiento del 25/11/2026: mantener permanentemente el movimiento casilla a casilla y retirar el modo antiguo por petición del usuario. Añadir como última opción de la modal «Seguir la ficha con zoom en la TV», activada por defecto; solo controla la cámara de TV. Cada paso eleva y posa la ficha; la TV se acerca, sigue cada ficha animada y regresa a la vista completa. El móvil conserva su cámara. El servidor sincroniza los tiempos y espera al final incluso para publicar una victoria. Se reimplementa el efecto tras inspeccionar el smali de la app local, sin copiar código ni recursos. [Diseño y evidencia](piece-movement.md).


