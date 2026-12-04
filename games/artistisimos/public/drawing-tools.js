export const colors = Object.freeze([
  ['#16161c', 'Negro'], ['#656875', 'Gris'], ['#905438', 'Marrón'],
  ['#da304d', 'Rojo'], ['#ec781d', 'Naranja'], ['#ffcc39', 'Amarillo'],
  ['#299b58', 'Verde'], ['#08a5ad', 'Turquesa'], ['#3368dc', 'Azul'],
  ['#7845c4', 'Morado'], ['#e75c9e', 'Rosa'],
]);

export const widths = Object.freeze([3, 7, 14]);
export const board = Object.freeze({coordinateLimit: 1000, batchSize: 16});
export const boardFormats = Object.freeze({
  portrait: Object.freeze({width: 600, height: 800}),
  standard: Object.freeze({width: 800, height: 600}),
  wide: Object.freeze({width: 960, height: 540}),
});

export function bestBoardFormat(width, height) {
  const aspect = width / height;
  return aspect < 1 ? 'portrait' : aspect >= 1.55 ? 'wide' : 'standard';
}
