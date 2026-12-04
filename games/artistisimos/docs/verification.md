# Verificación de Artistísimos

## Docker

- Suite de Node.js del centro: 420 pruebas. Incluye nombres y sesiones, el mínimo de jugadores, las rondas, la privacidad de la palabra, el reloj del servidor, las pistas, la puntuación por velocidad, el cambio de formato de pizarra, la rotación solicitada y el aislamiento entre salas. También recorre 200 turnos consecutivos sin repetir las palabras elegidas.
- Flujo común del catálogo en Chromium y WebKit para los seis juegos: entrada a salas, cupo, reconexión, inicio y cierre.
- Partida de Artistísimos en Chromium y WebKit con dos TV. El recorrido cubre portada e ilustraciones, flechas de ronda, aviso de turno, reloj en segundos, clasificación exclusiva de la TV, paleta y grosores, borrado completo, toque, recuperación, chat, pistas, resultado y persistencia del control de sonido. Comprueba que el cambio de orientación conserva el trazo y actualiza las dos TV. En el chat, comprueba el foco inicial y su conservación en otro control al llegar una pista. En los navegadores con pantalla completa, verifica el icono en el chat y simula la petición de giro. También comprueba la entrega de los siete WAV y la reproducción de las señales de acierto y victoria.

## Tamaños reproducidos en navegador

El modal de acierto se comprueba en un área visible de 390×285, con el botón accesible al girar a 568×320. La prueba compara los puntos con la clasificación, verifica que solo lo vea quien acierta y cubre el cierre con «Continuar», Escape y al pasar a resultados.

320×568, 390×844, 568×320, 667×375, 1024×768, 1280×720 y 1920×1080. El recorrido comprueba que la pizarra, la clasificación, el reloj y el formulario se mantienen dentro del área visible. La clasificación de la TV queda a la izquierda en horizontal y debajo en vertical estrecho. El bocadillo se verifica en ambas orientaciones. Con el campo enfocado, se simula el espacio del teclado reduciendo la altura visible a 285 y 165 píxeles.

Las pruebas usan pantallas simuladas en Docker. El giro nativo, los mandos de TV, los teclados de dispositivos físicos y la escucha de los timbres quedan fuera de ese recorrido.
