import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

async function startup({failure='',prepare=false}={}){
  const folder=await mkdtemp(join(tmpdir(),'gamecenter-start-')),log=join(folder,'calls');
  try{
    await writeFile(join(folder,'ip'),`#!/bin/sh
case "$*" in
  '-o -4 route show default') printf 'default via 192.168.1.1 dev eth0 metric 100\\n' ;;
  '-o -4 addr show dev eth0 scope global') printf '2: eth0 inet 192.168.1.45/24 brd 192.168.1.255 scope global eth0\\n' ;;
esac
`,{mode:0o755});
    await writeFile(join(folder,'docker'),`#!/bin/sh
printf '%s|%s\\n' "$GAMECENTER_DETECTED_URL" "$*" >> "$TEST_START_LOG"
if [ -n "$TEST_START_FAILURE" ]; then
  case "$*" in *"$TEST_START_FAILURE"*) exit 7 ;; esac
fi
`,{mode:0o755});
    const result=spawnSync('sh',[resolve('scripts/start.sh'),...(prepare?['--prepare-only']:[])],{encoding:'utf8',env:{...process.env,PATH:folder+':'+process.env.PATH,TEST_START_LOG:log,TEST_START_FAILURE:failure}});
    const calls=await readFile(log,'utf8').catch(error=>{if(error.code==='ENOENT')return '';throw error;});
    return {...result,calls:calls.trim()?calls.trim().split('\n'):[]};
  }finally{await rm(folder,{recursive:true,force:true});}
}

test('arranque Linux construye, detiene el centro, recrea juegos y enciende solo el centro',{skip:process.platform==='win32'},async()=>{
  const result=await startup();assert.equal(result.status,0,result.stderr);
  const prefix=`http://192.168.1.45:3000|compose --project-directory ${resolve('.')} `;
  assert.deepEqual(result.calls.map(call=>call.slice(prefix.length)),['build center','stop center','run --rm --no-deps -T --entrypoint node center scripts/recreate-games.mjs','up -d --no-build --force-recreate center']);
  assert.ok(result.calls.every(call=>call.startsWith(prefix)));
});

test('un fallo de construcción no detiene servicios y un fallo de recreación no inicia el centro',{skip:process.platform==='win32'},async()=>{
  const build=await startup({failure:'build center'});assert.equal(build.status,7);assert.equal(build.calls.length,1);
  const recreate=await startup({failure:'recreate-games.mjs'});assert.equal(recreate.status,7);assert.equal(recreate.calls.length,3);
});

test('prepare-only sigue consultando la red sin invocar Docker',{skip:process.platform==='win32'},async()=>{
  const result=await startup({prepare:true});assert.equal(result.status,0);assert.deepEqual(result.calls,[]);assert.match(result.stdout,/192\.168\.1\.45:3000/);
});
