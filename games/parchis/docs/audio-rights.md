# Investigación de los sonidos de la aplicación de referencia

**Nota del 26/11/2026:** la selección actual utiliza archivos CC0 de Aidan_Walker, Wuzzy, cynicmusic y Cal McEachern; se han retirado los de Kenney. No se copian audios del APK y las fanfarrias reutilizadas se guardan como copias independientes de otros juegos. [Selección, licencias y reproducción actuales](audio.md). El informe siguiente conserva la investigación histórica del 23/11; su estado «pendiente» se refiere a esa fecha.

Revisión: 23 de noviembre de 2026. Alcance: copia local de Parchís 3.7.8, paquete `com.AlexCM.Parchis`, de Àlex C.M. Este informe no concede una licencia.

## Resultado

**No se ha acreditado permiso para incorporar ninguno de los 16 audios al GameCenter.** No significa que hayamos demostrado que todos sean exclusivos del desarrollador: su procedencia individual sigue sin identificar. Hasta obtener evidencia, no copiarlos al juego, a sus recursos públicos, a Git ni a la imagen Docker. Tampoco se han implementado sonidos sustitutivos en esta fase, conforme al encargo.

## Evidencia local

La carpeta `../update_parchis/android/` contiene recursos y smali recuperados de un APK mediante Apktool; no es un proyecto original publicado con licencia abierta. Así lo documenta `ACTUALIZACION.txt` del proyecto de referencia.

Se ha leído el APK local y comprobado que los 16 OGG de `android/res/raw/` son idénticos, byte por byte, a sus correspondientes archivos dentro del APK. Las copias de `android/build/apk/` son salidas de construcción, no fuentes adicionales de licencia.

SHA-256 del APK local: `942df5c1d3df3f99ab441cdcc8f0a1b99543443f849010b416d0d55f361288e8`. No se ha descargado otro APK ni se afirma identidad binaria con los alojados en terceros.

Se han inspeccionado los comentarios Vorbis de los 16 archivos: todos tienen cero comentarios y el campo vendor `Xiph.Org libVorbis I 20070622`. Ese campo identifica el codificador, no al creador del sonido, su fecha de grabación ni una licencia del contenido. La licencia del códec OGG/Vorbis tampoco autoriza los audios.

| Archivo | Bytes | Uso sugerido por el nombre, pendiente de escucha |
| --- | ---: | --- |
| button.ogg | 9550 | Botón |
| button1.ogg | 7141 | Variante de botón |
| button2.ogg | 7304 | Variante de botón |
| buttonmenus.ogg | 5815 | Menús |
| errsound.ogg | 10572 | Error |
| juggana.ogg | 95637 | Victoria |
| juggoal.ogg | 15446 | Llegada a meta |
| juglematan.ogg | 44900 | Captura sufrida |
| jugmataficha.ogg | 16925 | Captura realizada |
| luz.ogg | 10656 | Efecto de interfaz |
| max.ogg | 6762 | Valor máximo |
| min.ogg | 6590 | Valor mínimo |
| mueveficha.ogg | 7027 | Movimiento |
| pageflip.ogg | 10923 | Cambio de página |
| pasaturno.ogg | 6365 | Cambio de turno |
| tiradado1.ogg | 17279 | Lanzamiento |

No se ha escuchado ni realizado identificación acústica de los efectos. Los nombres no permiten atribuir autoría. La búsqueda de archivos LICENSE/COPYING/NOTICE y referencias a licencias, créditos, Freesound, SoundBible y Creative Commons en los recursos de la aplicación y su paquete smali no ha localizado una autorización aplicable a estos audios. No se han confundido las licencias de bibliotecas Android con las del contenido.

En `android/smali/com/AlexCM/Parchis/Main$5.smali:134` aparece `alex.parchis@gmail.com`, utilizado por la acción de contacto de la aplicación. Es una vía histórica; no se ha comprobado que siga operativa ni que quien la atienda controle todos los derechos. No se ha enviado ningún mensaje.

