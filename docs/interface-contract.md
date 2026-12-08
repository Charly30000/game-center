# Comportamientos comunes de los juegos

Bingo es la referencia funcional de entrada, preparación, sesiones, orientación y presentación 2D/3D. Las mecánicas y la identidad artística siguen siendo propias de cada juego. Estos criterios se aplican también a las nuevas altas de [la guía de creación](new-game.md); generar una plantilla no acredita que ya los cumpla.

El [flujo de la plantilla](template-flow.md) concreta las pantallas generadas y sus puntos de extensión. Se utiliza una única lógica; `rooms` solo añade la selección y creación de salas.

## Perfil y tamaño visible

Los avatares conservan relación 1:1 tanto en imágenes como en botones. La cuadrícula calcula un único lado a partir de su ancho y alto disponibles y sus separaciones, sin estirar filas para ocupar el sobrante. En las cuadrículas de veinte avatares de Bingo y Dominó son cinco columnas, cuatro filas y un máximo de 88 px por lado. Otra cantidad de avatares ajusta las filas necesarias; no se ocultan opciones para aparentar que caben.

La altura visible se obtiene de `visualViewport.height` cuando está disponible. Cambiar tamaño, girar o abrir/cerrar el teclado vuelve a ajustar la distribución. Los estados ajenos no reconstruyen el campo de nombre que se está editando, ni lo enfocan automáticamente. Elegir avatar retira el foco del campo y conserva el nombre. El estado de selección se actualiza en los mismos controles. Los nombres se normalizan y se validan también en el servidor, con la unicidad global exigida por [la guía](new-game.md).

## Orientación y navegación

Los jugadores solicitan vertical al preparar el perfil y la orientación de partida documentada por el juego al empezar o recuperar sesión. Las preferencias de orientación automáticas siguen la fase del jugador. La TV solicita el giro al pulsar su botón. Los juegos pueden solicitar pantalla completa al entrar como jugador. El control compartido de `public/shared/fullscreen-control.js` ofrece «Volver a pantalla completa» en sesión cuando el navegador admite la API y la página todavía está en una pestaña normal. Si la petición se rechaza, el botón sigue disponible y aparece un aviso. Salir voluntariamente no provoca una entrada forzada al tocar cualquier parte de la pantalla.

La cabecera de Jugador y Televisión ofrece **Girar pantalla** durante la sesión cuando se puede activar pantalla completa, cuando ya está activa o cuando se juega desde la aplicación instalada. En una pestaña normal, pulsar el botón solicita pantalla completa y después la orientación opuesta. En pantalla completa o en la aplicación instalada solicita directamente el giro. Si el navegador rechaza la petición, aparece un aviso para girar el dispositivo manualmente. El anfitrión conserva en el dispositivo la orientación que haya elegido al alternar entre Jugador y TV, incluido el inicio, los resultados y la revancha. Al salir de pantalla completa se libera el bloqueo del navegador, y la elección del anfitrión se recupera al volver a entrar mientras siga en la misma sesión de juego.

