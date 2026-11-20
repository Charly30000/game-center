# Recursos propios

Dirección artística propia: nogal, tapete verde petróleo, marfil, latón y acabado ilustrado cálido de juego de sobremesa. La portada y el icono representan Dominó; los selectores de dispositivo, la espera y la celebración tienen imágenes tematizadas. Se conservan los modelos de Blender y sus renders funcionales.

Avatares: copiados con autorización de games/bingo/public/assets/avatars; las copias pertenecen a esta carpeta y no enlazan al origen. Mantener licencias y atribuciones que correspondan al sustituir recursos. El contenido propio sigue la licencia general Apache 2.0; los componentes de terceros mantienen sus licencias.

## Mesa y fichas de Blender

Original: `domino.blend`; construcción reproducible: `build_models.py` (ajustar `ROOT` si cambia la ruta). Creados con Blender 5.2.3 mediante MCP, sin descargas ni generadores externos. Mesa de nogal con patas, borde de latón y tapete verde; fichas biseladas de marfil con puntos geométricos. La biblioteca tiene 28 modelos `Tile_0_0` a `Tile_6_6`, compartidos por ambas copias del juego de fichas.

Exportaciones públicas: `models/table.glb` y `models/tiles.glb`, y renders estáticos `table-2d.png` (1260×1050) y `tiles-2d.png` (atlas 1792×640, siete columnas por cuatro filas; celdas 256×160). El modo 2D utiliza esas imágenes, no un render WebGL. Las dimensiones se reflejan en `public/table-layout.js`; no modificar el tamaño del tapete sin actualizar sus límites y pruebas.

El script crea una escena nueva y conserva las anteriores. Los materiales procedurales se ven en el original; GLB conserva colores y rugosidad sin depender de nodos de Blender.

## Ilustraciones propias

Generadas el 10 de noviembre de 2026 con la herramienta integrada `image_gen.imagegen`, conforme a la petición de sustituir las imágenes de plantilla de Dominó. No se ha cambiado el arte de Bingo. Los originales son `source/cover.png`, `source/tv.png`, `source/player.png` y `source/victory.png`; el conjunto exacto de prompts y la procedencia están en [illustrations.prompts.json](source/illustrations.prompts.json). Son ilustraciones decorativas; las fichas funcionales siguen usando los modelos geométricos y sus valores del servidor.

`prepare-art.mjs`, ejecutado en Docker, conserva los originales y prepara WebP a 720 px (portada a 1000 px) en `public/assets/illustrations/`. La imagen de Jugador sirve también en espera; la de celebración aparece en resultados cuando hay espacio. No se fuerza una ilustración en pantallas compactas si resta espacio a los controles. La portada editable `source/cover.svg` compone el título y la ilustración con Fredoka incrustada; `public/assets/cover.svg` es autónoma, como la del catálogo de Bingo. `public/assets/icon.svg` es un doble seis vectorial propio. Los PNG y prompts originales no son públicos.

Para regenerar los derivados, desde la raíz y con la imagen runtime disponible:

```powershell
docker run --rm --network none --mount "type=bind,source=$((Get-Location).Path)\games\domino,target=/app/games/domino" gamecenter-runtime:local node games/domino/art/prepare-art.mjs
```
