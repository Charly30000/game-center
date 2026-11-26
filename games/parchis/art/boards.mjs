import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import sharp from 'sharp';
import {boardLayout} from '../public/board-layout.js';
import {themes} from '../public/board-assets.js';
import {cellAt,goal,safeCell} from '../domain/engine.mjs';
const assets=new URL('../public/assets/',import.meta.url);
export async function prepareBoards(){
  await mkdir(new URL('maps/',assets),{recursive:true});await mkdir(new URL('backgrounds/',assets),{recursive:true});
  // Retire the generated combinations, confined to this game's former output directory.
  await rm(new URL('boards/',assets),{recursive:true,force:true});
  for(const theme of themes){
    await writeFile(new URL(`backgrounds/${theme.id}.webp`,assets),await sharp(await readFile(new URL(`boards/${theme.id}.png`,import.meta.url))).resize(1440,1440).webp({quality:80}).toBuffer());
  }
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false]){
    const settings={board,pieces:8,counterclockwise},layout=boardLayout(settings),model={settings};
    const routes=Array.from({length:board},(_,seat)=>({seat,cells:Array.from({length:goal(model)+1},(_,step)=>cellAt(model,{seat,index:0},step))}));
    const homeLayouts=Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,Object.fromEntries([...boardLayout({...settings,pieces:i+1}).points].filter(([id])=>id.startsWith('h')))]));
    const map={version:2,board,counterclockwise,width:1000,height:1000,points:Object.fromEntries(layout.points),homeLayouts,cells:layout.cells,homes:layout.homes,goals:layout.goals,routes};
    for(const route of routes)for(const id of route.cells)if(!map.points[id])throw new Error(`Casilla sin mapa: ${id}`);
    for(const cell of layout.cells.filter(c=>!c.lane))if(cell.safe!==safeCell(cell.id,model))throw new Error('Seguro incoherente');
    await writeFile(new URL(`maps/${board}-${counterclockwise?'ccw':'cw'}.json`,assets),JSON.stringify(map));
  }
}
