# Arte de Imperio Urbano

La ciudad es una maqueta portuaria original. Ocho barrios, estaciones, servicios, edificios especiales y mobiliario rodean una plaza con canales. El borde impreso muestra 40 cartelas con el nombre, símbolo y color de cada casilla. Los solares comparten coordenadas con las pantallas 2D. Los títulos de propiedad, casas, hoteles y fichas superpuestos cambian con el estado de la sala.

## Regenerar la maqueta

La generación se comprobó con Blender 5.2.3 LTS. Requiere Blender, Node.js y Python con Pillow accesibles al proceso. Desde la raíz del proyecto, en una instancia independiente de Blender:

```powershell
blender --background --factory-startup --threads 8 --python-exit-code 1 --python games/imperio-urbano/art/build_city.py
```

`geometry.py` define la geometría y los colores. `architecture.py` construye distritos y edificios. `pieces.py` reúne las fichas, el dado, la casa y el hotel. Las doce fichas de `urban_tokens.py` son Ancla, Grúa, Gaviota, Bicicleta, Buzón, Reloj, Campana, Farola, Maleta, Fuente, Quiosco y Molino. Comparten la peana, el color por vértice y el estilo de maqueta portuaria de las primeras ocho. `lettering.py` compone la textura de las cartelas a partir de los datos de las calles.

El generador consulta las casillas y posiciones en `public/board-data.js` y `public/tv-space.js`, y el catálogo de fichas en `public/tokens.js` mediante Node. Cada ficha tiene un GLB comprimido independiente en [piezas](../public/assets/city/pieces/). El archivo y su malla usan el nombre de la ficha en minúsculas y sin tildes, como `gaviota.glb.gz` y `tranvia.glb.gz`. El índice del catálogo vincula el modelo con su retrato WebP en [retratos](../public/assets/city/tokens/). El dado, la casa y el hotel también tienen archivos propios en la carpeta de piezas. Las animaciones se ejecutan en Three.js a partir de los acontecimientos del servidor. Las referencias de calle y primeros planos se conservan en [renders](renders/).

Para regenerar los modelos individuales y los retratos de las fichas, añade `-- --pieces` al comando de Blender.

Las obras incorporan cinco mallas originales. Los primeros cuatro niveles tienen de una a cuatro casas con tejados distintos y el quinto tiene un hotel de mayor altura, alas y marquesina. La TV carga `developments.glb.gz` y acerca la cámara para mostrar cómo se retira el modelo anterior y surge el nuevo. Cuando se vende una construcción aparecen polvo y señales de obra. En el borde de la calzada, las placas muestran el nombre y color del propietario, con un candado para las hipotecas.

Para regenerar únicamente las cinco mallas y sus renders, añade `-- --developments` al comando de Blender.

El cartel de hipoteca se exporta como `mortgage-sign.glb.gz`. Sus dos caras inclinadas llevan letras de marfil sobre esmalte granate con remates de latón. Three.js coloca instancias de la misma malla en los solares hipotecados, donde se sitúan las construcciones.

```powershell
blender --background --factory-startup --python-exit-code 1 --python games/imperio-urbano/art/build_mortgage_sign.py
```

La celda se exporta por separado como `guard-cell.glb.gz`. Tiene un zócalo de piedra, barrotes de hierro y un cerrojo de latón. El script utiliza una colección temporal para preservar la escena de Blender abierta.

```powershell
blender --background --factory-startup --python-exit-code 1 --python games/imperio-urbano/art/build_guard_cell.py
```

## Portada y avatares

La [ilustración del puerto](portada.png) y los [originales de identidad](identidad/) se generaron con ImageGen. La identidad reúne el emblema de la torre, las dos tarjetas de dispositivo, el trofeo de victoria y la escena nocturna de derrota. El script compone el logotipo, el icono y la portada autónoma del catálogo en SVG y exporta las ilustraciones de interfaz a WebP. Para regenerar los archivos publicados con Pillow, ejecuta este comando desde la raíz del proyecto.

```powershell
python games/imperio-urbano/art/portada.py
```

Los avatares de perfil se copiaron con autorización al inicializar el juego. Las fichas de tablero tienen diseño propio y su número y color identifican al participante. El contenido propio sigue la licencia del proyecto.

## Ilustraciones de acciones

Los [originales de las tarjetas](acciones/) se generaron con ImageGen. Se pidió una escena 3:2 de maqueta portuaria mediterránea, con marfil, cobre y azul petróleo, un motivo centrado y sin texto. Los motivos son el sello de compra, la venta de una casa con grúa, el candado de hipoteca, la llave del rescate, una construcción en obra, un intercambio de escrituras, el mazo de subasta, un cobro en la caja, un pago en ventanilla, la caja vacía de la bancarrota y las cartas del puerto. El dado procede de Blender.

```powershell
python games/imperio-urbano/art/preparar-acciones.py
```
