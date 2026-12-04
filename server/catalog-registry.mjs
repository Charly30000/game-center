// Registro local explícito; nunca ejecutar comandos proporcionados por un navegador.
export function registeredGames(entries) {
  if (!Array.isArray(entries)) throw new Error('El registro de juegos debe ser una lista.');
  const ids = new Set(), numbers = new Set();
  return entries.map(entry => {
    const {id,title,number} = entry;
    if (!Number.isSafeInteger(number) || number < 1 || numbers.has(number)) throw new Error('Número de juego inválido o repetido.');
    if (!/^[a-z]+(?:-[a-z]+)*$/.test(id) || id.length > 40 || ids.has(id)) throw new Error('Identificador de juego inválido o repetido.');
    if (typeof title !== 'string' || title.trim().length < 3 || title.length > 80) throw new Error('Nombre de juego inválido.');
    if (!Number.isInteger(entry.minPlayers) || !Number.isInteger(entry.maxPlayers) || entry.minPlayers < 1 || entry.maxPlayers > 40 || entry.maxPlayers < entry.minPlayers) throw new Error('Límites de jugadores inválidos.');
    const coverFile = entry.coverFile ?? 'cover.svg';
    if (typeof coverFile !== 'string' || !/^[a-z0-9-]+\.(?:svg|webp|jpg|png)$/.test(coverFile)) throw new Error('Archivo de portada inválido.');
    ids.add(id); numbers.add(number);
    return Object.freeze({number,id,title,subtitle:entry.subtitle ?? 'Juega en compañía',players:`${entry.minPlayers}–${entry.maxPlayers} jugadores`,badge:entry.badge ?? 'En familia',cover:`/games/${id}/assets/${coverFile}`,icon:`/games/${id}/assets/icon.svg`,entrypoint:`games/${id}/server.mjs`});
  }).sort((a,b)=>a.number-b.number);
}
