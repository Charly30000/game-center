# Avatares y cámara del jugador

## Mantener grandes los avatares

Los iconos de jugadores deben conservar un tamaño grande durante la partida, también con seis colores. No reducirlos al pasar de preparación al juego ni al cambiar el tema o el modo 2D/3D. Ambas vistas usan `homeAvatarSize()` de `public/board-avatars.js`: entre 88 y 112 unidades del tablero SVG, cuyo recorrido completo se representa en 1000×1000 unidades. Los iconos se amplían junto al tablero al acercar la cámara.

Las imágenes de los jugadores se muestran en círculo tanto durante la partida como al elegir casa antes de empezar, incluyendo a quienes están en el centro compartido. La forma circular se aplica al mostrar la imagen mediante `createAvatarClip()` de `public/board-avatars.js`, compartido por preparación y partida, con un `clipPath` SVG relativo a cada imagen e identificador exclusivo del tablero; conserva el tamaño grande, el centro y los recursos originales. Debe mantenerse al actualizar el estado, ampliar o desplazar la cámara, tanto en TV como en móvil.

La capa de fichas permanece por encima de los avatares y conserva sus bordes, posiciones y controles. Las etiquetas de nombres siguen siendo independientes. Cualquier cambio futuro de composición debe conservar estos tamaños y comprobar los cuatro tableros de 3/4/5/6 colores en móvil; no volver al tamaño fijo de 40 unidades que hacía pequeños los personajes durante la partida.

## Ampliación y desplazamiento

Cada jugador dispone de controles `−`, `+` y «Centrar» junto a las instrucciones, debajo del tablero en vertical. Los botones tienen objetivos táctiles de al menos 44 píxeles. El zoom va de 1× a 4×, con pasos de 0,5 mediante botones. También se puede ampliar con la rueda del ratón o con dos dedos, manteniendo como referencia el punto del gesto.

Al ampliar, arrastrar con un dedo o el ratón desplaza la vista. Los límites mantienen la cámara dentro del tablero, sin mostrar áreas vacías fuera del mapa. «Centrar» restaura el tablero completo: zoom 1× y centro (500, 500). El tablero admite teclado: `+`/`−`, flechas para desplazarse y `Inicio` o `0` para centrar. El resto de controles de fichas conserva su funcionamiento por teclado.

Un arrastre o un pellizco no selecciona ni confirma movimientos de fichas. Se conservan el primer toque para previsualizar y el segundo para mover, incluso con zoom. El dado tiene su control independiente y mantiene sus propios gestos.

El dado está anclado al centro real del tablero, en la coordenada (500, 500), y no al centro de la pantalla. Su posición visible se proyecta con la misma cámara que las casillas al ampliar o desplazar. Si ese centro queda fuera de la vista ampliada, «Centrar» permite recuperarlo. Una capa del tamaño del tablero recorta el dado en el modo jugador para que no invada las estadísticas. La animación de lanzamiento conserva su trayectoria alrededor de ese punto y la TV mantiene la vista completa durante los lanzamientos.

El movimiento casilla a casilla es permanente. La última opción de la modal, [Seguir la ficha con zoom en la TV](piece-movement.md), está activada por defecto y controla solo el acercamiento, seguimiento y retorno automático de TV. Desactivada, la TV mantiene la vista completa durante el mismo movimiento.

Cada jugador tiene un check **Seguir ficha** junto a los controles de cámara, con la etiqueta accesible «Seguir la ficha con zoom». Empieza activado y puede cambiarse en cualquier momento de la partida, incluso mientras se mueve una ficha. Sigue cualquier ficha animada y el regreso de las víctimas, igual que en TV. Es una preferencia local del navegador (`parchis.playerFollowMovement`), independiente de la opción de TV y de otros dispositivos; se conserva al recargar o cambiar de partida. Si el almacenamiento está bloqueado, empieza activada y sigue funcionando durante esa vista.

El seguimiento usa un encuadre temporal y no modifica el zoom ni el desplazamiento manual guardados. Al desmarcar el check recupera inmediatamente ese encuadre; al marcarlo a mitad de una jugada sigue la posición actual, sin reiniciar la animación. Al terminar vuelve al encuadre manual, o al tablero completo si no se había ampliado. Durante el seguimiento están deshabilitados los botones y gestos manuales; el check permanece disponible para recuperar el control. Con movimiento reducido no hay seguimiento automático. Los controles ocupan una fila y las instrucciones otra justo antes de las estadísticas; el espacio se mantiene al cambiar el check. Se recortan el tablero y la capa del dado durante el seguimiento para no invadir las estadísticas.

La cámara modifica únicamente el `viewBox` del SVG en ese dispositivo. No envía acciones de partida, cambia casilleros ni modifica el tablero de TV u otros jugadores. La posición se conserva al recibir estados nuevos y cambiar la orientación. Las estadísticas y la fila inferior de fichas no se amplían ni desplazan. Los eventos se retiran al abandonar la vista; una nueva vista empieza centrada.

[Interfaz y sesiones](interface.md) · [Arquitectura](architecture.md) · [Verificaciones ejecutadas](verification.md).
