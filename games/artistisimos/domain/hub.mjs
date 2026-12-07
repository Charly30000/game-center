import { randomBytes, randomUUID, randomInt } from 'node:crypto';
import {identifyDevice,setHostDevice,showHostResults} from '../../../server/host-device.mjs';
import { DEFAULT_ROOM_IDLE_MS } from '../../../server/inactivity.mjs';
import {GameError,requireThat} from './errors.mjs';
import {createRules} from './game.mjs';
export {GameError};
export function normalizeName(value){
  requireThat(typeof value==='string','Escribe un nombre.');
  const name=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
  requireThat([...name].length>=3&&[...name].length<=40&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(name),'El nombre debe tener entre 3 y 40 caracteres válidos.');
  return name;
}
const nameKey=name=>name.toLocaleLowerCase('es');
export class GameHub {
  constructor(config,{notify=()=>{},revoke=()=>{},now=Date.now,rules=createRules(),roomIdleMs=DEFAULT_ROOM_IDLE_MS}={}){
    this.roomIdleMs=roomIdleMs;
    this.config=config;this.notify=notify;this.revoke=revoke;this.now=now;
    this.clients=new Map();this.rooms=new Map();this.tokens=new Map();this.rules=rules;this.nextRoomNumber=1;
    if(config.rooms)this.makeNumberedRoom();else this.makeRoom('main',config.title);
  }
  initialSettings(){return this.rules.initialSettings();}
  makeNumberedRoom(){
    let id;do{id=randomBytes(3).toString('hex').toUpperCase();}while(this.rooms.has(id));
    return this.makeRoom(id,`Sala ${this.nextRoomNumber++}`);
  }
  makeRoom(id,name){
    const room={id,name,phase:'lobby',roundId:randomUUID(),settings:this.initialSettings(),players:new Map(),match:null,result:null,emptySince:this.now()};
    this.rooms.set(id,room);return room;
  }
  connect(id,payload={}){
    this.collectRooms();
    requireThat(['guest','tv','player'].includes(payload.role),'Dispositivo inválido.');
    const roomId=this.config.rooms?(payload.roomId||null):'main';
    const room=roomId?this.rooms.get(roomId):null;
    requireThat(!roomId||room,'La sala ya no existe.','ROOM_NOT_FOUND');
    requireThat(payload.role==='guest'||room,'Elige una sala primero.');
    const old=this.clients.get(id);let player;
    if(payload.role==='player'){
      if(payload.token){
        const session=this.tokens.get(payload.token);
        requireThat(session&&session.roomId===roomId,'La sesión ha caducado.','SESSION_EXPIRED');
        player=room.players.get(session.playerId);
        requireThat(player,'La sesión ha caducado.','SESSION_EXPIRED');
      }else if(payload.claimPlayerId){
        player=room.players.get(payload.claimPlayerId);
        requireThat(player?.ready,'Ese jugador no está disponible.','SESSION_EXPIRED');
        requireThat(!player.clientId||player.clientId===id||payload.force===true,'Este jugador sigue conectado. Confirma para recuperarlo.','CONFIRM_TAKEOVER');
      }else if(old?.playerId&&old.roomId===roomId){player=room.players.get(old.playerId);}
      else{
        requireThat(room.phase==='lobby','La partida ya empezó. Elige tu jugador.','GAME_STARTED');
        requireThat(room.players.size<this.config.maxPlayers,'La sala está completa.');
      }
    }
    this.release(id);
    let token;
    if(payload.role==='player'){
      if(!player){player={id:randomUUID(),name:'',avatar:randomInt(this.config.avatars.length),ready:false,playing:false,wins:0,score:0};room.players.set(player.id,player);}
      if(player.clientId&&player.clientId!==id){this.clients.delete(player.clientId);this.revoke(player.clientId);}
      if(player.token)this.tokens.delete(player.token);
      token=randomBytes(32).toString('hex');player.token=token;player.clientId=id;
      this.tokens.set(token,{roomId,playerId:player.id});
    }
    this.clients.set(id,{role:identifyDevice(payload,player),roomId,playerId:player?.id||null});
    this.updateEmpty();this.emit(id);return token?{token,playerId:player.id}:{};
  }
  release(id){
    const client=this.clients.get(id),player=this.rooms.get(client?.roomId)?.players.get(client?.playerId);
    if(player?.clientId===id)player.clientId=null;
    this.clients.delete(id);
  }
  detach(id){this.release(id);this.updateEmpty();this.emit();}
  updateEmpty(){
    for(const room of this.rooms.values()){
      if([...room.players.values()].some(player=>player.clientId))room.emptySince=null;
      else if(room.emptySince===null)room.emptySince=this.now();
    }
  }
  collectRooms(){
    let changed=false;
    for(const room of [...this.rooms.values()])if(room.emptySince!==null&&this.now()-room.emptySince>=this.roomIdleMs){this.deleteRoom(room);changed=true;}
    if(changed)this.emit();
  }
  deleteRoom(room){
    for(const player of room.players.values())this.tokens.delete(player.token);
    this.rooms.delete(room.id);
    for(const client of this.clients.values())if(client.roomId===room.id){client.role='guest';client.roomId=this.config.rooms?null:'main';client.playerId=null;}
    if(this.config.rooms&&!this.rooms.size)this.makeNumberedRoom();
    if(!this.config.rooms)this.makeRoom('main',this.config.title);
  }
  complete(roomId,result,roundId){
    const room=this.rooms.get(roomId);requireThat(room&&room.phase==='playing'&&room.roundId===roundId,'La partida ha cambiado.','STALE_ROUND');
    requireThat(result&&typeof result==='object'&&!Array.isArray(result)&&typeof result.then!=='function','Resultado no válido.');
    const winners=result?.winners??[],scores=result?.scores??{};
    requireThat(Array.isArray(winners)&&new Set(winners).size===winners.length&&winners.every(id=>room.players.get(id)?.playing),'Ganadores no válidos.');
    requireThat(scores&&typeof scores==='object'&&!Array.isArray(scores)&&Object.entries(scores).every(([id,points])=>room.players.get(id)?.playing&&Number.isFinite(points)&&points>=0),'Puntuaciones no válidas.');
    room.result={winners:[...winners]};
    for(const player of room.players.values()){if(winners.includes(player.id))player.wins++;player.score+=scores[player.id]||0;}
    room.phase='results';showHostResults(room.players,this.clients);this.emit();
  }
  tickRoom(room,now){
    if(room.phase!=='playing')return;
    const {changed,result}=this.rules.tick(room.match,now);
    if(result)this.complete(room.id,result,room.roundId);
    else if(changed)this.emitRoom(room);
  }
  tick(){
    const now=this.now();
    for(const room of this.rooms.values())this.tickRoom(room,now);
  }
  action(id,type,payload={}){
    const client=this.clients.get(id);requireThat(client,'Identifícate de nuevo.','NOT_CONNECTED');
    this.collectRooms();
    if(type==='create-room'){
      requireThat(this.config.rooms&&!client.roomId,'Vuelve a la selección de salas.');
      requireThat(this.rooms.size<24,'Se ha alcanzado el límite de salas.');
      const room=this.makeNumberedRoom();this.emit();return {roomId:room.id};
    }
    const room=this.rooms.get(client.roomId);requireThat(room,'Elige una sala.','ROOM_NOT_FOUND');
    if(type==='close-room'){
      requireThat(client.role==='guest'||this.config.rooms&&client.role==='tv'&&room.phase==='lobby','Cierra la sala desde la selección de dispositivo.');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      this.deleteRoom(room);this.emit();return {};
    }
    const seat=room.players.get(client.playerId);
    if(type==='switch-host-view'){
      requireThat(seat?.hostMode,'Elige Jugador anfitrión para cambiar de vista.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      requireThat(payload.mode==='tv'||payload.mode==='player','Vista no válida.');
      setHostDevice(client,seat,payload.mode);this.emit(id);return {};
    }
    const player=client.role==='player'?seat:null;
    if(type==='profile'){
      requireThat(client.role==='player'&&room.phase==='lobby','El perfil se confirma antes de empezar.');
      const name=normalizeName(payload.name);
      const rooms=[...this.rooms.values()];
      requireThat(!rooms.some(item=>[...item.players.values()].some(other=>other!==player&&other.ready&&nameKey(other.name)===nameKey(name))),'Ya hay otro jugador con ese nombre.','NAME_TAKEN');
      requireThat(Number.isInteger(payload.avatar)&&payload.avatar>=0&&payload.avatar<this.config.avatars.length,'Elige un avatar válido.');
      Object.assign(player,{name,avatar:payload.avatar,ready:true});
    }else if(['settings','start','restart','cancel','reset'].includes(type)){
      requireThat(client.role==='tv','Esta acción se controla desde la televisión.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      if(type==='settings'){
        requireThat(room.phase==='lobby','Las reglas se cambian antes de empezar.');
        const {roundId,...changes}=payload;
        room.settings=this.rules.updateSettings({...room.settings},changes);
      }else if(type==='start'||type==='restart'){
        requireThat(room.phase===(type==='start'?'lobby':'results'),'No se puede iniciar ahora.');
        const participants=[...room.players.values()].filter(player=>player.ready);
        requireThat(participants.some(item=>item.clientId),'Hace falta al menos un jugador preparado y conectado.');
        requireThat(participants.length>=this.config.minPlayers,`Hacen falta ${this.config.minPlayers} participantes preparados.`);
        const next=this.rules.start({players:participants.map(item=>({id:item.id,name:item.name,avatar:item.avatar})),settings:{...room.settings},previous:room.match,now:this.now()});
        requireThat(next&&typeof next==='object'&&!Array.isArray(next)&&typeof next.then!=='function','Estado inicial no válido.');
        room.roundId=randomUUID();room.phase='playing';room.result=null;room.match=next;
        for(const item of room.players.values())item.playing=participants.includes(item);
        setHostDevice(client,seat,'player');
      }else if(type==='cancel'||type==='reset'){
        requireThat(type!=='reset'||room.phase==='results','No se puede reiniciar ahora.');
        for(const item of room.players.values())this.tokens.delete(item.token);
        room.players.clear();room.phase='lobby';room.roundId=randomUUID();room.settings=this.initialSettings();room.match=null;room.result=null;
        for(const item of this.clients.values())if(item.roomId===room.id&&(type==='reset'||item.playerId)){item.role='guest';item.playerId=null;}
      }else throw new GameError('Acción desconocida.');
    }else{
      const now=this.now();
      this.tickRoom(room,now);
      requireThat(room.phase==='playing'&&payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      requireThat(client.role==='player'&&player?.playing,'No participas en esta partida.','FORBIDDEN');
      const {drawing}=this.rules.action({match:room.match,player,role:client.role,type,payload,now});
      if(drawing){
        const message={type:'drawing',roundId:room.roundId,turn:room.match.publicData.turn,...drawing};
        for(const [clientId,viewer] of this.clients)if(viewer.roomId===room.id&&(viewer.role==='tv'||viewer.playerId===player.id))this.notify(clientId,message);
      }else this.emitRoom(room);
      return {};
    }
    this.updateEmpty();this.emit();return {};
  }
  view(id,includeDrawing=true){
    const client=this.clients.get(id)||{role:'guest',roomId:null},room=this.rooms.get(client.roomId),seat=room?.players.get(client.playerId);
    const player=client.role==='player'?seat:null;
    const publicPlayer=item=>({id:item.id,name:item.ready?item.name:'',avatar:item.ready?item.avatar:null,ready:item.ready,online:Boolean(item.clientId),playing:item.playing,wins:item.wins,score:item.score});
    const match=client.role==='guest'?null:room?.match;
    return {type:'state',role:client.role,host:Boolean(seat?.hostMode),serverNow:this.now(),rooms:[...this.rooms.values()].map(item=>({id:item.id,name:item.name,phase:item.phase,count:item.players.size})),
      room:room?{id:room.id,name:room.name,count:room.players.size}:null,phase:room?.phase||'lobby',roundId:room?.roundId||null,settings:room?{...room.settings}:null,
      result:room?.result?structuredClone(room.result):null,game:match?structuredClone(match.publicData):null,
      drawing:includeDrawing&&match&&room.phase==='playing'&&(client.role==='tv'||player?.id===match.publicData.artistId)?structuredClone(match.drawing):undefined,
      players:room?[...room.players.values()].map(publicPlayer):[],me:player?{...publicPlayer(player),avatar:player.avatar,privateData:structuredClone(match?.privateData?.[player.id]??{})}:null};
  }
  emit(snapshotId){for(const id of this.clients.keys())this.notify(id,this.view(id,id===snapshotId));}
  emitRoom(room){for(const [id,client] of this.clients)if(client.roomId===room.id)this.notify(id,this.view(id,false));}
}
