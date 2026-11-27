# Archivos de sonido CC0

Fuentes CC0 revisadas el 26/11/2026: cinco OGG de fichas de Aidan_Walker, tres FLAC de dados de Wuzzy y dos fanfarrias de cynicmusic / Cal McEachern copiadas con autorización desde los WAV preparados de 4 Colors. Las diez fuentes de `source/` se conservan para reproducir las conversiones; se sirven diez WAV propios desde `../../public/assets/audio/`. Se han retirado los audios de Kenney.

`selection.json` registra archivo, rango de origen, instante, ganancia y límites. `prepare.mjs` decodifica, recorta y mezcla; `mastering.mjs` equilibra cuerpo/volumen mediante normalización RMS con límite de pico, filtrado y fundidos, sin síntesis. Las fanfarrias completas conservan sus duraciones de referencia: aproximadamente 4,77 y 3,67 segundos. Los avisos de procedencia/licencia se conservan por autor en `../../public/assets/audio/licenses/`; cada WAV y fuente tiene SHA-256 en el manifest.

Los WAV y adaptaciones están publicados bajo **CC0-1.0**, con los autores originales acreditados individualmente. Se mantienen copias independientes, sin importar otros juegos. No se incorporan grabaciones del APK. El código de preparación y reproducción sigue Apache-2.0. [Procedencia, catálogo, funcionamiento y comandos](../../docs/audio.md).
