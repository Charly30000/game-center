# Sonidos de Dominó

El altavoz de la cabecera activa o silencia únicamente ese dispositivo. Se desbloquea Web Audio al tocar o utilizar el teclado; si el navegador lo impide, el altavoz permite intentarlo de nuevo. El juego no depende del audio ni del ajuste de modelos 3D.

La TV reproduce reparto, colocación, robo y pase. Celebra a los ganadores humanos; si gana únicamente el rival automático, reproduce derrota. El móvil reproduce selección, robo y colocación propios y un aviso al recibir el turno. Al terminar, cada participante recibe victoria o derrota según los ganadores del servidor; los empates cuentan como victoria y los espectadores permanecen en silencio. La victoria de móvil es una confirmación breve y la de TV una fanfarria; la derrota móvil usa el jingle con tono más grave y menor volumen.

`audio-cues.js` decide las señales por rol, identidad, revisión y resultado. `domino-audio.js` carga y decodifica los WAV bajo demanda, mantiene silencio local y cancela fuentes y cargas pendientes al salir, revocarse la sesión, perder conexión, ocultar la pestaña o cambiar de partida. Los estados duplicados no repiten eventos ni interrumpen la fanfarria. Desbloquear el audio en resultados permite escucharlo una vez; volver a activar un resultado ya escuchado no lo repite. No se retransmiten sonidos ni se descargan recursos externos durante la partida.

Los recursos CC0 y sus licencias son copias locales independientes de los archivos abiertos ya disponibles en el repositorio. No se importa código ni se accede a archivos de Bingo en ejecución. Autoría, fuentes y transformaciones se detallan en [créditos](../public/assets/audio/CREDITS.md), junto al manifiesto SHA-256. Los fallos de reproducción no bloquean los controles.
