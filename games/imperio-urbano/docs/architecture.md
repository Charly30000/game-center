# Arquitectura

El centro sirve los archivos y reenvía WebSocket al proceso del juego, que escucha en un puerto local dinámico. Cada sala dispone de identidades, ajustes, partida y estadísticas independientes.

- `domain/hub.mjs` valida sesiones, recuperaciones y permisos. Mantiene las reservas globales de nombres y los resultados de personas y bots.
- `domain/engine.mjs` mueve la partida entre tirada, compra, subasta, deuda, cierre y final. Los módulos de economía, cartas y tratos resuelven las operaciones. El servidor calcula los resultados antes de cualquier animación.
- `domain/game.mjs` conecta motor y sala. `domain/presentation.mjs` genera la vista pública y las vistas individuales. El bot lee la misma información que el participante al que representa y solicita acciones del mismo motor.
- `transport/server.mjs` mantiene el WebSocket, los latidos y la deduplicación. Un pulso del servidor da tiempo de reacción a los jugadores entre decisiones automáticas.
- `public/board-data.js` contiene las casillas, economía, colores y posiciones. Blender, el tablero móvil y la presentación de la TV comparten esa definición.
- `public/tokens.js` reúne los nombres y colores de las fichas por índice. El servidor usa el catálogo para validar reservas y repartir fichas. Blender y la TV comparten el nombre de cada modelo 3D. La TV 3D descarga el dado y los modelos de las fichas asignadas al entrar en la maqueta. La TV coloca a los participantes de la Casa de Guardia en ocho posiciones según el orden de sus fichas en la partida.
- `public/game-view.js` carga la experiencia correspondiente al rol. Three.js y la maqueta se cargan en la TV con efectos activos. El móvil usa imágenes y geometría 2D. El diario público y el aviso de turno se alimentan de la revisión recibida.

[Reglas](rules.md) · [Mensajes y recuperación](protocol.md) · [Pipeline artístico](../art/README.md).
