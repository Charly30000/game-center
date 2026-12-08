import {BOARD} from './board-data.js';
import {escape,makeRenderer,money,playerById} from './mobile-format.js';
import {titleCard} from './title-cards.js';

export function auctionStatus(game,auction){
  const leader=playerById(game,auction.leader);
  return leader?`${leader.name} ofrece ${money(auction.bid)}.`:'Todavía no hay pujas.';
}

export function auctionTurnStatus(game,auction,viewer){
  const bidder=playerById(game,auction.turnId);
  if(!bidder)return '';
  return bidder.id===viewer?'Te toca pujar o retirarte.':`Turno de puja de ${bidder.name}.`;
}

export function mountAuctionPresentation(host,{openDialog,renderControls=()=>'',onClose=()=>{}}){
  const dialog=document.createElement('dialog');
  dialog.className='iu-auction-dialog';
  dialog.setAttribute('aria-labelledby','iu-auction-heading');
  dialog.innerHTML=`<button type="button" class="iu-close-auction" aria-label="Cerrar subasta" autofocus><span class="ui-icon" data-icon="close" aria-hidden="true"></span></button><div class="iu-auction-body"></div>`;
  dialog.firstElementChild.addEventListener('click',dismiss);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dismiss();});
  dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  dialog.addEventListener('close',onClose);
  const body=dialog.lastElementChild,render=makeRenderer(body);
  host.append(dialog);
  let game,options,seen,notifiedTurn=false;

  function show(){
    if(dialog.open||!options?.canOpen||!options.auction)return;
    body.scrollTop=0;
    openDialog(dialog);
  }

  function dismiss(){
    if(!dialog.open)return false;
    dialog.close();
    return true;
  }

  function paint(){
    const auction=options.auction;
    if(!auction){seen=null;notifiedTurn=false;dialog.close();return;}
    const tile=BOARD[auction.tile];
    const viewer=options.own?.id;
    const ownTurn=viewer===auction.turnId;
    if(!ownTurn)notifiedTurn=false;
    render(`<h2 id="iu-auction-heading">Subasta abierta</h2><div class="iu-auction-layout">${titleCard(game,tile,{compact:false})}<div><p>${escape(auctionStatus(game,auction))}</p><p role="status"><strong>${escape(auctionTurnStatus(game,auction,viewer))}</strong></p>${renderControls(auction,options)}</div></div>`);
    if(options.canOpen&&(tile.id!==seen||ownTurn&&!notifiedTurn)){
      seen=tile.id;notifiedTurn=ownTurn;show();
    }
  }

  return {
    get open(){return dialog.open;},
    update(next,nextOptions){
      game=next;options=nextOptions;
      paint();
    },
    show,
    dismiss,
    dispose(){dialog.remove();},
  };
}
