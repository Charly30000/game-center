import {escape} from './views.js';

// Shared by preparation and play, with a full accessible name and a compact visible label.
export function homeNameOptions(home,board,active=false){
  if(board===6&&Math.abs(home.y-500)<1)return {x:home.x>500?950:50,y:500,maxWidth:96,fontSize:22,maxLines:2,active};
  return {x:home.x,y:home.y+(home.y<500?-1:1)*(home.radius+29),active};
}

export function playerNameLabel(name,{x,y,maxWidth=252,fontSize=28,maxLines=1,active=false}={}){
  const characters=[...String(name)];
  const units=char=>{
    if(/[MW@#%]/u.test(char)||char.codePointAt(0)>0x2ff)return 1;
    return /[ilI.,' ]/u.test(char) ? .35 : .72;
  };
  const measure=chars=>chars.reduce((sum,char)=>sum+units(char)*fontSize,0);
  const padding=maxLines>1?16:24,lines=[];
  for(let row=0;row<maxLines&&characters.length;row++){
    const line=[];
    while(characters.length&&measure([...line,characters[0]])+padding<=maxWidth)line.push(characters.shift());
    if(row===maxLines-1&&characters.length){while(line.length&&measure([...line,'…'])+padding>maxWidth)line.pop();line.push('…');}
    lines.push(line.join(''));
  }
  const width=Math.min(maxWidth,Math.max(fontSize*3,...lines.map(line=>measure([...line])+padding))),height=fontSize*1.1*lines.length+14;
  return `<g class="board-player-label ${active?'active-name-label':''}" pointer-events="none" aria-label="${escape(name)}"><title>${escape(name)}</title><rect x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="9"/>${lines.map((line,i)=>`<text x="${x}" y="${y+(i-(lines.length-1)/2)*fontSize*1.1+fontSize*.34}" text-anchor="middle" font-size="${fontSize}">${escape(line)}</text>`).join('')}</g>`;
}
