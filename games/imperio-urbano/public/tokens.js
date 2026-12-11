// El orden fija el identificador de reserva y el retrato. El nombre identifica el modelo 3D.
const tokens = [
  ['Tranvía','#ed785d'], ['Velero','#4fb8d1'], ['Aeroplano','#eabb50'], ['Cámara','#a980d9'],
  ['Locomotora','#48a98c'], ['Cafetera','#da81ac'], ['Fonógrafo','#7795df'], ['Faro','#a5b95c'],
  ['Ancla','#5e91ae'], ['Grúa','#f1a24a'], ['Gaviota','#bb5e65'], ['Bicicleta','#6ec5ae'],
  ['Buzón','#ba75ad'], ['Reloj','#ce985f'], ['Campana','#ebcf80'], ['Farola','#677abd'],
  ['Maleta','#aa7f71'], ['Fuente','#64bbdd'], ['Quiosco','#77ae74'], ['Molino','#b499d4'],
];

export const TOKEN_NAMES = tokens.map(([name]) => name);
export const TOKEN_COLORS = tokens.map(([,color]) => color);
export const TOKEN_MODELS = TOKEN_NAMES.map(name => name.normalize('NFD')
  .replace(/\p{Diacritic}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
