import {BOARD} from '../public/board-data.js';

export function cardInstruction(deck,card){
  const {effect,value,collectStart}=card;
  const crossing=collectStart?' Cobra 200 ¤ si cruzas o alcanzas la salida.':' No cobras por pasar por la salida.';
  switch(effect){
    case 'goto': return 'Avanza hasta '+BOARD[value].name+'.'+crossing;
    case 'back': return 'Retrocede '+value+' casillas y resuelve la casilla en la que caigas.'+crossing;
    case 'station': return 'Avanza a la próxima estación. Si es de un rival y está libre de hipoteca, paga el doble del alquiler.'+crossing;
    case 'utility': return 'Avanza al próximo servicio. Si es de un rival y está libre de hipoteca, lanza dos dados y paga diez veces su suma.'+crossing;
    case 'jail': return 'Ve directamente a la Casa de Guardia. No cobras por pasar por la salida.';
    case 'cash': return value>0?'Cobra '+value+' ¤ de la banca.':'Paga '+Math.abs(value)+' ¤ a la banca.';
    case 'repair': return 'Paga '+value[0]+' ¤ por cada casa y '+value[1]+' ¤ por cada hotel.';
    case 'take-each': return 'Cobra '+value+' ¤ de cada rival.';
    case 'give-each': return 'Paga '+value+' ¤ a cada rival.';
    case 'keep': return 'Conserva este salvoconducto. Puedes usarlo para salir de la Casa de Guardia o incluirlo en un trato.';
    default: throw new Error('Efecto de carta desconocido en '+deck);
  }
}

function card(id, name, effect, value, collectStart=false) { return {id,name,effect,value,collectStart}; }
const news = [
  ['gate','Inauguración en la Puerta del Alba','goto',0,true],
  ['foundry','Entrega en la Fundición Real','goto',24,true],
  ['stage','Estreno en la Plaza del Telón','goto',11,true],
  ['sky','Recepción en la Cúpula Estelar','goto',39,true],
  ['south','Billete para la Estación del Sur','goto',5,true],
  ['tram','Tranvía de enlace','station',null,true],
  ['express','Último tren de la tarde','station',null,true],
  ['lights','Inspección de suministros','utility',null,true],
  ['steps','Desvío por obras: retrocede tres casillas','back',3],
  ['bond','Dividendo del tranvía','cash',50],
  ['pass','Salvoconducto de la redacción','keep'],
  ['guard','Orden de la Casa de Guardia','jail'],
  ['repair','Reforma de fachadas','repair',[25,100]],
  ['fine','Multa de estacionamiento','cash',-15],
  ['banquet','Invita al consejo vecinal','give-each',50],
  ['prize','Premio de arquitectura','cash',150],
];
const neighborhood = [
  ['gate','Desfile hasta la Puerta del Alba','goto',0,true],
  ['rebate','Devolución del impuesto local','cash',200],
  ['clinic','Consulta en la policlínica','cash',-50],
  ['fair','Beneficios de la feria','cash',50],
  ['pass','Salvoconducto del vecindario','keep'],
  ['guard','Citación de la Casa de Guardia','jail'],
  ['club','Cobro del club de ahorro','cash',100],
  ['refund','Abono del transporte','cash',20],
  ['birthday','Regalo de cada vecino','take-each',10],
  ['policy','Vence tu póliza de ahorro','cash',100],
  ['hospital','Factura del hospital','cash',-100],
  ['school','Material para la escuela','cash',-50],
  ['consult','Honorarios de asesoría','cash',25],
  ['repair','Renovación de aceras','repair',[40,115]],
  ['garden','Segundo premio de jardines','cash',10],
  ['legacy','Legado de tu familia','cash',100],
];
export const DECKS = Object.fromEntries([['chance',news],['chest',neighborhood]].map(([deck,rows]) =>
  [deck,rows.map(([id,name,effect,value,collectStart]) => card(deck+'-'+id,name,effect,value,collectStart))]));
export const CARDS = Object.fromEntries(Object.values(DECKS).flat().map(c => [c.id,c]));
