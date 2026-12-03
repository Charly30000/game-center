# Plan de implementación

La base existente del juego 5 conserva sus salas y sus perfiles. El servidor escucha en un puerto local dinámico. El centro entrega los archivos y actúa como pasarela. El servidor del juego mantiene una partida independiente por sala.

| Área | Trabajo | Comprobación de salida |
| --- | --- | --- |
| Dominio | Tablero común, dos mazos, turnos, banco, negociación y liquidación | Casos de reglas y simulaciones con semillas |
| Sesiones | Configuración de bots, recuperación, turnos delegados y vistas privadas | Dos TV, varios móviles, acciones simultáneas y aislamiento entre salas |
| Arte | Ciudad, fichas, dados y construcciones en Blender, portada original | Inspección de renders y correspondencia de las 40 casillas |
| TV | Ciudad 3D, director de cámaras, presentación de sucesos y modo ligero | Capturas, pérdida de contexto y tiempos de fotograma |
| Móvil | Tablero cenital, inspección, propiedades, cartas, economía, pujas e intercambios | Pantallas verticales y horizontales, conservación del foco y privacidad |
| Entrega | Integración en el catálogo, documentación e informe | Pruebas del proyecto, mediciones y registro de limitaciones |

El dominio, las salas, los bots, las interfaces y los recursos están integrados. La revisión del tablero incorporó las 40 cartelas en la maqueta y el mismo plano clásico en móvil y TV. La negociación se trasladó al cierre del turno y la TV distingue las propuestas de los intercambios consumados.

El siguiente ensayo de rendimiento corresponde a una TV física con GPU. La selección de grabaciones y las pautas de reproducción están en [sonido](audio.md). Las pruebas reproducibles y sus resultados se registran en [verificación](verification.md).