Safari en iPhone carece de pantalla completa para el documento de un juego. En ese caso el control se oculta y la interfaz utiliza la altura disponible de la pestaña. La instalación sigue en el catálogo, mediante «Instalar aplicación». [Seguimiento en WebKit](https://bugs.webkit.org/show_bug.cgi?id=206854).

La TV independiente vuelve al selector tras recargar. Una credencial válida recupera al jugador y, para el anfitrión, su [vista activa](template-flow.md#jugador-anfitrión). Una credencial caducada vuelve a la selección. Recuperar un jugador conectado pide confirmación y revoca su pantalla anterior. Atrás cierra primero una ventana integrada y respeta después el historial del juego. Los mandos siguen [el contrato de navegación](remote-controls.md).

Todos los perfiles confirmados cuentan para el reparto y la revancha, también si se desconectaron antes de empezar. Hace falta al menos una persona preparada y conectada para iniciar. Los perfiles pendientes quedan fuera del reparto. El jugador puede volver a su plaza sin límite de tiempo mientras se conserve la sesión, con su credencial o desde la selección de jugadores. Cada juego aplica sus propias reglas de turno durante la ausencia.

La marca GameCenter permanece visible arriba a la izquierda en TV y móvil y enlaza a `/`, también durante la partida y fuera de pantalla completa. Si se está jugando, abre una confirmación integrada para salir al centro; «Volver» conserva la pantalla y confirmar abandona solo ese dispositivo, sin cancelar la partida ni borrar su credencial. En espera y resultados el enlace es directo. La cabecera del catálogo permanece fija al desplazar la página. `public/shared/brand.css` y `center-navigation.js` aportan el aspecto y el enlace generales; cada juego aporta su propia ventana y reconoce sus fases activas.

El catálogo y los juegos reutilizan los SVG de `public/shared/icons/` para la marca, las flechas de entrada y regreso, la paginación, los controles de sonido y otros símbolos comunes. La clase `ui-icon` y el atributo `data-icon` de `public/shared/icons.css` aplican el color del control. La hoja se carga desde la cabecera compartida. En los botones de audio, `aria-pressed` selecciona la variante del icono. Cada botón tiene un nombre accesible y su icono se marca como decorativo.

## Confirmaciones y ciclo de sesión

Las confirmaciones son ventanas de la propia interfaz, con título, explicación, «Volver» y acción principal; no se usa `window.confirm`. Mantienen el foco dentro, se cierran con Atrás/Escape y recuperan el foco al terminar. La confirmación inicial resume los participantes conectados y preparados; el servidor vuelve a comprobar los requisitos al ejecutar. Una llegada, desconexión o cambio de fase actualiza o cierra la confirmación.

Cancelar borra la sesión y devuelve a las TV a espera y a los jugadores a selección. Volver a selección al finalizar (`reset`) devuelve también las TV al selector. Otra partida conserva las identidades confirmadas y sus estadísticas acumuladas, con un reparto y un identificador nuevos. Las salas, si existen, aíslan estas acciones. El contenido particular de una partida y sus resultados se documenta dentro de cada juego.

Al terminar, TV y móviles muestran a todos los participantes de esa partida, incluidos quienes no hayan ganado puntos o victorias, los bots y los desconectados. La lista se obtiene de los participantes del reparto, sin filtrarlos por puntuación ni conexión y sin incluir perfiles pendientes o espectadores de otras partidas. Solo los ganadores actuales se destacan; los empates conservan a todos sus ganadores. Las listas largas tienen desplazamiento interno para que todos sigan accesibles sin desplazar la página.

## Imágenes y modelos

Cada juego tiene portada, selector e ilustraciones tematizadas propias. No se copia el presentador, cartón, sonidos o fondos de Bingo para representar otros juegos. Las copias autorizadas de avatares y soluciones técnicas son locales e independientes.

La configuración de modelos/efectos de TV se valida en servidor y se sincroniza entre las TV de la sala. El interruptor aparece en espera y está activado por defecto; Dominó lo fija al comenzar y no ofrece un cambio de modo durante la partida. El modo estático muestra imágenes y conserva toda la información funcional. Si los efectos están desactivados, hay movimiento reducido o falla WebGL, la TV mantiene una imagen útil. No se importan Three.js ni GLB antes de necesitar el 3D. Las cargas tardías se invalidan al cambiar de vista, los recursos se liberan al salir y las animaciones se pausan con la página oculta.

Dominó mantiene una excepción solicitada expresamente: las fichas del móvil siempre son 3D, aunque la TV use imágenes estáticas. Su composición de partida es vertical, con tablero y mano simultáneos, según su [interfaz específica](../games/domino/docs/interface.md). La entrada, perfiles, recuperación y confirmaciones siguen el contrato común; la orientación de partida es la documentada por cada juego. Un móvil sin WebGL muestra un aviso; no se promete compatibilidad 3D en ese dispositivo.

## Verificación

La suite general cubre dominio, permisos y sesiones. `tests/browser/interface-parity.mjs` compara los perfiles, teclado, orientación, confirmación inicial, recuperación y cancelación de los dos juegos reales en procesos y puertos internos de un contenedor temporal. Las pruebas específicas de cada juego añaden su mecánica, tamaños y presentación. Consultar los resultados y límites en [Bingo](../games/bingo/docs/verification.md) y [Dominó](../games/domino/docs/verification.md); Chromium y un teclado simulado no sustituyen una prueba con móviles o mandos físicos.
