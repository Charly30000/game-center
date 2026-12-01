# Sonido de Imperio Urbano

El icono de altavoz de la cabecera activa o silencia el juego. La TV activa el audio al elegir **Televisión** y reproduce música de fondo durante la partida. El móvil empieza silenciado y, al activar el audio, reproduce avisos de sus propias acciones y las transacciones en las que participa. Cada navegador recuerda la preferencia por tipo de pantalla.

Los dados, pasos, cartas, obras y movimientos de dinero utilizan el mismo horario del servidor que las animaciones de la TV y el móvil. La campana doble de Salida coincide con el abono al cruzar la casilla. Las señales de victoria y derrota sustituyen la música al aparecer el resultado.

## Grabaciones y música

Los 19 recursos se publican bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). El [manifiesto](../public/assets/audio/manifest.json) identifica la publicación, el archivo de origen, los recortes y las huellas SHA-256 de cada WAV.

| Acción | Fuente |
| --- | --- |
| Dados, ficha, subasta, llaves y pago | [Fantasy Accessory SFX Library, de Vehicle](https://opengameart.org/content/fantasy-accessory-sfx-library) |
| Carta, compra y trato | [54 Casino Sound Effects, de Kenney](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips) |
| Turno y paso por Salida | [Campana de un toque](https://freesound.org/people/Sojan/sounds/353233/) y [campana de dos toques](https://freesound.org/people/Sojan/sounds/353232/), de Sojan |
| Cobro | [Coins Fall on Table Free, de AardsReal](https://freesound.org/people/AardsReal/sounds/842173/) |
| Obra | [Fast Hammer SFX, de themightyglider](https://opengameart.org/content/fast-hammer-sfx), a partir de [una grabación de bart](https://opengameart.org/content/68-workshop-sounds) |
| Derribo | [Wood crack, de Diramus](https://freesound.org/people/Diramus/sounds/351422/) |
| Casa del guardia | [Metal Door Slam SoundSmith, de Lunardrive](https://freesound.org/people/Lunardrive/sounds/48980/) |
| Bancarrota | [Solid wood armoire closed shut 1, de FOSSarts](https://freesound.org/people/FOSSarts/sounds/740189/) |
| Música y resultados | [Market Day](https://opengameart.org/content/medieval-market-day), [Victory Theme](https://opengameart.org/content/medieval-victory-theme) y [Defeat Theme](https://opengameart.org/content/medieval-defeat-theme), de RandomMind |

Se eligieron tomas distintas de las usadas por los otros juegos. Los avisos de partida duran entre 80 ms y un segundo aproximadamente. La edición recorta los silencios, limita los picos, atenúa las frecuencias altas y conserva el ritmo y el tono originales. Los fragmentos de resultado duran unos cuatro segundos. El bucle de fondo dura aproximadamente 65 segundos y se mezcla a menor volumen. El conjunto ocupa unos 3,9 MB y la pista de fondo se descarga en la TV cuando se activa el sonido.

## Reproducir la edición

Las URLs y los nombres que espera el script están en [audio-edits.json](../art/audio-edits.json). Descarga los originales a `artifacts/imperio-urbano/audio-cc0/` y deja en esa misma carpeta los archivos seleccionados de cada ZIP. Los MP3 de Freesound se identifican por el número de la página, salvo `coins.mp3`. La imagen de Chromium se prepara según [operación](operations.md). Desde la raíz:

```powershell
$proyectoIU = (Get-Location).Path
$codigoIU = "type=bind,source=$proyectoIU,target=/workspace,readonly"
$recursosIU = "type=bind,source=$proyectoIU/games/imperio-urbano/public/assets,target=/workspace/games/imperio-urbano/public/assets"
docker run --rm --network none --mount $codigoIU --mount $recursosIU imperio-urbano-browser-qa:local node games/imperio-urbano/art/prepare-audio.mjs artifacts/imperio-urbano/audio-cc0
```
