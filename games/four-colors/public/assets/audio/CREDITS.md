# Audio de 4 Colors

Los 17 efectos se distribuyen como archivos WAV PCM de 16 bits, mono y 24 kHz. El juego reproduce estos ficheros; no sintetiza efectos durante la partida.

## Muestras de cartas con licencia abierta

Autor: **HaelDB**. Paquete: [Card Game sounds](https://opengameart.org/content/card-game-sounds), publicado el 2 de julio de 2012. La página original declara **CC0**: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

Descarga original: [Cardsounds.zip](https://opengameart.org/sites/default/files/Cardsounds.zip). Consultado y descargado el 22/11/2026. SHA-256 del ZIP: `0c01b7807909119a4d93364fa3661f7c4be1421721e65da8a816edd71cf3f899`.

| Archivo del juego | Original dentro de `cockatrice/` |
| --- | --- |
| play.wav | playcard.wav |
| draw.wav | draw.wav |
| reverse.wav | untap.wav |
| skip.wav | tap.wav |
| color.wav | stagechangeoldnotification.wav |
| shuffle.wav | shuffle.wav |
| pass.wav | Passturn.wav |
| error.wav | error.wav |

Adaptaciones: conversión a mono/24 kHz, recorte de silencio, ajuste de nivel y fundidos breves. Los originales y el ZIP se conservan en `art/source/audio/` para reproducir la exportación. No se han copiado sonidos desde Bingo o Dominó.

## Fanfarria de victoria — CC0

`victory.wav` utiliza **Victory Fanfare Short**, de **cynicmusic**, publicada el 28/05/2018 con licencia CC0 en [OpenGameArt](https://opengameart.org/content/victory-fanfare-short). Crédito del autor: [cynicmusic.com](https://cynicmusic.com) / [Pixelsphere](http://pixelsphere.org).

Original: [Heavy_ConceptB.wav](https://opengameart.org/sites/default/files/Heavy_ConceptB.wav), descargado el 22/11/2026 y conservado como `art/source/audio/victory-fanfare-short.wav`. SHA-256 original: `cf7aca1193530c804f41a22cfd9a2813c25d3c244fa96ad88c88c6206daa033d`.

Se eligió una fanfarria musical de carácter épico y celebratorio, siguiendo la referencia documentada de Bingo. Es una composición distinta de Hyper-Ultra-Fanfare. A petición del usuario se abrevia a aproximadamente **4,77 segundos**: combina los primeros 2,8 s con los últimos 2,4 s mediante un fundido cruzado de 0,4 s, conservando arranque y cierre. WAV mono/24 kHz/16 bits con ajuste de nivel y fundidos breves, sin modificar su velocidad ni utilizar un bucle. Se reproduce una sola vez; el original completo se conserva como fuente de autoría.

## Melodía de derrota — CC0

Autor: **Cal McEachern (Trex0n)**. Paquete: [Happy and Sad Tuba Fanfare](https://opengameart.org/content/happy-and-sad-tuba-fanfare), publicado el 31/08/2023 y declarado CC0 en su página original. Descargado el 22/11/2026.

- `defeat.wav`: final triste a partir de [fanfaresad_0.ogg](https://opengameart.org/sites/default/files/fanfaresad_0.ogg). SHA-256 original: `5b3d637f38032e820719cfcec678b1daee1e15d3cf5d505be9bd7ebc9dcd05c9`.

Conversión a WAV mono/24 kHz, ajuste de nivel y fundidos breves. Se conserva la frase musical completa y su OGG original en `art/source/audio/`. La revisión posterior de victoria conserva este sonido de derrota sin cambios.

## Efectos originales

`start.wav`, `penalty.wav`, `last.wav`, `turn.wav`, `pass-required.wav`, `select.wav` y `ready.wav` son composiciones originales creadas para este proyecto. Su partitura está en `art/audio-synth.js` y se exporta a archivos mediante `art/build_audio.mjs`. No proceden de bibliotecas externas ni se atribuyen a HaelDB o Cal McEachern.

`manifest.json` enumera cada fichero, duración, procedencia y SHA-256.
