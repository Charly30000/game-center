# Arquitectura de Artistísimos

- domain/hub.mjs gestiona salas, nombres, permisos, identidades, sesiones y estadísticas. Cuando el dominio completa una partida, valida ganadores y actualiza las estadísticas acumuladas.
- domain/game.mjs gestiona el vocabulario, el mazo, el orden, los plazos, las pistas, el chat, la puntuación y la validación de trazos. start crea el estado de partida. tick avanza los plazos y action valida el turno y actúa sobre ese estado. privateData solo contiene opciones o palabra para el artista.
- transport/server.mjs ofrece salud HTTP, WebSocket, límites, latidos y deduplicación. Evalúa los plazos del dominio cada 200 ms. El servidor revisa también los plazos justo antes de aceptar una acción.
- public/session-shell.js controla la sesión. public/game-view.js muestra el estado, el chat y el cronómetro a partir del plazo y la hora del servidor. Entre mensajes, cada dispositivo emplea un reloj monotónico propio.
- public/drawing-board.js agrupa las muestras del puntero, aplica los trazos por revisión y restaura la instantánea al identificarse. drawing-toolbar.js controla la paleta. drawing-tools.js contiene los valores compartidos por dominio e interfaz.
- orientation.js, viewport.js, dialogs.js y auto-scroll.js son los componentes de la plantilla para orientación, avatares, modales y listas.
