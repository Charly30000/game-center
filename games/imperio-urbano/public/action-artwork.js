export const actionTitles={
  buy:'Compra de propiedad',build:'Construcción',sell:'Venta de construcciones',mortgage:'Hipoteca',redeem:'Cancelación de hipoteca',
  jail:'Casa de Guardia',release:'Salida de custodia',bankrupt:'Bancarrota',card:'Carta de la ciudad',
  trade:'Trato cerrado','trade-open':'Propuesta de trato','trade-counter':'Contraoferta',
  'trade-reject':'Trato rechazado','trade-cancel':'Propuesta retirada','trade-expire':'Propuesta caducada',
  'auto-liquidate':'Fondos reunidos automáticamente',
};

const art = {
  buy:'compra', sell:'venta', mortgage:'hipoteca', redeem:'rescate', build:'obras',
  trade:'trato', 'trade-open':'trato', 'trade-counter':'trato','trade-reject':'trato',
  'trade-expire':'trato','trade-cancel':'trato', auction:'subasta', bid:'subasta',
  payment:'pago', cash:'cobro', bankrupt:'bancarrota',card:'cartas',
};
const city='./assets/city/';
export function actionArtwork(type,tile){
  if(art[type])return './assets/acciones/'+art[type]+'.webp';
  if(type==='win')return './assets/identidad/victoria.webp';
  if(type==='jail'||type==='release')return city+'tiles/10.webp';
  if(Number.isInteger(tile))return city+'tiles/'+tile+'.webp';
  if(type==='roll'||type==='utility-roll')return './assets/acciones/dados.webp';
  if(type==='start'||type==='order'||type==='turn')return city+'overview.webp';
  return '';
}
