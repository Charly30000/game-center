export const resultGames=['bingo','domino','four-colors','parchis','template'];
export const resultLimits={bingo:40,domino:8,'four-colors':10,parchis:6,template:40};

export function resultState(id,{count=3,role='tv',winners=['p0'],effects=false}={}){
  const players=Array.from({length:count},(_,i)=>({id:`p${i}`,name:`Participante ${i+1}`,avatar:0,ready:true,playing:true,online:i===0,bot:id!=='bingo'&&id!=='template'&&i===count-1,wins:winners.includes(`p${i}`)?1:0,score:i===0?5:0,team:i%2+1}));
  const spectator={id:'spectator',name:'Espectador anterior',avatar:0,ready:true,playing:false,online:true,wins:20,score:900};
  const result={winners,scores:Object.fromEntries(players.map(p=>[p.id,p.score])),totals:players.map(p=>({id:p.id,pips:0})),reason:'blocked',points:1};
  const state={role,phase:'results',room:{id:'one',name:'Sala 1'},players:[...players,spectator],me:role==='tv'?null:players[role==='winner'?0:count-1],settings:{effects,teams:false,board:6},startAvailability:{allowed:true},result,winners,game:{seats:players,scores:result.scores,result,rankings:players.map(p=>p.id)}};
  if(role==='winner')state.role='player';
  return state;
}

export const resultConfig={title:'Prueba de resultados',avatars:['./assets/avatars/0.webp'],rooms:false};
