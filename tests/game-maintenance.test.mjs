import test from 'node:test';
import assert from 'node:assert/strict';
import {GameManager} from '../server/game-manager.mjs';
import {recreateGames,retireGames} from '../server/game-maintenance.mjs';
import {games} from '../server/catalog.mjs';

const owner='test-local';
const container=(Id,id,State='running',instance=owner)=>({Id,State,Labels:{'app.gamecenter.owner':instance,'app.gamecenter.game':id}});

test('la actualización retira juegos propios y obsoletos; crea todo el catálogo detenido con la imagen nueva',async()=>{
  const calls=[],events=[];
  const docker={async request(method,path,body){calls.push({method,path,body});if(method==='GET')return [container('old-running',games[0].id),container('old-stopped','retirado','exited'),container('foreign','ajeno','running','otra-instancia'),{Id:'center',State:'running',Labels:{'app.gamecenter.owner':owner}}];return {};}};
  const manager=new GameManager({docker,image:'imagen-nueva',network:'red-prueba',namespace:'test'});
  await recreateGames(manager,games,{onRetired:id=>events.push(['retired',id]),onCreated:id=>events.push(['created',id])});
  assert.deepEqual(calls.slice(1,4).map(({method,path})=>[method,path]),[['POST','/containers/old-running/stop?t=5'],['DELETE','/containers/old-running'],['DELETE','/containers/old-stopped']]);
  assert.ok(decodeURIComponent(calls[0].path).includes('app.gamecenter.owner=test-local'));
  assert.ok(!calls.some(call=>/foreign|\/containers\/center|\/start$/.test(call.path)));
  const created=calls.filter(call=>call.path.startsWith('/containers/create?'));
  assert.equal(created.length,games.length);
  for(const [index,{path,body}]of created.entries()){
    const game=games[index];assert.equal(path,`/containers/create?name=test-${game.id}`);
    assert.equal(body.Image,'imagen-nueva');assert.deepEqual(body.Cmd,game.command);assert.equal(body.Env[0],`PORT=${game.port}`);
    assert.equal(body.Labels['app.gamecenter.owner'],owner);assert.equal(body.Labels['app.gamecenter.game'],game.id);
    assert.equal(body.HostConfig.NetworkMode,'red-prueba');assert.equal(body.HostConfig.ReadonlyRootfs,true);
    assert.equal(body.HostConfig.RestartPolicy.Name,'no');assert.ok(!body.HostConfig.PortBindings);
  }
  assert.deepEqual(events.slice(0,2),[['retired',games[0].id],['retired','retirado']]);
});

test('un fallo de retirada impide crear juegos y se propaga al script de arranque',async()=>{
  const calls=[];
  const docker={async request(method,path){calls.push([method,path]);if(method==='GET')return [container('old',games[0].id)];if(method==='DELETE')throw new Error('retirada fallida');}};
  await assert.rejects(recreateGames(new GameManager({docker,namespace:'test'}),games),/retirada fallida/);
  assert.ok(!calls.some(([,path])=>path.includes('/create')));
});

test('sin contenedores previos también prepara todos los juegos; apagado no crea ni arranca',async()=>{
  const calls=[],docker={async request(method,path){calls.push([method,path]);return method==='GET'?[]:{};}};
  const manager=new GameManager({docker,namespace:'test'});
  await recreateGames(manager,games);assert.equal(calls.filter(([,path])=>path.includes('/create')).length,games.length);
  calls.length=0;await retireGames({docker,owner});assert.equal(calls.length,1);assert.equal(calls[0][0],'GET');
});
