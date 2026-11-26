# Cálculo de progreso

La revisión del APK aportado confirma que la barra representa la posición actual de todas las fichas, incluidas las de casa y las que ya terminaron. No representa tiradas acumuladas, distancia histórica ni solo fichas en meta. Una captura reduce el progreso al devolver la ficha a casa.

## Fórmula comprobada

Para un tablero de `colores` y `fichas` por jugador:

```text
recorrido = colores × 17 + 4
posición = 0 en casa; 1 en salida; …; recorrido en meta
porcentaje = 100 × suma(posiciones actuales) / (fichas × recorrido)
```

Recorridos: 55, 72, 89 y 106 para 3, 4, 5 y 6 colores. En nuestro dominio `step` empieza en −1 en casa y 0 en salida: la posición de progreso es `max(0, step + 1)` y el denominador por ficha es `goal + 1`. Esta conversión afecta únicamente a las estadísticas; no cambia movimientos, rutas ni cuentas.

Con cuatro fichas y cuatro colores, una ficha en salida y tres en casa dan **0,35 %**. Tres en meta y la última a una casilla dan **99,65 %**. Solo con las cuatro dentro se muestra **100,00 %**.

## Presentación y equipos

Se muestran siempre dos decimales con coma. El formateador original es `DecimalFormat("0.00")`, cuyo desempate es al par; el cálculo propio usa cociente y resto enteros para reproducirlo sin errores de coma flotante. Por ejemplo, 3,125 % se muestra 3,12 %. Se reserva el 100,00 % para todas las fichas en meta.

El progreso del equipo agrega las posiciones y los recorridos de todas sus fichas. Como todos los miembros tienen la misma cantidad de fichas, equivale a la media de sus porcentajes sin redondear. El historial del servidor conserva la misma fórmula, sin redondeo previo, para la gráfica de evolución.

## Evidencia local

Se inspeccionó la app decompilada `com.AlexCM.Parchis` entregada por el usuario, solo en lectura:

- `e.smali`, método privado `t()`, aproximadamente líneas 92034–92448: establece 55/72/89/106, suma `dp` en `cV`, añade el recorrido completo de las fichas registradas en meta y calcula `cW = cV × 100 / (aH × recorrido)`.
- `e.smali`, método privado estático `c()` y reconstrucción de `dp`: las posiciones de tablero comienzan en 1; las fichas en casa no aportan recorrido.
- `f.smali`, constructor, líneas 190–196: formato de dos decimales. En torno a 10389–10519 utiliza el mismo `cW` para anchura de barra y texto.
- `f.smali`, cálculo de equipos en torno a 30009–30140: suma los porcentajes de miembros y divide entre su cantidad.

Se ha reimplementado la fórmula en código propio, sin copiar código o recursos del APK. Las regresiones están en [refinements.test.mjs](../tests/refinements.test.mjs) y el navegador comprueba el porcentaje antes y después de la última meta.
