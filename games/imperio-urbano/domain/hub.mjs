import { randomBytes, randomUUID, randomInt } from 'node:crypto';
import {identifyDevice,setHostDevice,showHostResults} from '../../../server/host-device.mjs';
import { DEFAULT_ROOM_IDLE_MS } from '../../../server/inactivity.mjs';
import {GameError,requireThat} from './errors.mjs';
import {botProfile,createRules} from './game.mjs';
import {TOKEN_COLORS} from '../public/board-data.js';
import {planMotion} from '../public/motion-timeline.js';
export {GameError};
export function normalizeName(value){
  requireThat(typeof value==='string','Escribe un nombre.');
  const name=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
  requireThat([...name].length>=3&&[...name].length<=40&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(name),'El nombre debe tener entre 3 y 40 caracteres válidos.');
  return name;
}
const nameKey=name=>name.toLocaleLowerCase('es');
const reconnectGrace=45000;
export class GameHub {
  constructor(config,{notify=()=>{},revoke=()=>{},now=Date.now,rules=createRules(),randomBotIndex=randomInt,roomIdleMs=DEFAULT_ROOM_IDLE_MS}={}){
    this.roomIdleMs=roomIdleMs;
    this.config=config;this.notify=notify;this.revoke=revoke;this.now=now;this.randomBotIndex=randomBotIndex;
    this.clients=new Map();this.rooms=new Map();this.tokens=new Map();this.rules=rules;this.nextRoomNumber=1;
    if(config.rooms)this.makeNumberedRoom();else this.makeRoom('main',config.title);
  }
  initialSettings(){return {...this.rules.initialSettings(),effects:true};}
  makeNumberedRoom(){
    let id;do{id=randomBytes(3).toString('hex').toUpperCase();}while(this.rooms.has(id));
    return this.makeRoom(id,`Sala ${this.nextRoomNumber++}`);
  }
  makeRoom(id,name){
    const room={id,name,phase:'lobby',roundId:randomUUID(),settings:this.initialSettings(),players:new Map(),botStats:new Map(),match:null,result:null,emptySince:this.now(),nextDecision:0};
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
        requireThat(player?.ready&&(room.phase==='lobby'||player.playing),'Ese jugador no está disponible.','SESSION_EXPIRED');
        requireThat(!player.clientId||player.clientId===id||payload.force===true,'Este jugador sigue conectado. Confirma para recuperarlo.','CONFIRM_TAKEOVER');
      }else if(old?.playerId&&old.roomId===roomId){player=room.players.get(old.playerId);}
      else{
        requireThat(room.phase==='lobby','La partida ya empezó. Elige tu jugador.','GAME_STARTED');
        requireThat(room.players.size<this.config.maxPlayers,'La sala está completa.');
      }
    }
    this.release(id);
    const priorRoom=this.rooms.get(old?.roomId),priorPlayer=priorRoom?.players.get(old?.playerId);
    if(priorPlayer&&priorPlayer!==player&&!priorPlayer.ready)this.forget(priorRoom,priorPlayer);
    let token;
    if(payload.role==='player'){
      if(!player){player={id:randomUUID(),name:'',avatar:randomInt(this.config.avatars.length),ready:false,playing:false,wins:0,score:0,privateData:{}};room.players.set(player.id,player);}
      if(player.clientId&&player.clientId!==id){this.clients.delete(player.clientId);this.revoke(player.clientId);}
      if(player.token)this.tokens.delete(player.token);
      token=randomBytes(32).toString('hex');player.token=token;player.clientId=id;player.offlineSince=null;
      this.tokens.set(token,{roomId,playerId:player.id});
    }
    this.clients.set(id,{role:identifyDevice(payload,player),roomId,playerId:player?.id||null});
    this.refreshLobbyBots(priorRoom);
    if(room!==priorRoom)this.refreshLobbyBots(room);
    this.updateEmpty();this.emit();return token?{token,playerId:player.id}:{};
  }
  release(id){
    const client=this.clients.get(id),player=this.rooms.get(client?.roomId)?.players.get(client?.playerId);
    if(player?.clientId===id){player.clientId=null;player.offlineSince=this.now();}
    this.clients.delete(id);
  }
  detach(id){
    const room=this.rooms.get(this.clients.get(id)?.roomId);
    this.release(id);this.refreshLobbyBots(room);this.updateEmpty();this.emit();
  }
  forget(room,player){
    this.tokens.delete(player.token);
    room.players.delete(player.id);
  }
  reservedNames(exceptPlayer){
    const names=new Set();
    for(const room of this.rooms.values()){
      for(const player of room.players.values())if(player!==exceptPlayer&&player.ready)names.add(nameKey(player.name));
      for(const bot of room.botStats.values())names.add(nameKey(bot.name));
    }
    return names;
  }
  refreshLobbyBots(room){
    if(room?.phase!=='lobby')return;
    const count=room.settings.botCount;
    if(count===room.botStats.size)return;
    const bots=[...room.botStats.values()].slice(0,count);
    const used=this.reservedNames();
    let number=1;
    while(bots.length<count){
      let name;
      do{name=`CPU ${number++}`;}while(used.has(nameKey(name)));
      const bot=botProfile(bots.length,name,this.randomBotIndex(this.config.avatars.length));
      bots.push({...bot,ready:true,playing:false,wins:0,score:0});
    }
    room.botStats=new Map(bots.map(bot=>[bot.id,bot]));
  }
  tick(){
    const now=this.now();
    for(const room of this.rooms.values()){
      if(room.phase==='lobby'){
        let changed=false;
        for(const p of room.players.values()){
          if(!p.ready&&!p.clientId&&now-p.offlineSince>=reconnectGrace){this.forget(room,p);changed=true;}
        }
        if(changed)this.emit();
        continue;
      }
      if(room.phase!=='playing')continue;
      if(room.match.motionResult&&room.match.motion.until<=now){
        this.complete(room.id,room.match.motionResult,room.roundId);continue;
      }
      if(room.match.motion?.turnBefore&&room.match.motion.until<=now){
        delete room.match.motion.turnBefore;
        this.emit(room.id);
      }
      if(!Array.from(this.clients.values()).some(client=>client.roomId===room.id)||room.nextDecision>now||room.match.motion?.until>now)continue;
      const humans=[...room.players.values()].filter(p=>p.playing);
      if(!humans.some(p=>p.clientId))continue;
      const controlledIds=humans.filter(p=>!p.clientId&&now-p.offlineSince>=reconnectGrace).map(p=>p.id);
      const before=room.match.publicData;
      const step=this.rules.tick?.({room,controlledIds});
      if(step?.changed){
        room.nextDecision=now+1350;
        this.publishDecision(room,before,step.result);
      }
    }
  }
  updateEmpty(){
    for(const room of this.rooms.values()){
      if([...room.players.values()].some(player=>!player.bot&&player.clientId))room.emptySince=null;
      else if(room.emptySince===null)room.emptySince=this.now();
    }
  }
  collectRooms(){
    if(!this.config.rooms)return;
    let changed=false;
    for(const room of [...this.rooms.values()])if(room.emptySince!==null&&this.now()-room.emptySince>=this.roomIdleMs){this.deleteRoom(room);changed=true;}
    if(changed)this.emit();
  }
  deleteRoom(room){
    for(const player of room.players.values())this.tokens.delete(player.token);
    this.rooms.delete(room.id);
    for(const client of this.clients.values())if(client.roomId===room.id){client.role='guest';client.roomId=null;client.playerId=null;}
    if(this.config.rooms&&!this.rooms.size)this.makeNumberedRoom();
  }
  complete(roomId,result,roundId){
    const room=this.rooms.get(roomId);requireThat(room&&room.phase==='playing'&&room.roundId===roundId,'La partida ha cambiado.','STALE_ROUND');
    requireThat(result&&typeof result==='object'&&!Array.isArray(result)&&typeof result.then!=='function','Resultado no válido.');
    const winners=result?.winners??[],scores=result?.scores??{};
    const participants=[...room.players.values(),...room.botStats.values()].filter(p=>p.playing);
    const ids=new Set(participants.map(p=>p.id));
    requireThat(Array.isArray(winners)&&new Set(winners).size===winners.length&&winners.every(id=>ids.has(id)),'Ganadores no válidos.');
    requireThat(scores&&typeof scores==='object'&&!Array.isArray(scores)&&Object.entries(scores).every(([id,points])=>ids.has(id)&&Number.isFinite(points)&&points>=0),'Puntuaciones no válidas.');
    room.result={winners:[...winners]};
    room.match.motionResult=null;
    for(const player of participants){if(winners.includes(player.id))player.wins++;player.score+=scores[player.id]||0;}
    room.phase='results';showHostResults(room.players,this.clients);this.emit();
  }
  publishDecision(room,before,result){
    const after=room.match.publicData;
    const events=after?.events??[];
    const previousSeq=before?.events?.at(-1)?.seq??0;
    room.match.motion=planMotion(events.filter(event=>event.seq>previousSeq),this.now());
    if(room.match.motion){
      room.match.motion.before=before?.players?.map(({id,cash,worth,jailed,attempts,bankrupt,cardCount})=>({id,cash,worth,jailed,attempts,bankrupt,cardCount}));
      if(before&&before.turnId!==after.turnId){
        room.match.motion.turnBefore={turnId:before.turnId,turn:before.turn};
        room.match.motion.turnAfter={turnId:after.turnId,turn:after.turn};
      }
    }
    if(result&&!room.match.motion){this.complete(room.id,result,room.roundId);return;}
    room.match.motionResult=result??null;
    this.emit(room.id);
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
      requireThat(client.role==='guest'||client.role==='tv'&&room.phase==='lobby','Cierra la sala desde la selección de dispositivo.');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      this.deleteRoom(room);this.emit();return {};
    }
    const seat=room.players.get(client.playerId);
    if(type==='switch-host-view'){
      requireThat(seat?.hostMode,'Elige Jugador anfitrión para cambiar de vista.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      requireThat(payload.mode==='tv'||payload.mode==='player','Vista no válida.');
      setHostDevice(client,seat,payload.mode);this.emit(room.id);return {};
    }
    const player=client.role==='player'?seat:null;
    if(type==='profile'){
      requireThat(client.role==='player'&&room.phase==='lobby','El perfil se confirma antes de empezar.');
      const name=normalizeName(payload.name);
      requireThat(!this.reservedNames(player).has(nameKey(name)),'Ya hay otro jugador con ese nombre.','NAME_TAKEN');
      requireThat(Number.isInteger(payload.avatar)&&payload.avatar>=0&&payload.avatar<this.config.avatars.length,'Elige un avatar válido.');
      Object.assign(player,{name,avatar:payload.avatar,ready:true});
    }else if(type==='piece'){
      requireThat(client.role==='player'&&player?.ready&&room.phase==='lobby','Elige la pieza en la sala de espera.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      const piece=payload.piece;
      requireThat(piece===null||Number.isInteger(piece)&&piece>=0&&piece<TOKEN_COLORS.length,'Elige una pieza válida.');
      requireThat(piece===null||![...room.players.values()].some(p=>p!==player&&p.piece===piece),'Esta pieza ya está reservada.','PIECE_TAKEN');
      player.piece=piece;
    }else if(['settings','start','restart','cancel','reset'].includes(type)){
      requireThat(client.role==='tv','Esta acción se controla desde la televisión.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      if(type==='settings'){
        requireThat(room.phase==='lobby','Las reglas se cambian antes de empezar.');
        const {roundId,effects,...changes}=payload;
        requireThat(effects===undefined||typeof effects==='boolean','Opción de efectos inválida.');
        room.settings={...this.rules.updateSettings({...room.settings},changes),effects:effects??room.settings.effects};
      }else if(type==='start'||type==='restart'){
        requireThat(room.phase===(type==='start'?'lobby':'results'),'No se puede iniciar ahora.');
        const participants=[...room.players.values()].filter(player=>player.ready);
        requireThat(participants.some(item=>item.clientId),'Hace falta al menos una persona preparada y conectada.');
        const count=room.settings.botCount;
        requireThat(participants.length+count>=this.config.minPlayers,`Hacen falta ${this.config.minPlayers} participantes entre personas y CPU.`);
        requireThat(participants.length+count<=this.config.maxPlayers,'Hay más de ocho participantes. Reduce los rivales automáticos.');
        const profiles=participants.map(({id,name,avatar,piece})=>({id,name,avatar,token:piece??undefined}));
        const botsForMatch=[...room.botStats.values()].map(({id,name,avatar})=>({id,name,avatar,bot:true}));
        const next=this.rules.start({players:profiles,settings:{...room.settings},previous:room.match,bots:botsForMatch,randomBotIndex:this.randomBotIndex});
        requireThat(next&&typeof next==='object'&&!Array.isArray(next)&&typeof next.then!=='function','Estado inicial no válido.');
        const bots=new Map();
        for(const bot of next.publicData?.players||[]){
          if(!bot.bot)continue;
          const saved=room.botStats.get(bot.id);
          bots.set(bot.id,{id:bot.id,name:bot.name,avatar:bot.avatar,bot:true,ready:true,playing:true,wins:saved?.wins||0,score:saved?.score||0});
        }
        room.botStats=bots;room.roundId=randomUUID();room.phase='playing';room.result=null;room.match=next;room.nextDecision=this.now()+1500;
        for(const item of room.players.values())item.playing=participants.includes(item);
        setHostDevice(client,seat,'player');
      }else if(type==='cancel'||type==='reset'){
        requireThat(type!=='reset'||room.phase==='results','No se puede reiniciar ahora.');
        for(const item of room.players.values())this.tokens.delete(item.token);
        room.players.clear();room.botStats.clear();room.phase='lobby';room.roundId=randomUUID();room.settings=this.initialSettings();room.match=null;room.result=null;
        for(const item of this.clients.values())if(item.roomId===room.id&&(type==='reset'||item.playerId)){item.role='guest';item.playerId=null;}
      }else throw new GameError('Acción desconocida.');
    }else{
      requireThat(room.phase==='playing'&&payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      requireThat(client.role==='player'&&player?.playing,'Las decisiones corresponden a los jugadores.','FORBIDDEN');
      requireThat(!(room.match.motion?.until>this.now())&&!room.match.motionResult,'Espera a que termine la jugada.','MOTION_IN_PROGRESS');
      const before=room.match.publicData;
      const result=this.rules.action({room,player,role:client.role,type,payload});
      this.publishDecision(room,before,result);return {};
    }
    if(this.rooms.has(room.id))this.refreshLobbyBots(room);
    this.updateEmpty();this.emit();return {};
  }
  view(id){
    const client=this.clients.get(id)||{role:'guest',roomId:null},room=this.rooms.get(client.roomId),seat=room?.players.get(client.playerId);
    const player=client.role==='player'?seat:null;
    const publicPlayer=item=>({id:item.id,name:item.ready?item.name:'',avatar:item.ready?item.avatar:null,piece:item.piece??null,bot:Boolean(item.bot),ready:item.ready,online:Boolean(item.clientId||item.bot),playing:item.playing,wins:item.wins,score:item.score});
    const bots=room?[...room.botStats.values()].map(publicPlayer):[];
    const lobbyBots=room?.phase==='lobby'?bots:[];
    const players=room?[...room.players.values()].map(publicPlayer):[];
    if(room?.phase!=='lobby')players.push(...bots);
    const game=(client.role==='tv'?room?.match?.tvData:null)??room?.match?.publicData;
    const motion=room?.match?.motion;
    const turn=motion?.until>this.now()?motion.turnBefore:null;
    return {type:'state',serverTime:this.now(),role:client.role,host:Boolean(seat?.hostMode),rooms:[...this.rooms.values()].map(item=>({id:item.id,name:item.name,phase:item.phase,count:item.players.size})),
      room:room?{id:room.id,name:room.name,count:room.players.size}:null,phase:room?.phase||'lobby',roundId:room?.roundId||null,settings:room?{...room.settings}:null,
      result:room?.result?structuredClone(room.result):null,game:room?.match?structuredClone({...game,...turn,motion:motion??null}):null,
      lobbyBots,players,
      me:player?{...publicPlayer(player),avatar:player.avatar,privateData:structuredClone(room.match?.privateData?.[player.id]??{})}:null};
  }
  emit(roomId){for(const [id,client] of this.clients)if(!roomId||client.roomId===roomId)this.notify(id,this.view(id));}
}
