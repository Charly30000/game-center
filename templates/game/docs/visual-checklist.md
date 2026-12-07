# Checklist visual del juego

Completar esta checklist antes de dar por terminado el juego, aunque el encargo inicial no mencione el diseño o las imágenes. Revisar primero la interfaz y los recursos existentes. Conservar las pantallas y las imágenes que ya estén terminadas. Si solo falta verificarlas, hacer esa comprobación con el material existente. Completar las partes pendientes y sustituir las imágenes provisionales de la plantilla.

## Pantallas y recursos

- [ ] Entregar las imágenes finales del juego como archivos rasterizados en WebP, PNG o JPEG. Usar ilustraciones generadas, arte digital o fotografías según la identidad del juego. Sustituir los SVG provisionales de la plantilla y evitar recrear las imágenes con CSS, HTML o dibujos generados por código. Aplicar este criterio a portadas, logotipos, iconos propios del juego, ilustraciones, fondos y avatares nuevos.
- [ ] Aplicar la identidad visual del juego a todas sus pantallas. Revisar la selección de salas cuando exista, el selector Televisión, Jugador y Jugador anfitrión, el perfil, las esperas, las reglas, la partida y los resultados en cada dispositivo en que aparezcan. Incluir recuperación, confirmaciones, estados de conexión y pantallas adicionales de la mecánica. Usar una paleta, una jerarquía y recursos coherentes con el tema en todas ellas.
- [ ] Generar e integrar las tres imágenes tematizadas del selector de dispositivo. Representar la pantalla compartida en **Televisión**, el móvil en **Jugador** y el móvil con un distintivo de ajustes en **Jugador anfitrión**. Guardar los archivos finales en `public/assets/` y actualizar las referencias del selector.
- [ ] Generar e integrar una imagen de portada o logotipo con la identidad del juego para su tarjeta en el Game Center. Guardar una portada autónoma en `public/assets/` y registrar su nombre en `coverFile` en `server/games.json`. Preparar también el icono propio, legible a tamaño pequeño, y actualizar su referencia en la página del juego.
- [ ] Generar e integrar las imágenes que requieran las demás pantallas, como fondos, ilustraciones de espera, elementos del tablero o imágenes de resultados. Una imagen propia ya terminada puede servir en varias pantallas si encaja y se lee bien. Si se eligieron avatares propios, sustituir los provisionales por el conjunto del juego. Conservar los avatares reutilizados con autorización según la decisión registrada.
- [ ] Guardar los originales y documentar su procedencia en `art/README.md`. Servir versiones ligeras desde `public/assets/`, con archivos propios del juego. Mantener las rutas y formatos compatibles con las pantallas que los consumen.

## Verificación

- [ ] Recorrer todas las pantallas en TV y móvil según las orientaciones del juego. Comprobar la tarjeta del catálogo, las tres ilustraciones del selector, la carga de los archivos rasterizados, su recorte y la legibilidad de textos y controles. Registrar los tamaños y estados probados en `docs/verification.md`. Anotar qué pantallas no aplican a este juego.
