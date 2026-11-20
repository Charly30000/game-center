import {gameDocumentation} from './game-documentation.mjs';
import {readFile,writeFile,readdir,mkdir,lstat,realpath,rename,rm,open} from 'node:fs/promises';
import {resolve,join,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {registeredGames} from '../server/catalog-registry.mjs';
const templateRoot=fileURLToPath(new URL('../templates/game/',import.meta.url));
const exists=async path=>{try{await lstat(path);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}};
const xml=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
export function validateOptions(options){
  const {id,name,rooms,avatars}=options;
  if(typeof id!=='string'||!/^[a-z]+(?:-[a-z]+)*$/.test(id)||id.length>40)throw new Error('El identificador debe tener letras minúsculas y guiones, máximo 40 caracteres.');
  if(typeof name!=='string'||[...name.trim()].length<3||name.length>80||/[\p{C}]/u.test(name))throw new Error('El nombre del juego debe tener entre 3 y 80 caracteres válidos.');
  if(typeof rooms!=='boolean')throw new Error('Debes decidir explícitamente si habrá salas: --rooms yes/no.');
  if(typeof avatars!=='string'||!(avatars==='own'||/^[a-z]+(?:-[a-z]+)*$/.test(avatars)))throw new Error('Debes elegir --avatars own o el identificador del juego cuyos avatares autorizas copiar.');
  const minPlayers=Number(options.minPlayers??1),maxPlayers=Number(options.maxPlayers??40),orientation=options.orientation??'landscape';
  if(!Number.isInteger(minPlayers)||!Number.isInteger(maxPlayers)||minPlayers<1||maxPlayers<minPlayers||maxPlayers>40)throw new Error('Los límites deben ser enteros entre 1 y 40, con mínimo ≤ máximo.');
  if(!['portrait','landscape'].includes(orientation))throw new Error('La orientación debe ser portrait o landscape.');
  return {id,title:name.trim(),rooms,avatarSource:avatars,minPlayers,maxPlayers,orientation};
}
async function readTemplates(path=templateRoot,prefix=''){
  const files=[];
  for(const entry of await readdir(path,{withFileTypes:true})){
    if(entry.isSymbolicLink())throw new Error('La plantilla no puede contener enlaces simbólicos.');
    const name=prefix+entry.name;
    if(entry.isDirectory())files.push(...await readTemplates(join(path,entry.name),name+'/'));
    else if(entry.isFile())files.push({path:name,bytes:await readFile(join(path,entry.name))});
  }
  return files;
}
function svg(body,width=360,height=230){return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>\n`;}
export async function avatarFiles(root,config){
  if(config.avatarSource==='own')return Array.from({length:8},(_,i)=>({path:`public/assets/avatars/${i}.svg`,bytes:Buffer.from(svg(`<rect width="96" height="96" rx="24" fill="hsl(${(i*43+config.hue)%360} 55% 80%)"/><circle cx="48" cy="48" r="28" fill="#fff8e9"/><circle cx="38" cy="44" r="3" fill="#18324b"/><circle cx="58" cy="44" r="3" fill="#18324b"/><path d="M36 57 Q48 ${66+i%3*2} 60 57" fill="none" stroke="#18324b" stroke-width="3" stroke-linecap="round"/>`,96,96))}));
  const folder=join(root,'games',config.avatarSource,'public','assets','avatars');
  if(resolve(await realpath(folder))!==resolve(folder))throw new Error('No se copian avatares desde carpetas enlazadas.');
  const entries=(await readdir(folder,{withFileTypes:true})).filter(entry=>/\.(svg|webp|png|jpe?g)$/i.test(entry.name)).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
  if(!entries.length||entries.length>40)throw new Error('La carpeta de origen debe contener entre 1 y 40 avatares.');
  const files=[];let total=0;
  for(const [index,entry]of entries.entries()){
    if(!entry.isFile()||entry.isSymbolicLink())throw new Error('Solo se copian archivos de avatar normales.');
    if(total+(await lstat(join(folder,entry.name))).size>16*1024*1024)throw new Error('Los avatares superan 16 MB. Optimízalos antes de copiarlos.');
    const bytes=await readFile(join(folder,entry.name));total+=bytes.length;
    if(total>16*1024*1024)throw new Error('Los avatares superan 16 MB. Optimízalos antes de copiarlos.');
    files.push({path:`public/assets/avatars/${index}${extname(entry.name).toLowerCase()}`,bytes});
  }
  return files;
}
export async function generateGame({root=process.cwd(),dryRun=false,...options}){
  root=await realpath(root);const c=validateOptions(options);c.hue=[...c.id].reduce((sum,char)=>sum+char.charCodeAt(0)*7,0)%360;
  for(const folder of ['games','server'])if((await lstat(join(root,folder))).isSymbolicLink())throw new Error('Las carpetas del proyecto no pueden ser enlaces simbólicos.');
  const registryPath=join(root,'server/games.json'),destination=join(root,'games',c.id);
  if(await exists(destination))throw new Error('Ya existe esa carpeta de juego. No se sobrescribe.');
  if((await lstat(registryPath)).isSymbolicLink())throw new Error('El registro no puede ser un enlace simbólico.');
  const original=await readFile(registryPath,'utf8'),entries=JSON.parse(original);registeredGames(entries);
  if(entries.some(entry=>entry.id===c.id))throw new Error('Ya existe ese identificador en el catálogo.');
  c.number=Math.max(0,...entries.map(entry=>entry.number))+1;
  const ports=new Set(entries.map(entry=>entry.port));c.port=3001;while(ports.has(c.port))c.port++;
  const avatars=await avatarFiles(root,c);c.avatars=avatars.map(file=>`/games/${c.id}/`+file.path.slice('public/'.length));
  const files=[...await readTemplates(),...avatars];
  const text=(path,value)=>files.push({path,bytes:Buffer.from(value)});
  text('game.json',JSON.stringify(c,null,2)+'\n');text('public/game-config.js',`export const config = Object.freeze(${JSON.stringify(c,null,2)});\n`);
  const background=`<rect width="360" height="230" rx="20" fill="hsl(${c.hue} 45% 25%)"/>`;
  text('public/assets/cover.svg',svg(background+`<circle cx="280" cy="70" r="85" fill="#ffffff18"/><path d="M135 50 L172 72 L172 116 L135 138 L98 116 L98 72 Z" fill="#ffffffdd"/><text x="24" y="185" fill="white" font-size="22" font-family="system-ui,sans-serif">${xml(c.title.slice(0,26))}</text><text x="24" y="211" fill="#ffffffbb" font-size="13" font-family="system-ui,sans-serif">TV + jugadores</text>`));
  text('public/assets/icon.svg',svg(`<rect width="96" height="96" rx="22" fill="hsl(${c.hue} 45% 25%)"/><path d="M48 14 L76 30 L76 64 L48 82 L20 64 L20 30 Z" fill="#fff"/>`,96,96));
  text('public/assets/tv.svg',svg('<rect x="12" y="16" width="136" height="84" rx="10" fill="#dcebf4" stroke="#18324b" stroke-width="6"/><path d="M60 104v14m40-14v14M45 122h70" stroke="#18324b" stroke-width="6"/>',160,140));
  text('public/assets/player.svg',svg('<rect x="47" y="10" width="66" height="120" rx="12" fill="#dcebf4" stroke="#18324b" stroke-width="6"/><circle cx="80" cy="56" r="15" fill="#007a86"/><path d="M60 94q20-24 40 0" fill="#007a86"/><circle cx="80" cy="117" r="3" fill="#18324b"/>',160,140));
  for(const [path,value]of Object.entries(gameDocumentation(c)))text(path,value);
  const entry={number:c.number,id:c.id,title:c.title,port:c.port,minPlayers:c.minPlayers,maxPlayers:c.maxPlayers};
  registeredGames([...entries,entry]);
  if(dryRun)return {config:c,entry,directory:destination,files:files.map(file=>file.path),dryRun:true};
  const lock=await open(join(root,'.game-create.lock'),'wx').catch(()=>{throw new Error('Ya hay otra creación en curso (.game-create.lock).');});
  const stage=join(root,`.game-template-${randomUUID()}`),registryTemp=join(root,'server',`.games-${randomUUID()}.json`);
  let moved=false,committed=false;
  try{
    if(await exists(destination))throw new Error('El destino apareció mientras se preparaba la plantilla.');
    if(await readFile(registryPath,'utf8')!==original)throw new Error('El catálogo cambió; vuelve a intentarlo.');
    await mkdir(stage);
    for(const file of files){const path=join(stage,file.path);await mkdir(dirname(path),{recursive:true});await writeFile(path,file.bytes,{flag:'wx'});}
    await writeFile(registryTemp,JSON.stringify([...entries,entry],null,2)+'\n',{flag:'wx'});
    await rename(stage,destination);moved=true;
    if(await readFile(registryPath,'utf8')!==original)throw new Error('El catálogo cambió; se cancela la creación.');
    await rename(registryTemp,registryPath);committed=true;
    return {config:c,entry,directory:destination,files:files.map(file=>file.path),dryRun:false};
  }finally{
    await lock.close();
    if(!committed&&moved)await rm(destination,{recursive:true,force:true});
    await rm(stage,{recursive:true,force:true});await rm(registryTemp,{force:true});await rm(join(root,'.game-create.lock'),{force:true});
  }
}
