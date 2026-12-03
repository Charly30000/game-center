# Dominó

Dominó individual con robo para hasta ocho participantes por sala, contando personas y bots, con al menos una persona preparada y conectada. La TV permite añadir o quitar bots con flechas antes de empezar. Si una persona empieza sola sin añadirlos, se incorpora un rival automático. La TV muestra a los jugadores alrededor de una mesa e inicia las partidas. En espera permite elegir modelos 3D, activados por defecto, o imágenes estáticas 2D. Cada móvil conserva su mano privada en 3D.

## Decisiones iniciales

- Número del catálogo: 2. Identificador: `domino`. Su proceso recibe un puerto local dinámico.
- Salas: numeradas automáticamente desde Sala 1, con una creada por defecto y botón Crear sala sin formulario de nombre. Siempre se repone la última si se cierra o caduca. Públicas en LAN; máximo 24, código de seis caracteres, cierre desde el selector y caducidad tras una hora sin jugadores conectados.
- Nombres únicos: en todo el juego, también entre salas, de 3 a 40 caracteres después de normalizar y aplicar `.trim()`; se reservan hasta borrar su identidad. No se garantiza reserva histórica tras reinicios.
- Participantes: 2–8 contando bots, al menos una persona. Varias TV pueden configurar e iniciar. Los perfiles humanos pendientes o desconectados reservan plaza; añadir bots no los elimina. Llegadas tardías: recuperación de jugador existente; no se crean participantes nuevos durante la partida.
- Modalidad solicitada: siete fichas por participante; un doble seis de 28 fichas para 2–4 participantes y dos juegos independientes de 28 para 5–8. Las copias tienen identificadores diferentes.
- Bots configurables antes de empezar: 0–7, limitados por las plazas humanas reservadas, con nombres únicos globales y avatares locales. Se ven en preparación, no se pueden recuperar como personas y conservan su identidad, puntos y victorias en revancha. Juegan desde el servidor con pausas de 1,4 segundos. El rival automático al jugar solo utiliza la misma identidad de bot y necesita una plaza libre. Ver [preparación y resultados](docs/interface.md#espera-y-resultados).
- Reglas de la casa: individual, sentido horario, salida obligatoria del doble más alto en cada partida, robo hasta poder jugar o agotar el pozo. Cada reparto es una partida completa, sin número de rondas. Al terminar, la TV ofrece «Otra partida» (conserva participantes y puntos acumulados) o «Cancelar» (vacía los jugadores, deja las TV en espera y devuelve los móviles a selección, como Bingo). [Reglas completas y fuentes](docs/rules.md). En el cierre gana la menor suma en mano; si varios empatan en esa suma, cada uno recibe un punto acumulado. [Puntuación y empates](docs/scoring.md).
- Modelos originales de mesa, tapete y 28 fichas creados en Blender mediante MCP. El modo 2D utiliza renders estáticos de esos modelos, por petición expresa; el móvil utiliza modelos GLB en todo momento.
- Tablero: encuadre automático en TV y móvil; empieza con fichas grandes y se aleja conforme crece la cadena para mostrarla completa. La geometría de colocación sigue fija en el servidor; lo que cambia es la cámara. La vista móvil vertical muestra tablero y mano a la vez, con destinos amarillos para arrastrar o tocar.
- Turnos: flecha circular grande alrededor de la mesa y borde dorado en quien juega. El móvil muestra «Espera tu turno» o «¡Es tu turno!» en una franja grande; al recibirlo aparece además un aviso central de 1,8 segundos, sin confirmación.
- Avatares: copia autorizada de bingo, alojada localmente y sin dependencia de ese juego.
- Móvil: orientación vertical durante preparación, partida y recuperación; pantalla completa opcional. Pozo verde con todas las fichas boca abajo, seleccionables por pulsación.
- Experiencia común: avatares cuadrados ajustados al teclado, confirmaciones integradas, orientación y sesiones según el [contrato de interfaz](../../docs/interface-contract.md). Los efectos de TV se sincronizan entre televisiones; la TV estática y con movimiento reducido no carga el 3D. El móvil conserva las fichas 3D solicitadas.
- Audio: efectos CC0 locales con respuestas distintas en TV y móvil, aviso de turno y victoria/derrota personal. Altavoz para silenciar cada dispositivo. [Sonidos y licencias](docs/audio.md).
- Estado en memoria: se pierde al reiniciar el servidor. Sin SQLite ni volumen de persistencia.

## Probar

Entrar en el catálogo, abrir Dominó, crear/elegir una sala, elegir Televisión y conectar los móviles como Jugador. La TV inicia tras confirmación. El móvil solicita vertical y muestra la mano bajo el tablero; si la superficie real es horizontal, ambos aparecen lado a lado y el arrastre se dirige hacia el tablero. Seleccionar una ficha compatible muestra círculos amarillos: arrastrarla cerca del destino elegido o tocar ese círculo. «Colocar» sigue disponible como alternativa; si encaja en ambos extremos permite elegir lado. Toda la mano permanece visible en filas, con dos filas para las siete fichas iniciales. Para ordenar, mantener pulsada una ficha y arrastrarla dentro de la mano, incluso mientras se espera. Si no hay jugada, el pozo verde muestra todas sus fichas boca abajo: tocar una para robarla; si el pozo está vacío, una ventana explica que debes pasar y permite confirmar el pase.

El encuadre empieza cercano y se aleja automáticamente al crecer la cadena. Arrastre, pellizco y giro con dos dedos permiten explorar el tablero móvil; «Centrar» restaura su vista automática. La TV mantiene toda la cadena encuadrada. Cada colocación confirmada se anima desde el asiento del jugador hasta su posición final en las demás pantallas, incluidas las TV 2D. La mano y el contenido del pozo siguen siendo privados hasta jugar o robar. Los modelos GLB y los PNG originales no se han modificado. En resultados aparecen todos los participantes del reparto, también con cero puntos, bots o desconectados; solo se destacan los ganadores actuales, según la [interfaz](docs/interface.md#espera-y-resultados). «Otra partida» conserva puntos y victorias.

Para incorporar los cambios al servicio, vuelve a iniciar el centro según [operación](docs/operations.md). [Pruebas ejecutadas y límites](docs/verification.md).

[Arquitectura y ampliación](docs/architecture.md) · [Interfaz](docs/interface.md) · [Protocolo](docs/protocol.md) · [Operación](docs/operations.md) · [Verificación](docs/verification.md) · [Recursos](art/README.md).

El selector Televisión/Jugador muestra las plazas ocupadas y el máximo, y permite cerrar la sala con confirmación. Una hora sin jugadores humanos conectados cierra la sala, aunque quede abierta una TV.
