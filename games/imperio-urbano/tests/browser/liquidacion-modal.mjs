import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {ASSETS} from '../../domain/economy.mjs';
import {personalView,publicView} from '../../domain/presentation.mjs';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=(process.env.CAPTURES||'/captures')+'/liquidacion-modal';
await mkdir(output,{recursive:true});
const fixture=await openFixture();
const browser=await chromium.launch();
const {hub}=fixture;
const [room]=hub.rooms.values();

async function device(width,height,credentials){
  const page=await browser.newPage({viewport:{width,height}});
  page.setDefaultTimeout(5000);
  if(credentials)await page.addInitScript(({roomId,token})=>{
    localStorage.setItem('imperio-urbano.session.'+roomId,token);
  },{roomId:room.id,token:credentials.token});
  await page.goto(fixture.url+'?room='+room.id);
  if(!credentials)await page.locator('[data-role=tv]').click();
  await page.locator(credentials?'.iu-mobile':'.iu-tv').waitFor();
  return page;
}

async function verifyDialog(dialog){
  await dialog.waitFor();
  const layout=await dialog.evaluate(panel=>{
    const scroll=panel.querySelector('.iu-transfer-list')??panel;
    const heading=panel.querySelector('h2, h3');
    const buttons=[...panel.querySelectorAll('.iu-actions button')];
    const cards=[...scroll.querySelectorAll('.iu-debt-summary li')];
    const body=scroll.getBoundingClientRect();
    const bounds=panel.getBoundingClientRect();
    const contains=(outer,inner,axis)=>{
      const [a,b]=axis;
      return inner[a]>=outer[a]-1&&inner[b]<=outer[b]+1;
    };
    const vertical=['top','bottom'],horizontal=['left','right'];
    const visible=element=>{
      const rect=element.getBoundingClientRect();
      return contains(bounds,rect,vertical)&&contains(bounds,rect,horizontal);
    };
    scroll.scrollTop=0;
    const headerAtStart=visible(heading);
    const buttonsBelowFold=buttons.every(button=>button.getBoundingClientRect().top>=bounds.bottom-1);
    scroll.scrollTop=scroll.scrollHeight;
    const last=cards.at(-1)?.getBoundingClientRect();
    const layout={
      cards:cards.length,
      insideScreen:bounds.top>=-1&&bounds.left>=-1&&bounds.bottom<=innerHeight+1&&bounds.right<=innerWidth+1,
      insideModal:contains(bounds,body,vertical)&&contains(bounds,body,horizontal),
      horizontalOverflow:scroll.scrollWidth-scroll.clientWidth,
      cardsFit:cards.every(card=>{
        const row=card.getBoundingClientRect();
        return contains(body,row,horizontal)&&[...card.children].every(child=>{
          const item=child.getBoundingClientRect();
          return contains(row,item,horizontal)&&contains(row,item,vertical);
        });
      }),
      headerAtStart,
      controlsInPlace:buttons.length
        ? buttonsBelowFold&&buttons.every(button=>visible(button)&&button.getBoundingClientRect().top>=last?.bottom-1)
        : visible(heading),
      canReachEnd:scroll.scrollTop>0&&last?.bottom<=body.bottom+1&&last?.bottom>body.top,
    };
    scroll.scrollTop=0;
    return layout;
  });
  assert.deepEqual(layout,{
    cards:ASSETS.length,insideScreen:true,insideModal:true,horizontalOverflow:0,
    cardsFit:true,headerAtStart:true,controlsInPlace:true,canReachEnd:true,
  });
}

try{
  hub.connect('tv',{role:'tv',roomId:room.id});
  const players=['Marina','Nicolás'].map((name,index)=>{
    const id='jugador-'+index;
    const credentials=hub.connect(id,{role:'player',roomId:room.id});
    hub.action(id,'profile',{name,avatar:index});
    return credentials;
  });
  hub.action('tv','settings',{roundId:room.roundId,effects:false});
  hub.action('tv','start',{roundId:room.roundId});
  const {match}=room,s=match.engine;
  const [debtor,creditor]=s.players;
  debtor.cash=0;
  for(const {id} of ASSETS)s.deeds[id].owner=debtor.id;
  s.phase='debt';
  s.debt={debtor:debtor.id,creditor:creditor.id,amount:ASSETS.reduce((sum,tile)=>sum+tile.mortgage,0),label:'Alquiler'};
  s.payments=[s.debt];
  match.publicData=publicView(s);
  match.tvData={...match.publicData,events:s.events};
  match.privateData=Object.fromEntries(s.players.map(p=>[p.id,personalView(s,p)]));
  hub.emit(room.id);
  const forPlayer=id=>players.find(player=>player.playerId===id);
  const [a,b,tv]=await Promise.all([
    device(320,480,forPlayer(debtor.id)),
    device(568,320,forPlayer(creditor.id)),
    device(1280,720),
  ]);
  await a.getByRole('button',{name:'Reunir fondos automáticamente'}).click();
  const preview=a.getByRole('dialog',{name:'Confirmar liquidación automática'});
  for(const [width,height] of [[320,568],[568,320],[320,480]]){
    await a.setViewportSize({width,height});
    await verifyDialog(preview);
    await a.screenshot({path:output+`/presupuesto-${width}x${height}.png`});
  }
  await preview.getByRole('button',{name:'Confirmar',exact:true}).click();
  await Promise.all([a,b,tv].map(async page=>{
    const notice=page.getByRole('dialog',{name:'Liquidación automática de deuda'});
    await verifyDialog(notice);
    const {width,height}=page.viewportSize();
    await page.screenshot({path:output+`/aviso-${width}x${height}.png`});
    await notice.waitFor({state:'hidden'});
  }));
  assert(ASSETS.every(({id})=>s.deeds[id].mortgaged));
  console.log(`Presupuesto y aviso con ${ASSETS.length} títulos. Desplazamiento interior verificado en móviles y TV.`);
}finally{
  await browser.close();
  await fixture.close();
}
