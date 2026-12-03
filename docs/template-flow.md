# Flujo común de la plantilla de videojuegos

`npm run game:create` copia una única plantilla de `templates/game/`. `rooms` habilita o deshabilita la entrada por salas; no elige entre dos implementaciones de perfiles, sesiones, juego o resultados. La referencia funcional son Bingo y Dominó. Las ilustraciones, colores y mecánicas particulares de esos juegos no forman parte de esta base.

## Pantallas generadas

| Pantalla | Comportamiento común |
| --- | --- |
| Salas, solo con `rooms: true` | Una sala creada por defecto; Crear sala asigna Sala 1, Sala 2… automáticamente. Selección mediante enlace con `?room=`, cuatro salas por página. La sala actual se muestra en la cabecera del contenido. |
| Televisión/Jugador | Dos tarjetas con imágenes propias provisionales. TV prepara la partida; Jugador entra en su identidad o recupera una existente. Sin salas, esta es la primera pantalla. |
| Perfil del jugador | Nombre único de 3–40 caracteres y personaje aleatorio editable. Campo estable ante actualizaciones ajenas, selección sin perder el nombre y avatares cuadrados ajustados al tamaño visible. Confirmar registra al jugador como preparado. |
| Espera del jugador | Tarjeta personal, estado de conexión, explicación de que la TV inicia y botón para cambiar nombre/personaje. |
| Espera de TV | Tarjetas de todos los perfiles, incluidos pendientes y desconectados; contador de jugadores y preparados. Sin jugadores, explicación de cómo incorporarlos. Interruptor Modelos 3D y animaciones activado por defecto. Empezar exige el mínimo de perfiles confirmados y al menos uno conectado. Cerrar sala solo aparece con salas. |
| Confirmación de inicio | Modal integrada con resumen actualizado de preparados, Volver y Empezar partida. El servidor vuelve a validar el mínimo y la fase. |
| Partida de TV | Espacio de juego, Cancelar partida y Reconectar jugador. La cancelación pide confirmación. Reconectar explica cómo recuperar el jugador desde su propio dispositivo y ofrece la URL compartible del centro con su sala; la identidad de TV se conserva. Si no hay dirección compartible, remite al QR del catálogo. |
| Partida de jugador | Espacio de juego personalizado por la mecánica, manteniendo cabecera, conexión y navegación. Un participante desconectado recupera su misma partida; un espectador no se convierte en participante hasta otro reparto. |
| Recuperación | Durante la partida, elegir Jugador abre los nombres recuperables. Una credencial válida puede entrar directamente. La plaza de un perfil confirmado se conserva mientras exista la sesión, incluso si se desconectó antes del reparto. Recuperar una identidad conectada pide confirmación, rota el token y revoca la pantalla anterior. |
| Resultados | Ganador, derrota, empate o final sin ganador, según el resultado del servidor. Tarjetas de todos los participantes, incluidos los desconectados y quienes tengan cero puntos, estadísticas y solo los ganadores actuales destacados. TV ofrece Otra partida y Cancelar; los jugadores esperan la decisión de TV. |

En todos los juegos se usa el mismo orden posterior al selector de salas. La única sesión de `rooms: false` se gestiona internamente como `main`; no se muestra como una sala elegible ni tiene un botón para cerrarla.

## Ciclo de partida y permisos

`lobby → playing → results`. La TV pide el inicio, el servidor lo decide y la mecánica determina cuándo se llega a resultados. La base no contiene rondas, cartones, fichas, azar, puntos de ejemplo ni un botón Finalizar partida. Tampoco acepta ganadores enviados arbitrariamente por el cliente.

