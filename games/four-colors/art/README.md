# Recursos de 4 Colors

## Sonidos

`public/assets/audio/` contiene los 17 WAV utilizados durante el juego, en PCM de 16 bits, mono y 24 kHz, aproximadamente 658 KiB en total. `manifest.json` registra nombres, duraciones, autores, procedencia y SHA-256; [CREDITS.md](../public/assets/audio/CREDITS.md) identifica las licencias.

Ocho efectos de cartas proceden de «Card Game sounds» de HaelDB (CC0). Victoria utiliza «Victory Fanfare Short» de cynicmusic (CC0), abreviada a unos 4,77 s por petición del usuario: 2,8 s de arranque y 2,4 s de cierre con un fundido cruzado de 0,4 s. La elección sigue el carácter de celebración enérgica y reproducción única de Bingo y Dominó; se utiliza una composición diferente de «Hyper-Ultra-Fanfare». Derrota conserva «Happy and Sad Tuba Fanfare» de Cal McEachern/Trex0n (CC0, unos 3,7 s). Las siete señales restantes son originales de 4 Colors. Ningún WAV coincide por SHA-256 con los de Bingo o Dominó.

`art/source/audio/` conserva las fuentes descargadas y el ZIP de cartas. `art/audio-synth.js` conserva la partitura de los efectos originales y `art/build_audio.mjs` exporta los WAV, recorta silencios y añade fundidos breves. Estas herramientas solo se usan durante la autoría: el navegador reproduce archivos ya preparados mediante `public/audio-assets.js` y `public/game-audio.js`.

Para regenerar en el contenedor de pruebas descrito en [operación](../docs/operations.md#pruebas-aisladas), desde la raíz del proyecto:

```powershell
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path),target=/workspace,readonly" --mount "type=bind,source=$((Get-Location).Path)/games/four-colors/public/assets/audio,target=/workspace/games/four-colors/public/assets/audio" --mount type=volume,source=gamecenter-four-colors-qa,target=/node_modules,readonly --workdir /workspace gamecenter-browser-tests:local node games/four-colors/art/build_audio.mjs
```

El comando escribe exclusivamente los WAV y el manifiesto en esa carpeta, sin reiniciar servicios. Añadir `--only=victory` al final permite exportar únicamente la victoria y actualizar su entrada del manifiesto, conservando los demás archivos y entradas. Los avisos y estados siguen sincronizados por el servidor; la reproducción no exige tener la herramienta de autoría ni conectarse a OpenGameArt.

## Entregables

- `public/assets/cards/svg/`: 54 caras distintas y reverso como originales vectoriales.
- `public/assets/cards/2d/`: las 55 imágenes frontales PNG transparentes de 256×384 utilizadas por la mano y modo estático.
- `public/assets/cards/3d/`: 55 imágenes PNG transparentes con perspectiva, derivadas de los modelos en Blender y encuadradas sin cortar las cartas.
- `public/assets/models/`: 55 GLB, uno por cara/reverso. Incluyen números y símbolos como geometría, sin fuentes ni texturas externas.
- `art/source/cards.blend`: biblioteca Blender con la escena independiente de las cartas.
- `art/source/cards-overview.png`: vista de conjunto de las 55 caras/reverso.
- `art/source/cards-manifest.json`: inventario de caras y dimensiones. La baraja de 108 reutiliza las caras repetidas.
- `public/assets/illustrations/cover.png`: portada original creada con la herramienta integrada ImageGen.
- `public/assets/cover.svg`: envoltura autónoma de esa portada para el contrato genérico del catálogo, sin excepciones por ID.
- `public/assets/icon.svg`, `tv.svg` y `player.svg`: marca geométrica y selectores originales.
- `public/assets/avatars/`: copias autorizadas de Bingo; no se sirven ni importan desde el juego de origen.

Diseño propio: fondo índigo, bordes marfil, motivo de rombo y rojo/amarillo/verde/azul. No se han utilizado imágenes o logotipos del juego de referencia en los recursos de producción. La imagen adjunta fue únicamente una referencia visual. Los SVG son gráficos deterministas para mantener números y símbolos exactos; los PNG 2D/3D y GLB fueron generados mediante Blender MCP.

## Reproducción

`art/build_cards.py` contiene la generación mediante bpy. En Blender MCP, cargar el archivo y ejecutar `build(ruta_absoluta_del_juego)`; después `render_batch(n)` repetidamente hasta completar 55 y finalmente `save_gallery()` para preparar la biblioteca y vista de conjunto. Los lotes pequeños evitan bloquear una llamada larga. El script crea su propia escena y restaura la escena del usuario; no borra objetos del usuario ni exige reiniciar Blender. Los renders usan Cycles con 8 muestras, fondo transparente, iluminación de estudio y conversión sRGB a lineal en materiales. El encuadre 3D usa escala ortográfica 5,2 para conservar la carta completa.

La sesión de trabajo usó Blender 5.2.3 y guardó los originales y derivados en este juego. Los recursos ya están preparados: Docker y los navegadores no necesitan Blender ni generación de imágenes para ejecutar el juego. El JSON render-status registra que se completaron las 55 caras.

## Esquinas de bloqueo y cambio de sentido

Las ocho caras skip/reverse de los cuatro colores usan en sus dos esquinas copias de la geometría central, en lugar de X o <>. En Blender la escala es 0,30 y la esquina inferior gira 180 grados; se conserva el material original. Los SVG referencian una misma definición vectorial para centro y esquinas. Los GLB guardan el símbolo como mallas, sin fuentes externas.

Para actualizar únicamente estas ocho caras desde la biblioteca existente, cargar `build_cards.py` en Blender MCP y ejecutar `prepare_action_repair(ruta_absoluta_del_juego)`, `render_action_batch(2)` cuatro veces y `finish_action_repair()`. Se actualizan SVG, PNG frontales y en perspectiva, GLB, biblioteca cards.blend y galería. El estado queda en `art/source/action-render-status.json`. El procedimiento es repetible, trabaja en una escena propia y restaura la escena activa del usuario en cada lote.

En la corrección del 21/11/2026 se completaron 8 de 8 caras. Los 188 archivos de las otras 47 caras (SVG, ambos PNG y GLB) conservaron sus hashes SHA-256. `tests/assets.test.mjs` compara vértices y caras de los símbolos; `tests/action-cards-browser.mjs` contrasta la silueta del PNG central y las esquinas y prepara una hoja de revisión con los 16 renders.

[Prompt exacto de la portada](prompts.md). Contenido propio bajo la licencia del proyecto; los recursos de terceros copiados conservan su procedencia y condiciones originales.
