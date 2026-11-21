# Arquitectura de 4 Colors

- `domain/cards.mjs`: composición de 108 cartas, puntuación y barajado Fisher–Yates con azar criptográfico.
- `domain/game.mjs`: validación de opciones, reparto, turnos, deuda, comodines, robo, reciclado, avisos, resultados y decisiones automáticas. Azar inyectable para pruebas; el reloj de automatismos pertenece al Hub.
- `domain/hub.mjs`: salas, nombres únicos globales, perfiles, sesiones, permisos, bots y estadísticas. Contabiliza perfiles humanos pendientes al reservar plazas. Sincroniza los datos privados después de cada acción.
- `transport/server.mjs`: salud HTTP y WebSocket con límites, latidos y deduplicación; ejecuta el reloj de turnos del Hub cada 250 ms. El dominio decide las jugadas.
- `transport/client-build.mjs`: huella de los archivos de código del juego, sin cartas, avatares, datos ni documentación. El transporte la añade al estado para detectar pantallas conectadas a otra compilación.
- `public/session-shell.js` y `views.js`: navegación, perfiles, espera, recuperación, confirmaciones y resultados del flujo común.
- `public/game-settings.js`: configuración específica, sin reconstruir controles ante estados ajenos.
- `public/game-view.js`: mesa, participantes, mano privada, selección de color y acciones; nunca calcula ganadores.
- `public/scene.js`: importación diferida de Three y GLB para las ocho cartas visibles del descarte. Invalida cargas atrasadas, libera recursos al salir y anima solo al cambiar el descarte; se pausa con documento oculto.
- `public/scene-framing.js`: encuadre ortográfico del volumen proyectado para móviles; la cámara de TV conserva su encuadre anterior. Las consultas de contenedor en mobile-table.css ocultan contadores cuando la mesa necesita ese espacio para cartas y participantes.
- `public/discard-size.js`: ampliación visible del descarte del jugador y desplazamiento local si necesita aprovechar espacio libre. Usa la huella de las imágenes 2D o la proyección de las cartas facilitada por scene.js, excluye espacio transparente y protege asientos/contadores. Observa cambios de tamaño y carga del modelo y libera sus observadores al salir.

El estado interno contiene mazo, descarte completo y manos. `publicData` expone turno, revisión, deuda, color, cantidades, evento reciente y las últimas ocho cartas del descarte. Cada persona recibe únicamente su propia mano y sus identificadores jugables en `me.privateData`. No se publican el orden del mazo, manos de bots ni credenciales ajenas.

Todas las acciones exigen partida vigente; las de mecánica exigen revisión vigente y permisos. Jugar, robar y pasar exigen turno. El pase se rechaza si quedan cartas jugables, incluso después de robar. El dominio conserva el turno con awaitingPass tras agotar un robo ordinario sin jugada o pagar una deuda sin salto ni jugada disponible, y exige pass antes de avanzar; la modal solo solicita esa acción validada. Los avisos y pilladas pueden suceder fuera del propio turno, pero siempre con revisión actual. El transporte deduplica solicitudes por conexión. Los resultados se calculan internamente y no son una acción pública.

Las estadísticas de mano se guardan solo en el estado de partida: take contabiliza cada carta realmente robada y actualiza el máximo simultáneo. finish genera una copia, incluidos los robos finales; el Hub valida que haya estadísticas para cada participante y solo publica los contadores. totalDiscarded cuenta la inicial y las jugadas, mientras recycleCount cuenta los agotamientos reciclables. Ambos valores se publican desde el dominio.

No hay importaciones ni recursos servidos desde otro juego. Los avatares autorizados son copias locales; solo se comparte infraestructura general del centro. Estado volátil, sin SQLite ni promesa de recuperación tras reiniciar. [Reglas](rules.md) · [Protocolo](protocol.md).


## Presentación de mesa

`table-layout.js` calcula posiciones visuales, sin decidir el orden ni el turno. En móvil acepta el índice del jugador para anclarlo abajo y conservar el orden cíclico de sus rivales. `card-drag.js` gestiona punteros, desplazamiento de la mano, destino y cancelación. `table-effects.js` anima vuelos de PNG ya aceptados y avisos transitorios; funciona sin Three y no publica cartas privadas. `table-play.css` añade la mesa, anillo, asientos, mazo interactivo y señales sobre la identidad visual existente.

Los vuelos se deduplican por revisión; un arrastre se invalida al cambiar la revisión o perder conexión. Las cartas de robo vuelan boca abajo incluso entre dispositivos. El evento público de la última jugada contiene el total pendiente y, al ganar con penalización, cantidades de robo finales para completar esa animación. Los recursos, manos y reglas siguen en el propio juego. `discard-stack.js` calcula las alturas con Box3 sobre los GLB reales, incluyendo sus relieves y un margen de 0,012 unidades; evita la interpenetración que producía la separación fija de 0,04. La cámara centra la altura de la pila y un render atrasado no se superpone a la alternativa 2D. Los modelos originales no se modifican.

El servidor no espera animaciones: la carcasa conserva la última mesa durante 900 ms antes de representar resultados (sin espera con movimiento reducido). La confirmación de pase se sincroniza desde awaitingPass al representar los controles, antes de los efectos decorativos, al resolver solicitudes y al recuperar conexión o visibilidad. El botón inferior envía la misma acción pass directamente, sin depender del contenedor de la modal.
