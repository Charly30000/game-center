import {BOARD} from './board-data.js';
import {escape,makeRenderer,money,playerById,tokenColor,tokenPhoto} from './mobile-format.js';
import {titleCard} from './title-cards.js';

function auctionPlayerCard(player,kind,label,amount){
  return `<div class="iu-auction-person iu-auction-${kind}" style="--owner:${tokenColor(player)}">
    ${tokenPhoto(player,48)}<div><small>${label}</small><strong>${escape(player.name)}</strong>${amount!=null?`<span class="iu-auction-amount">${money(amount)}</span>`:''}</div>
  </div>`;
}

export function auctionLeaderCard(game,auction){
  const leader=playerById(game,auction.leader);
  return leader?auctionPlayerCard(leader,'leader','Mejor puja',auction.bid):'<p>Todavía no hay pujas.</p>';
}

export function auctionBidderCard(game,auction,viewer){
  const bidder=playerById(game,auction.turnId);
  if(!bidder)return '';
  const label=bidder.id===viewer?'Te toca pujar o retirarte.':'Turno de puja';
  return auctionPlayerCard(bidder,'bidder',label);
}

export function auctionWinnerCard(game,event){
  const winner=playerById(game,event.actor);
  return winner?auctionPlayerCard(winner,'winner','Ganador de la subasta',event.amount):'';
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
    render(`<h2 id="iu-auction-heading">Subasta abierta</h2><div class="iu-auction-layout">${titleCard(game,tile,{compact:false})}<div><div class="iu-auction-people" role="status" aria-atomic="true">${auctionLeaderCard(game,auction)}${auctionBidderCard(game,auction,viewer)}</div>${renderControls(auction,options)}</div></div>`);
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
