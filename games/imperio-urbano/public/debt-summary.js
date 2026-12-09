import {BOARD} from './board-data.js';
import {escape,money,rankLabel} from './mobile-format.js';
import {titleCard} from './title-cards.js';

export function debtSummary(game,{sold,mortgaged,gained,cashAfter,required,purpose='debt',tile},{preview=false}={}){
  const entries=operations=>operations.map(({tile,amount,from,to})=>`<li>
    ${titleCard(game,BOARD[tile])}
    <div class="iu-debt-operation">${from===undefined?'':`<small>${rankLabel(from)} → ${rankLabel(to)}</small>`}<b>${money(amount)}</b></div>
  </li>`).join('');
  const sales=entries(sold);
  const mortgages=entries(mortgaged);
  const shortage=required-cashAfter;
  const target=purpose==='purchase'?`Compra de ${BOARD[tile].name}`:purpose==='jail'?'Fianza de la guardia':'Deuda pendiente';
  return `<div class="iu-liquidation-details iu-debt-summary">
    <dl><dt>${escape(target)}</dt><dd>${money(required)}</dd>
    <dt>${preview?'Ingreso previsto':'Dinero obtenido'}</dt><dd>${money(gained)}</dd>
    <dt>${preview?'Saldo tras confirmar':'Saldo tras la operación'}</dt><dd>${money(cashAfter)}</dd></dl>
    ${sales?`<h4>${preview?'Construcciones que se venderán':'Construcciones vendidas'}</h4><ul class="iu-deed-grid iu-liquidation-titles">${sales}</ul>`:''}
    ${mortgages?`<h4>${preview?'Títulos que se hipotecarán':'Títulos hipotecados'}</h4><ul class="iu-deed-grid iu-liquidation-titles">${mortgages}</ul>`:''}
    ${preview&&shortage>0?`<p role="status">Aún faltarían ${money(shortage)} para cubrir el importe.</p>`:''}
  </div>`;
}
