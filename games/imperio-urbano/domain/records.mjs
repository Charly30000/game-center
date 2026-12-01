export const playerById = (s,id) => s.players.find(p => p.id === id);
export function record(s,type,text,fields={}) {
  const entry={seq:++s.seq,type,text,...fields};
  s.events.push(entry);
  if (s.events.length > 32) s.events.shift();
  return entry;
}
function balance(s,p,amount,text) {
  p.cash+=amount;
  p.ledger.push({seq:s.seq,text,amount});
  if (p.ledger.length > 32) p.ledger.shift();
  s.bank.flow-=amount;
}
export function transfer(s,payer,recipient,amount,reason,fields={}){
  if(!amount)return;
  record(s,'transfer',(payer?.name??'La banca')+' paga '+amount+' ¤ a '+(recipient?.name??'la banca')+'.',{
    payer:payer?.id??null,recipient:recipient?.id??null,actor:(payer??recipient).id,amount,reason,...fields,
  });
  if(payer)balance(s,payer,-amount,reason);
  if(recipient)balance(s,recipient,amount,reason);
}