## Comprobación pública

[AppBrain](https://www.appbrain.com/app/parch%C3%ADs/com.AlexCM.Parchis) identifica autor, paquete y versión; informa de una última actualización el 9/11/2018 y retirada de Google Play el 6/1/2024. Son datos de un agregador, no un anuncio oficial de abandono.

[Uptodown](https://parchis.uptodown.com/android) clasifica la aplicación como propietaria y gratuita. Esa ficha no contiene una licencia independiente para los sonidos. Las búsquedas por paquete, autor y correo, combinadas con sonidos/licencia/sound/license, no han localizado una cesión pública aplicable. Una búsqueda sin resultados no demuestra que tal documento nunca haya existido.

## Marco de España

La retirada de una tienda no extingue derechos. Una grabación de ruidos también puede ser un fonograma; su productor controla la reproducción. Puede haber además derechos de composición e interpretación. Los plazos no se cuentan desde la última actualización: el artículo 119 contempla 50 años desde grabación y, en los supuestos previstos, 70 desde publicación o comunicación lícitas. No conocemos esos datos para estos archivos. La copia privada tiene requisitos y exclusiones; no acredita permiso para integrar sonidos en un juego nuevo ni distribuirlo. Estudiar un programa tampoco equivale a licenciar sus recursos. Véanse [LPI, artículos 31, 99–100 y 114–119](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930).

Dar crédito, cambiar volumen, recortar o convertir el archivo no sustituye una licencia. La [OMPI](https://www.wipo.int/en/web/copyright/faq-copyright) explica la necesidad de permiso o una excepción aplicable para usar obras ajenas; que estén accesibles en Internet no las convierte en dominio público.

## Qué permitiría reutilizarlos

Obtener del titular una autorización escrita que identifique cada archivo y permita incorporarlo a este juego, reproducirlo, adaptarlo y distribuirlo con el código y los contenedores, incluyendo el alcance territorial, duración, usos permitidos y atribución. Preguntar expresamente si son creaciones propias o sonidos de terceros: el desarrollador no puede conceder derechos que no tenga. Si proceden de un banco, localizar la ficha original y su licencia/versionado aplicables y verificar que corresponden al audio concreto. Conservar permiso, procedencia y huella del archivo junto al inventario del juego.

La falta de respuesta no constituye permiso. Este informe sirve para decidir sobre la integración con la evidencia disponible; no resuelve la titularidad individual de las grabaciones.

## Alternativas verificadas para una fase posterior

| Fuente original | Licencia publicada | Aplicación posible |
| --- | --- | --- |
| [Kenney · Casino Audio](https://kenney.nl/assets/casino-audio) | CC0; 50 archivos anunciados | Dados y fichas |
| [Kenney · Interface Sounds](https://kenney.nl/assets/interface-sounds) | CC0; 100 archivos anunciados | Botones y avisos |
| [Kenney · Music Jingles](https://kenney.nl/assets/music-jingles) | CC0; 85 archivos anunciados | Meta y victoria |

Las páginas originales se han consultado; no se han descargado ni escuchado los paquetes ni se han elegido efectos concretos. No son evidencia del origen de los sonidos de la app.

[CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.es) permite reutilización y adaptación incluso comercial, dentro de su alcance. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es) es otra posibilidad, cumpliendo atribución, enlace de licencia e indicación de cambios. [Freesound](https://freesound.org/help/faq/?fend=ng) tiene licencias diferentes por archivo: no se puede tratar toda la plataforma como CC0. Para esta implementación se recomienda crear efectos propios o escoger CC0 con procedencia documentada, conservando siempre la licencia descargada.

## Comprobaciones realizadas

Solo lectura del proyecto de referencia, inventario, hash SHA-256, comparación con el ZIP/APK original, lectura binaria de comentarios Vorbis y consulta de las fuentes enlazadas. Sin Flutter, instalaciones, reproducción de audio, reinicios, envío de mensajes ni copia de audio al GameCenter. La implementación y la selección sonora siguen pendientes.