- **Otra partida:** conserva los perfiles confirmados y sus estadísticas, incluidos los desconectados. Crea otro `roundId` y otro estado de mecánica, vuelve a solicitar la orientación correspondiente y monta de nuevo el espacio del juego.
- **Cancelar:** borra jugadores, credenciales, estadísticas y partida de esa sesión. Las TV quedan en espera y los móviles regresan al selector TV/Jugador de esa sala.
- **Volver a selección/reset:** cuando el juego lo utilice al terminar, limpia la sesión y devuelve también las TV al selector.
- **Cerrar sala** comparte fila con «Elige tu pantalla» y el cupo en el selector Televisión/Jugador. En ventanas estrechas, el nombre de la sala pasa debajo. El botón pide confirmación, borra la partida y las sesiones y desvincula todas las pantallas de la sala. Si se cierra la última, se crea una nueva. En los juegos con selector de salas la TV también conserva el cierre desde la preparación. Las bases con sala única la reinician vacía. [Caducidad de salas](operations.md#configuración).

Los nombres son únicos en todo el juego, también entre salas, después de normalizar y aplicar `.trim()`. Las acciones comunes de TV comprueban rol, fase y `roundId`. Una cancelación o un resultado en una sala no altera las otras. La capa WebSocket conserva latidos, límites y deduplicación por ID de solicitud.

## Pantalla completa, orientación y navegación

El botón **Volver a pantalla completa** usa el [control compartido del centro](interface-contract.md#orientación-y-navegación). Se muestra cuando la API está disponible para un jugador dentro de su sesión, tanto en perfil como en espera, partida y resultados. Al entrar como jugador se intenta activar la pantalla completa si el navegador la admite.

La preparación solicita vertical. La partida y su recuperación solicitan la orientación configurada al generar el juego. Cambiar de fase invalida las peticiones anteriores. Salir voluntariamente de pantalla completa no provoca un reintento en cada toque; el botón permite volver mediante una pulsación explícita. Se libera la orientación al abandonar la sesión. No se rota el documento con CSS.

El logo GameCenter permanece visible arriba a la izquierda y lleva al centro. Durante la partida se confirma esa salida sin cancelar a los demás ni borrar la credencial válida. Atrás cierra primero la modal, y después vuelve al selector correspondiente. Las ventanas son de la interfaz, contienen el foco y lo restituyen; no se utiliza `window.confirm`.

Una pérdida de red muestra Reconectando y bloquea las acciones hasta recuperar la sesión. No se reenvían acciones anteriores. TV no se persiste entre recargas; la credencial del jugador sí, separada por juego y sala. Una toma de sesión impide que la pantalla revocada vuelva a reconectar automáticamente.

## Extensiones para implementar y tematizar el juego

| Archivo de la copia generada | Responsabilidad |
| --- | --- |
| `domain/game.mjs` | Reglas, configuración específica, estado público/privado y acciones autoritativas. Devuelve un resultado al terminar. |
| `domain/hub.mjs` | Ciclo común. `complete(roomId, result, roundId)` es una operación interna del servidor, no un mensaje de cliente. Por defecto aumenta las victorias de los IDs indicados y aplica los incrementos de puntuación que decida la mecánica. |
| `public/game-view.js` | Montar, actualizar y liberar el tablero, sus controles, 2D/3D o animaciones. Se conserva el mismo nodo entre estados de una partida. |
| `public/game-settings.js` | Configuración inicial particular, situada en el espacio reservado del panel de TV. La base lo deja vacío. |
| `public/shell.css` y `public/assets/` | Tematización mediante variables `--game-*`, ilustraciones e iconos propios. La marca del centro se conserva. |

El interruptor de efectos aporta un estado común sincronizado; los modelos y su alternativa estática pertenecen al juego que se incorpore. Los controles adicionales de audio o música se añaden con su implementación propia y recursos locales; la base no copia sonidos ni presentadores. No se importan sistemas específicos de Bingo ni Dominó en tiempo de ejecución.

La plantilla se copia, no se comparte como dependencia viva de los juegos ya existentes. Actualizarla afecta a nuevas generaciones; no migra ni cambia automáticamente Bingo o Dominó.

## Validación

`tests/game-scaffold.test.mjs` genera ambos modos en carpetas temporales y comprueba que el controlador y el dominio común son idénticos, además de permisos, nombres, privacidad, resultados y cancelación. `tests/browser/template-flow.mjs` genera juegos en `/tmp` dentro de Docker y recorre el mismo escenario con y sin salas: perfiles, teclado, pantalla completa, dos TV, recuperación, desconexión, finalización interna, resultados, empate y revancha. No registra juegos en el catálogo real ni se conecta a servicios existentes.

Los resultados ejecutados se registran en [verificación general](verification.md). La generación no certifica la mecánica que se añada después; cada juego conserva sus pruebas y documentación propias.
