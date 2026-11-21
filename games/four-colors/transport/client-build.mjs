import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Identifica el código de la imagen que atiende la partida, sin incluir datos ni recursos pesados.
const root=fileURLToPath(new URL('../',import.meta.url));
let build;
export function clientBuild(){
  if(build)return build;
  const hash=createHash('sha256');
  function add(relative){hash.update(relative).update('\0').update(readFileSync(join(root,relative)));}
  function visit(relative){
    for(const entry of readdirSync(join(root,relative),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const path=`${relative}/${entry.name}`;
      if(entry.isDirectory()&&entry.name!=='assets')visit(path);
      else if(entry.isFile()&&/\.(m?js|css|html)$/.test(entry.name))add(path);
    }
  }
  for(const directory of ['domain','public','transport'])visit(directory);
  add('game.json');add('server.mjs');
  build=hash.digest('hex');return build;
}
