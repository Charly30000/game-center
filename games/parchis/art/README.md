# Recursos y procedencia

## Avatares

Los veinte avatares de Bingo se han copiado a `public/assets/avatars/` con autorización explícita del usuario, confirmada el 23/11/2026. El juego no importa ni sirve recursos desde Bingo. Se conserva su procedencia; la autorización de esta copia no implica una licencia nueva ni autorización de otros recursos.

## Ilustración e interfaz propias

Los [prompts completos](prompts.md) registran la generación y la edición final.

`cover-source.png` es una ilustración original creada con la herramienta integrada `image_gen`, usando la habilidad imagegen. Tras la observación del usuario se corrigió su tablero para representar Parchís. No se utilizan las imágenes extraídas del APK como recursos del juego. La imagen de la app se usó como referencia estructural en la edición, con instrucciones de no copiar su arte.

Prompt inicial: portada apaisada de Parchís familiar para GameCenter, juguete de madera crema sobre mesa verde petróleo, fichas de cuatro colores y dado marfil en el aire, luz cálida, espacio oscuro a la izquierda, sin título ni marcas. Prompt de corrección: conservar materiales, luz y composición; sustituir tablero por Parchís español con 68 casillas rectangulares numeradas, tres columnas por brazo, siete casillas del pasillo, seguros circulares, centro de triángulos y casas anulares sin cuatro huecos de ludo; amarillo abajo a la derecha, azul arriba a la derecha, rojo arriba a la izquierda, verde abajo a la izquierda. La herramienta integrada se utilizó en ambas llamadas; no se usó CLI ni una clave API.

`art/prepare.mjs` convierte el original a WebP con ancho máximo 1200 y calidad 80 durante la construcción Docker. Produce `public/assets/cover.svg`, autónomo, con la imagen incrustada y tipografía SVG. No depende de la ubicación de generación de Codex ni de enlaces externos. El SVG publicado debe conservar la versión optimizada al exportarlo de la imagen de construcción.

El 26/11/2026 se retiraron únicamente «GAMECENTER» y «BOTS» de los textos superpuestos de la portada por petición del usuario. Permanecen «EN FAMILIA», «PARCHÍS», «Una buena partida.» y «3–6 COLORES · EQUIPOS», con su posición y estilo originales. La ilustración incrustada no cambia; se editan la fuente de preparación y el SVG publicado, sin regenerar el arte.

`public/assets/icon.svg`, `tv.svg` y `player.svg` son dibujos vectoriales originales de interfaz. El tablero usa ilustraciones propias con casillas compuestas de forma determinista; la interacción y las fichas emplean SVG y los dados modelados en Blender, sin texturas extraídas. Las casillas y números de juego son deterministas: la portada no se utiliza como tablero interactivo. Los originales están dentro de esta carpeta; producción sirve solo recursos preparados.

## Sonidos

Diez WAV CC0 de fichas sobre madera (Aidan_Walker), dados de madera (Wuzzy) y fanfarrias completas de cynicmusic y Cal McEachern (Trex0n). La selección actual retira todos los audios de Kenney. El usuario ha autorizado reutilizar grabaciones presentes en otros juegos; Parchís conserva copias propias. Se guardan fuentes, recetas, licencias originales y hashes en [audio/](audio/README.md). El navegador reproduce los archivos preparados; victoria y derrota conservan aproximadamente 4,77 y 3,67 segundos, como en 4 Colors. No se incorporan los OGG de la app. [Catálogo y reproducción](../docs/audio.md) · [Investigación histórica de la referencia](../docs/audio-rights.md).

## Tableros ilustrados y mapas

Se han creado cinco bases originales con `image_gen` integrado: `art/boards/classic.png`, `garden.png`, `night.png`, `halloween.png` y `christmas.png`. [Prompts completos](boards/prompts.md). La base navideña contiene luces, abeto, regalos y decoración invernal, sin personas ni personajes.

`art/boards.mjs` prepara únicamente los cinco fondos de 1440×1440 en `public/assets/backgrounds/`. Cada uno sirve para todos los tamaños y sentidos y también como fondo de pantalla. `public/board-surface.js` superpone la geometría exacta de `board-layout.js` con casillas, seguros, casas, metas y números dibujados como trazos. No se generan ni distribuyen los 80 bitmaps combinados anteriores; se han retirado 10 156 396 bytes de imágenes repetidas. Añadir un tema ya no multiplica recursos por tamaño y sentido.

`public/assets/maps/` contiene ocho JSON versión 2 para tamaños/sentidos. Cada mapa incluye coordenadas, seguros, casas, metas y rutas de todos los colores, derivadas de `cellAt` del dominio. También exporta `homeLayouts` para cada cantidad de 1–8 fichas. La capa de interacción usa exactamente la misma fuente de coordenadas que la imagen; no se infieren casillas mediante reconocimiento visual ni se confía la numeración a una imagen generativa. Las fichas no forman parte del bitmap y se representan sin números.

Madera, Jardín, Cosmos, Halloween y Navidad solo cambian el arte, nunca la mecánica. Las pruebas comprueban rutas, posiciones, tamaños, opacidad y que los cinco acabados sean distintos. La TV muestra la previsualización permanentemente antes de empezar, con la ocupación en directo. Los cinco fondos de pantalla propios en `public/assets/backgrounds/` se derivan de esas mismas bases originales, sin casillas superpuestas: WebP de 1440×1440. Siguen el tema de la sala en todas sus pantallas y no utilizan fondos del centro.




## Dados originales creados en Blender

Los cinco dados se han modelado en el Blender conectado del usuario, mediante `bpy`, y se han inspeccionado en cámara. Fuentes: `art/dice/create-dice.py` y `art/dice/parchis-dice.blend`. La escena se crea separada del trabajo anterior del usuario. Cada exportación selecciona solo el dado y la escena activa, sin objetos de la escena previa.

Se sirven `public/assets/dice/classic.glb`, `garden.glb`, `night.glb`, `halloween.glb` y `christmas.glb`: un cuerpo biselado, materiales PBR, incrustaciones y puntos geométricos. Jardín usa hojas, Cosmos estrellas y Navidad copos sin personajes; Halloween usa naranja y violeta. El formato binario contiene un solo mesh con tres materiales y pesa entre 127 y 194 kB por tema, sin dependencias de texturas externas.

La orientación exportada es +Z=1, +Y=2, +X=3, −X=4, −Y=5 y −Z=6. El cliente coloca la cara enviada por el servidor y anima su semilla/reloj; el modelo nunca calcula el resultado. Three.js se distribuye desde la infraestructura local del centro y se carga únicamente en 3D. Los GLB ya están preparados y no se ejecuta Blender durante la construcción Docker.

Para regenerar en Blender, ejecutar el script con `__file__` apuntando a `create-dice.py`; el directorio del juego se deriva de esa ruta. La escena fuente y el script no se sirven al navegador.
