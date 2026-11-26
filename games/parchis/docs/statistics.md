# Estadísticas de Parchís

La interfaz mantiene los apartados de la app facilitada: progreso y puntuación, progreso de equipos cuando procede, dados de todos los jugadores, fichas comidas, probabilidades y capturas realizadas, y evolución del progreso. Se cambia de apartado tocando la caja; la TV cambia cada ocho segundos.

## Progreso y puntuación

El progreso conserva la [fórmula comprobada](progress.md), con casa = 0, salida = 1 y meta = 55/72/89/106. El equipo usa la media sin redondear de sus miembros, también cuando hay equipos de distinto tamaño.

Cada jugador o equipo muestra el nombre y el porcentaje encima de la barra. La barra ocupa todo el ancho de su bloque; las metas y la puntuación aparecen debajo. El reparto se conserva en móvil vertical, horizontal y TV, sin reservar columnas laterales que acorten la barra.

La puntuación estadística se calcula con los criterios de la app:

- 100 por ficha capturada; −100 por ficha propia capturada.
- 200 por ficha en meta.
- 10 por posición actual recorrida de cada ficha propia.
- Una unidad por posición que aún queda por recorrer a las fichas enemigas.
- −10 por lanzamiento.
- Premio por puesto: 5000, 2500, 1250, 625, 312 y 156. En modalidad de equipo completo, los miembros comparten el premio del puesto de su equipo. Al finalizar, los grupos pendientes se ordenan por progreso medio.

El término del recorrido enemigo usa una unidad por posición, tal como hace el código de la app, aunque el texto de ayuda resulte ambiguo. No se confunde esta puntuación estadística con el acumulado de sesión de resultados, que sigue la modalidad: un punto al ganador o a cada integrante de su equipo al terminar al primero, o N−puesto al completar la clasificación, sumado y compartido por equipo cuando procede. [Puntos de sesión](results.md).

## Dados y fichas comidas

Se muestra la distribución de los seis resultados para cada jugador: cantidad, porcentaje observado y total de tiradas. Se conservan las tiradas de partida, sin incorporar el sorteo inicial.

La página de capturas identifica a cada jugador mediante su nombre y una ficha de su color. El desglose muestra una cantidad junto a una ficha del color de cada otro jugador, siguiendo la representación de la app, además del total de comidas y perdidas. Los ceros se muestran atenuados; los nombres de atacante y víctima y la cantidad están disponibles como texto accesible y en el título de cada grupo. Los bloques de jugadores se distribuyen con `flex-wrap` y crecen para aprovechar el ancho disponible; en una zona estrecha pasan a una columna. Dentro de cada bloque, el nombre, el total y los grupos de fichas también pueden saltar de línea, sin desbordar ni partir una pareja de cantidad y ficha. Los colores corresponden al casillero, independientemente del orden de turno. Las capturas aliadas al salir se incluyen en el total, la matriz por víctima y las pérdidas de su dueño. Comer dos fichas en una salida cuenta dos piezas capturadas y una acción de captura.

## Probabilidad prevista y realización

La app usa un cociente acumulado condicionado a las situaciones con amenaza. No es la proporción calculada solo después de ver el número que ha salido.

Antes de cada lanzamiento se enumeran los seis resultados posibles sobre la misma posición. Se aplica la legalidad completa: obligación de sacar con cinco, salida protegida con una ocupante, capturas de aliados al salir sobre dos ocupantes, variantes de salida doble, cuenta ampliada del seis, tercer seis, puentes, seguros, equipos y meta exacta. Cada resultado cuenta una vez aunque permita varias capturas.

Si al menos un resultado permite comer:

```text
resultados favorables += cantidad de caras que permiten capturar
resultados posibles += 6
ocasiones de amenaza += 1
```

Si ninguna cara permite comer, esa posición no entra en este cociente, siguiendo la app. Para un premio fijo de 10 o 20, una captura posible añade 1 resultado favorable, 1 posible y 1 ocasión; no se generan seis resultados ficticios para un premio conocido.

```text
prevista = 100 × resultados favorables / resultados posibles
realizada = 100 × acciones que capturaron / ocasiones de amenaza
```

Ejemplo: dos posiciones con una cara favorable cada una acumulan 2/12 = 16,67 % previsto. Si se captura en una de las dos ocasiones, el realizado es 1/2 = 50,00 %. Ambos muestran cero cuando no hay datos. El cálculo de previsión no consume azar ni modifica la partida. El servidor conserva la autoridad y la instantánea anterior durante el giro.

Los porcentajes se presentan con dos decimales y desempate al par, igual que `DecimalFormat("0.00")`.

## Evolución y presentación

La gráfica conserva las últimas 120 muestras de progreso y una leyenda por jugador. En móvil vertical, las gráficas ocupan todo el ancho disponible. Las instrucciones quedan inmediatamente encima y el último mensaje de partida inmediatamente debajo; las listas extensas del móvil se desplazan dentro de la caja, sin mover la página ni redimensionar el tablero al cambiar de apartado.

En TV, cada apartado presenta a todos los jugadores simultáneamente, sin desplazamiento interno. La columna de estadísticas dispone de más ancho en horizontal y usa separaciones compactas. `statistics-fit.js` mide el contenido real después de distribuirlo y ajusta su ancho y escala solo cuando hace falta para que quepan todas las filas, fichas, leyendas y explicaciones. El ancho de las barras sigue ocupando el panel completo. El ajuste se repite al cambiar el apartado, recibir datos, redimensionar el panel o cargar las fuentes; se libera al salir de la partida. No se eliminan jugadores, valores ni apartados para evitar el desbordamiento. La TV conserva el cambio automático cada ocho segundos.

## Evidencia de la app suministrada

Inspección local en lectura de `com.AlexCM.Parchis`, sin copiar código ni recursos:

- `res/values/arrays.xml`, ayuda 29–35: apartados de estadísticas; ayuda 44–52: criterios de puntuación.
- `f.smali`, aproximadamente 15260–17300: presentación de probabilidad `bG/bJ`, realización `bI/bH` y sus contadores; las variantes de equipos usan los contadores correspondientes de enemigos.
- `e.smali`, aproximadamente 39000–39090: enumera caras favorables, suma sus resultados y añade seis al denominador únicamente si hay amenaza. En torno a 71000–71050 se encuentra la cuenta determinista de un premio.
- `e.smali`, aproximadamente 3440–3790: capturas, metas, pérdidas, avance propio, recorrido restante ajeno y coste de tiradas para la puntuación; otras ramas aplican los premios por puesto.
- `f.smali`, recursos `mGVStatsDice`, `mGVKilled`, `mGVKillProb` y `mGVTmProg`: distribución por jugador, desglose de capturas, probabilidades y equipos.
- `f.smali`, método `a(Canvas;II)`, aproximadamente 12430–15250: `mGVKilled`, ficha del jugador y cantidades de la matriz `cm` junto a fichas de los otros colores. Las imágenes se preparan en `b()`, alrededor de 24670–24850. La versión web representa estas fichas con CSS propio, sin copiar recursos de la app.

Las pruebas propias están en `tests/statistics.test.mjs`; las de navegador cubren los seis apartados, dimensiones móviles y dados 2D/3D.
