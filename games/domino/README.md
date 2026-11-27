# Dominó

Dominó individual con robo para 1–8 personas por sala. Una persona juega contra un rival automático; con 2–8 se compite entre personas. La TV muestra a los jugadores alrededor de una mesa e inicia las partidas. En espera permite elegir modelos 3D, activados por defecto, o imágenes estáticas 2D. Cada móvil conserva su mano privada en 3D.

## Decisiones iniciales

- Número del catálogo: 2. Identificador: `domino`; puerto interno: 3002. Solo el centro publica puerto.
- Salas: numeradas automáticamente desde Sala 1, con una creada por defecto y botón Crear sala sin formulario de nombre. Siempre se repone la última si se cierra o caduca. Públicas en LAN; máximo 24, código de seis caracteres, cierre desde TV en lobby y retirada tras 24 horas vacías.
- Nombres únicos: en todo el juego, también entre salas, de 3 a 40 caracteres después de normalizar y aplicar `.trim()`; se reservan hasta borrar su identidad. No se garantiza reserva histórica tras reinicios.
- Participantes: 1–8. Varias TV pueden configurar e iniciar. Llegadas tardías: recuperación de jugador existente; no se crean participantes nuevos durante la partida.
- Modalidad solicitada: siete fichas por participante; un doble seis de 28 fichas para 1–4 personas y dos juegos independientes de 28 para 5–8. Las copias tienen identificadores diferentes. Ocho personas pueden participar en la misma partida.
- Rival automático solicitado expresamente para una persona. No ocupa una plaza de persona ni una identidad recuperable. Juega desde el servidor, con pausas de 1,4 segundos entre acciones.
- Reglas de la casa: individual, sentido horario, salida obligatoria del doble más alto en cada partida, robo hasta poder jugar o agotar el pozo. Cada reparto es una partida completa, sin número de rondas. Al terminar, la TV ofrece «Otra partida» (conserva participantes y puntos acumulados) o «Cancelar» (vacía los jugadores, deja las TV en espera y devuelve los móviles a selección, como Bingo). [Reglas completas y fuentes](docs/rules.md). En el cierre gana la menor suma en mano; si varios empatan en esa suma, cada uno recibe un punto acumulado. [Puntuación y empates](docs/scoring.md).
- Modelos originales de mesa, tapete y 28 fichas creados en Blender mediante MCP. El modo 2D utiliza renders estáticos de esos modelos, por petición expresa; el móvil utiliza modelos GLB en todo momento.
- Tablero: encuadre automático en TV y móvil; empieza con fichas grandes y se aleja conforme crece la cadena para mostrarla completa. La geometría de colocación sigue fija en el servidor; lo que cambia es la cámara. La vista móvil vertical muestra tablero y mano a la vez, con destinos amarillos para arrastrar o tocar.
- Turnos: flecha circular grande alrededor de la mesa y borde dorado en quien juega. El móvil muestra «Espera tu turno» o «¡Es tu turno!» en una franja grande; al recibirlo aparece además un aviso central de 1,8 segundos, sin confirmación.
- Avatares: copia autorizada de bingo, alojada localmente y sin dependencia de ese juego.
- Móvil: orientación vertical durante preparación, partida y recuperación; pantalla completa opcional. Pozo verde con todas las fichas boca abajo, seleccionables por pulsación.
- Experiencia común: avatares cuadrados ajustados al teclado, confirmaciones integradas, orientación y sesiones según el [contrato de interfaz](../../docs/interface-contract.md). Los efectos de TV se sincronizan entre televisiones; la TV estática y con movimiento reducido no carga el 3D. El móvil conserva las fichas 3D solicitadas.
- Audio: efectos CC0 locales con respuestas distintas en TV y móvil, aviso de turno y victoria/derrota personal. Altavoz para silenciar cada dispositivo. [Sonidos y licencias](docs/audio.md).
- Estado en memoria: se pierde al reiniciar el contenedor. Sin SQLite ni volumen de persistencia.

## Probar

Entrar en el catálogo, abrir Dominó, crear/elegir una sala, elegir Televisión y conectar los móviles como Jugador. La TV inicia tras confirmación. El móvil solicita vertical y muestra la mano bajo el tablero; si la superficie real es horizontal, ambos aparecen lado a lado y el arrastre se dirige hacia el tablero. Seleccionar una ficha compatible muestra círculos amarillos: arrastrarla cerca del destino elegido o tocar ese círculo. «Colocar» sigue disponible como alternativa; si encaja en ambos extremos permite elegir lado. Toda la mano permanece visible en filas, con dos filas para las siete fichas iniciales. Para ordenar, mantener pulsada una ficha y arrastrarla dentro de la mano, incluso mientras se espera. Si no hay jugada, el pozo verde muestra todas sus fichas boca abajo: tocar una para robarla; si el pozo está vacío, una ventana explica que debes pasar y permite confirmar el pase.

El encuadre empieza cercano y se aleja automáticamente al crecer la cadena. Arrastre, pellizco y giro con dos dedos permiten explorar el tablero móvil; «Centrar» restaura su vista automática. La TV mantiene toda la cadena encuadrada. Cada colocación confirmada se anima desde el asiento del jugador hasta su posición final en las demás pantallas, incluidas las TV 2D. La mano y el contenido del pozo siguen siendo privados hasta jugar o robar. Los modelos GLB y los PNG originales no se han modificado. En resultados aparecen todos los participantes del reparto, también con cero puntos, bots o desconectados; solo se destacan los ganadores actuales, según la [interfaz](docs/interface.md#espera-y-resultados). «Otra partida» conserva puntos y victorias.

Para incorporar los cambios al servicio, reconstruir la imagen y recrear los contenedores conforme a [operación](docs/operations.md). No se han detenido ni reiniciado servicios existentes. [Pruebas ejecutadas y límites](docs/verification.md).

[Arquitectura y ampliación](docs/architecture.md) · [Interfaz](docs/interface.md) · [Protocolo](docs/protocol.md) · [Operación](docs/operations.md) · [Verificación](docs/verification.md) · [Recursos](art/README.md).
