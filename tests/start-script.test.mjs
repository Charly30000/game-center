import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

async function startup({failure='',mode,publicUrl='',composeUrl=''}={}){
  const folder=await mkdtemp(join(tmpdir(),'gamecenter-start-')),log=join(folder,'calls');
  try{
    await writeFile(join(folder,'ip'),`#!/bin/sh
case "$*" in
  '-o -4 route show default') printf 'default via 192.168.1.1 dev eth0 metric 100\\n' ;;
  '-o -4 addr show dev eth0 scope global') printf '2: eth0 inet 192.168.1.45/24 brd 192.168.1.255 scope global eth0\\n' ;;
esac
`,{mode:0o755});
    await writeFile(join(folder,'docker'),`#!/bin/sh
printf '%s|%s\\n' "$GAMECENTER_URL" "$*" >> "$TEST_START_LOG"
if [ -n "$TEST_START_FAILURE" ]; then
  case "$*" in *"$TEST_START_FAILURE"*) exit 7 ;; esac
fi
case "$*" in
  *'config --environment') printf 'GAMECENTER_URL=%s\\n' "$TEST_COMPOSE_URL" ;;
esac
`,{mode:0o755});
    await writeFile(join(folder,'node'),`#!/bin/sh
printf '%s|%s\\n' "$GAMECENTER_URL" "$*" >> "$TEST_START_LOG"
`,{mode:0o755});
    const result=spawnSync('sh',[resolve('scripts/start.sh'),...(mode?[mode]:[])],{encoding:'utf8',env:{...process.env,PATH:folder+':'+process.env.PATH,GAMECENTER_URL:publicUrl,TEST_COMPOSE_URL:composeUrl,TEST_START_LOG:log,TEST_START_FAILURE:failure}});
    const calls=await readFile(log,'utf8').catch(error=>{if(error.code==='ENOENT')return '';throw error;});
    return {...result,calls:calls.trim()?calls.trim().split('\n'):[]};
  }finally{await rm(folder,{recursive:true,force:true});}
}

test('arranque Linux construye y recrea solo el centro',{skip:process.platform==='win32'},async()=>{
  const result=await startup();assert.equal(result.status,0,result.stderr);
  const command=`compose --project-directory ${resolve('.')} `;
  assert.deepEqual(result.calls,[`|${command}config --environment`,`192.168.1.45|${command}build center`,`192.168.1.45|${command}up -d --no-build --force-recreate center`]);
});

test('el arranque Docker respeta la URL del entorno de Compose',{skip:process.platform==='win32'},async()=>{
  const result=await startup({composeUrl:'https://juegos.example.org:8443'});
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.calls.length,3);
  assert.ok(result.calls.every(call=>call.startsWith('|')));
});

test('un fallo de construcción no detiene servicios y un fallo al iniciar se propaga',{skip:process.platform==='win32'},async()=>{
  const config=await startup({failure:'config --environment'});assert.equal(config.status,7);assert.equal(config.calls.length,1);
  const build=await startup({failure:'build center'});assert.equal(build.status,7);assert.equal(build.calls.length,2);
  const recreate=await startup({failure:'up -d'});assert.equal(recreate.status,7);assert.equal(recreate.calls.length,3);
});

test('prepare-only sigue consultando la red sin invocar Docker',{skip:process.platform==='win32'},async()=>{
  const result=await startup({mode:'--prepare-only'});assert.equal(result.status,0);assert.deepEqual(result.calls,[]);assert.match(result.stdout,/192\.168\.1\.45\r?\n/);
});

test('el modo local arranca Node.js y da prioridad a la URL configurada',{skip:process.platform==='win32'},async()=>{
  const detected=await startup({mode:'--local'});
  const configured=await startup({mode:'--local',publicUrl:'http://192.168.1.90:3000'});
  assert.equal(detected.status,0,detected.stderr);
  assert.equal(configured.status,0,configured.stderr);
  assert.deepEqual(detected.calls,['192.168.1.45|server/index.mjs']);
  assert.deepEqual(configured.calls,['http://192.168.1.90:3000|server/index.mjs']);
});
