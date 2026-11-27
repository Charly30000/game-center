# Sonidos de Parchís

Se reproducen diez **archivos WAV reales**, propios de la carpeta del juego, en `public/assets/audio/`. Los movimientos usan grabaciones de fichas y dados sobre madera; victoria y derrota utilizan fanfarrias musicales. El navegador decodifica los archivos y los reproduce: no genera sonidos con osciladores. No hay música continua.

## Procedencia y licencia

Todas las fuentes son **CC0** y ajenas a Kenney:

- [Boardgame piece wobbles](https://opengameart.org/content/boardgame-piece-wobbles), **Aidan_Walker**: cinco grabaciones OGG de fichas sobre madera.
- [Wooden dice on wodden table roll](https://opengameart.org/content/wooden-dice-on-wodden-table-roll), **Wuzzy**: tres grabaciones FLAC de dados de madera.
- [Victory Fanfare Short](https://opengameart.org/content/victory-fanfare-short), **cynicmusic**, créditos cynicmusic.com / Pixelsphere: copia independiente del WAV preparado de victoria de 4 Colors, autorizado por el usuario.
- [Happy and Sad Tuba Fanfare](https://opengameart.org/content/happy-and-sad-tuba-fanfare), **Cal McEachern (Trex0n)**: copia independiente del WAV preparado de derrota de 4 Colors, autorizado por el usuario.

Las publicaciones originales identifican CC0. Se conservan diez fuentes en `art/audio/source/`, avisos de procedencia/licencia en `public/assets/audio/licenses/`, y hashes, autores, enlaces y medidas en `public/assets/audio/manifest.json`. Las dos fuentes copiadas de 4 Colors se verificaron contra su manifest CC0; no se importan sus sistemas ni rutas en ejecución. Los WAV y sus adaptaciones se distribuyen como CC0-1.0; el código conserva Apache-2.0.

No se incorporan archivos del APK. El usuario autorizó el 26/11 reutilizar grabaciones de otros juegos y posteriormente pidió descartar Kenney. La selección y todos sus recortes están en `art/audio/selection.json`. Se retiran las fuentes y licencias de los bancos descartados. Las fanfarrias sustituyen los montajes de fichas/dados que resultaban vacíos.

La referencia local se ha inspeccionado mediante decodificación y análisis de duración/envolvente, sin copiar sus audios a los recursos del juego: dado 0,692 s, movimiento 0,228 s, turno 0,149 s, meta 0,742 s y captura 0,771 s. La selección busca golpes de dado/ficha y avisos breves con un carácter parecido; no reproduce la melodía de la app. El análisis queda en `artifacts/parchis/audio-reference-analysis.json`. El [informe histórico](audio-rights.md) documenta la investigación anterior a esta incorporación.

| Archivo | Uso | Duración aproximada |
| --- | --- | --- |
| error.wav | Golpe doble de ficha para errores de juego | 0,300 s |
| dice.wav | Dados de madera rodando; también sorteo | 1,050 s |
| step.wav | Ficha que se posa en cada casilla | 0,230 s |
| turn.wav | Aviso de turno con contacto de ficha | 0,150 s |
| goal.wav | Ficha al llegar a meta | 0,650 s |
| capture.wav | Choque de ficha al capturar | 0,600 s |
| captured.wav | Caída de fichas al sufrir una captura | 1,000 s |
| home.wav | Regreso penalizado por tres seises | 0,550 s |
| victory.wav | Fanfarria de victoria individual o de equipo | **4,770 s** |
| defeat.wav | Frase musical de derrota | **3,667 s** |

El usuario aclaró que victoria y derrota debían durar aproximadamente lo mismo que en los otros juegos. Se conservan ambas frases de 4 Colors completas, con su cierre y velocidad originales: no se igualan entre sí ni se alargan mediante silencio. Los WAV son PCM mono a 22050 Hz y 16 bits. No dependen de descargas externas durante la partida.

`mastering.mjs` procesa las grabaciones fuera de producción: recorte alrededor de los contactos reales, filtrado moderado, control suave de transitorios y normalización RMS que también eleva grabaciones débiles, limitada por pico y ganancia máxima. El manifest registra niveles anteriores/posteriores y cada parámetro. Los archivos tienen RMS entre 0,054 y 0,160, frente a aproximadamente 0,002–0,009 de la revisión anterior; no solo se ha subido el reproductor. En ejecución el nivel general es 0,75, los pasos usan 0,65 y un compresor de salida evita saturar al solaparse efectos. Los límites no cambian el silencio local.

## Reproducción y control

El botón del altavoz de la cabecera activa o silencia los sonidos en ese dispositivo. Empiezan activados y la elección se recuerda en `parchis.soundEnabled`. Silenciar detiene también los efectos en curso. Cada navegador habilita el audio a partir de su primera interacción, respetando las restricciones de reproducción automática. Ese desbloqueo es silencioso: **salas, selección de rol, perfiles, recuperación y preparación nunca emiten sonidos**, tampoco al pulsar controles, cambiar ajustes o producirse errores. Solo la partida y sus resultados pueden reproducirlos; volver a la interfaz inicial detiene lo que estuviera sonando. Si no soporta audio o falla un archivo, la partida sigue funcionando.

La TV y todos los móviles que estén en partida reproducen dados y movimientos de cualquier jugador: pasos, regreso a casa, capturas y metas. Solo el aviso de turno y el resultado personal dependen del jugador del dispositivo; la víctima tiene un efecto de captura sufrida distinto al de captura realizada. Al terminar suena victoria o derrota según los ganadores publicados, incluidos compañeros de equipo. Un espectador no recibe una derrota personal. La selección, cambio y previsualización de fichas nunca producen sonidos, tampoco el toque que confirma: solo su movimiento real tras la confirmación del servidor. Los pasos usan un volumen inferior al resto. Cada dispositivo conserva su propio silencio.

`audio-events.js` toma exclusivamente eventos públicos del servidor: dado al comenzar el giro, golpe de ficha al posarse (76 % de cada paso), meta al aterrizar, captura al comenzar el regreso de la víctima y penalización al iniciar el regreso directo. No anticipa el resultado del dado. Deduplica por sala/ronda y evento; no repite efectos por actualizaciones de estado. Descarta eventos con más de 500 ms de retraso, salvo el dado: admite recibirlo mientras siga girando y reproduce únicamente el tramo que cabe antes de terminar el giro. Se prueba con 750 ms de retraso solo en TV. No reproduce tiradas terminadas ni un resultado antiguo al entrar o recargar.

`audio-player.js` carga y almacena los archivos una sola vez tras desbloquear el audio, limita a seis voces y da prioridad al efecto final. Detiene sonidos al ocultar la pestaña, perder conexión, cambiar de sala/ronda/identidad o abandonar la página. Al volver no reproduce una cola atrasada. `audio.js` coordina preferencia local, interacción y reloj; ninguna decisión de partida depende del audio.

## Preparación y verificación

Los WAV preparados están incluidos en el proyecto; construir Docker no necesita descargar bancos ni convertirlos. Para reproducir la conversión con las fuentes CC0 guardadas, desde la raíz:

```powershell
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path)/games/parchis,target=/workspace/games/parchis" gamecenter-browser-tests:local node /workspace/games/parchis/art/audio/prepare.mjs
```

La conversión solo requiere el Chromium de la imagen de pruebas para decodificar OGG; mezcla las grabaciones y escribe WAV/manifest, sin generar osciladores. `inspect-reference.mjs` es una herramienta de análisis separada que requiere montar la referencia como `/reference`, solo en lectura. No se ejecuta en producción.

`tests/audio.test.mjs` comprueba WAV, señal audible, picos, licencias/hashes, independencia de otros juegos, duraciones de resultados, roles, deduplicación y reproductor. `tests/browser-audio.mjs` arranca un servidor temporal con WebSocket y verifica nodos de reproducción reales en TV y dos móviles, archivos decodificados, captura realizada/sufrida, meta, penalización, resultados, silencio y recarga. No se ha certificado la escucha ni el volumen en altavoces físicos. [Resultados ejecutados](verification.md).
