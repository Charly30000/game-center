import { randomBytes, randomUUID, randomInt } from 'node:crypto';
import {identifyDevice,setHostDevice,showHostResults} from '../../../server/host-device.mjs';
import { DEFAULT_ROOM_IDLE_MS } from '../../../server/inactivity.mjs';
import {RuleError as GameError,deal,move,botStep,publicMatch,privateHand} from './match.mjs';
export {GameError};
const requireThat=(condition,message,code)=>{if(!condition)throw new GameError(message,code);};
export function normalizeName(value){
  requireThat(typeof value==='string','Escribe un nombre.');
  const name=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
  requireThat([...name].length>=3&&[...name].length<=40&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(name),'El nombre debe tener entre 3 y 40 caracteres válidos.');
  return name;
}
const nameKey=name=>name.toLocaleLowerCase('es');
export class GameHub {
  constructor(config,{notify=()=>{},revoke=()=>{},now=Date.now,random=randomInt,roomIdleMs=DEFAULT_ROOM_IDLE_MS}={}){
    this.roomIdleMs=roomIdleMs;
    this.config=config;this.notify=notify;this.revoke=revoke;this.now=now;
    this.random=random;this.clients=new Map();this.rooms=new Map();this.tokens=new Map();this.nextRoomNumber=1;
    if(config.rooms)this.makeNumberedRoom();else this.makeRoom('main',config.title);
  }
  makeNumberedRoom(){
    let id;do{id=randomBytes(3).toString('hex').toUpperCase();}while(this.rooms.has(id));
    return this.makeRoom(id,`Sala ${this.nextRoomNumber++}`);
  }
  makeRoom(id,name){
    const room={id,name,phase:'lobby',roundId:randomUUID(),settings:{effects:true,botCount:0},players:new Map(),game:null,emptySince:this.now()};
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
        requireThat(player?.ready&&!player.bot,'Ese jugador no está disponible.','SESSION_EXPIRED');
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
      if(!player){player={id:randomUUID(),name:'',avatar:randomInt(this.config.avatars.length),ready:false,playing:false,privateData:{}};room.players.set(player.id,player);}
      if(player.clientId&&player.clientId!==id){this.clients.delete(player.clientId);this.revoke(player.clientId);}
      if(player.token)this.tokens.delete(player.token);
      token=randomBytes(32).toString('hex');player.token=token;player.clientId=id;
      this.tokens.set(token,{roomId,playerId:player.id});
    }
    this.clients.set(id,{role:identifyDevice(payload,player),roomId,playerId:player?.id||null});
    this.updateEmpty();this.emit();return token?{token,playerId:player.id}:{};
  }
  release(id){
    const client=this.clients.get(id),player=this.rooms.get(client?.roomId)?.players.get(client?.playerId);
    if(player?.clientId===id)player.clientId=null;
    this.clients.delete(id);
  }
  detach(id){this.release(id);this.updateEmpty();this.emit();}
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
  syncBots(room,count){
    const bots=[...room.players.values()].filter(player=>player.bot);
    for(const bot of bots.slice(count))room.players.delete(bot.id);
    for(let i=bots.length;i<count;i++){
      let number=1,name;
      do{name=`Bot ${number++}`;}while([...this.rooms.values()].some(item=>[...item.players.values()].some(player=>player.ready&&nameKey(player.name)===nameKey(name))));
      const bot={id:randomUUID(),name,avatar:randomInt(this.config.avatars.length),bot:true,ready:true,playing:false,privateData:{}};
      room.players.set(bot.id,bot);
    }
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
      setHostDevice(client,seat,payload.mode);this.emit();return {};
    }
    const player=client.role==='player'?seat:null;
    if(type==='profile'){
      requireThat(client.role==='player'&&room.phase==='lobby','El perfil se confirma antes de empezar.');
      const name=normalizeName(payload.name);
      const rooms=[...this.rooms.values()];
      requireThat(!rooms.some(item=>[...item.players.values()].some(other=>other!==player&&other.ready&&nameKey(other.name)===nameKey(name))),'Ya hay otro jugador con ese nombre.','NAME_TAKEN');
      requireThat(Number.isInteger(payload.avatar)&&payload.avatar>=0&&payload.avatar<this.config.avatars.length,'Elige un avatar válido.');
      Object.assign(player,{name,avatar:payload.avatar,ready:true});
    }else if(['play','draw','pass'].includes(type)){
      requireThat(client.role==='player'&&player?.playing&&room.phase==='playing','No puedes jugar ahora.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      move(room.game,player.id,type,payload,this.now);this.syncPhase(room);
    }else{
      requireThat(client.role==='tv','Esta acción se controla desde la televisión.','FORBIDDEN');
      requireThat(payload.roundId===room.roundId,'La partida ha cambiado.','STALE_ROUND');
      if(type==='settings'){
        requireThat(room.phase==='lobby','La configuración se elige antes de empezar.');
        const changes=Object.entries(payload).filter(([key])=>key!=='roundId');
        requireThat(changes.length>0&&changes.every(([key,value])=>key==='effects'?typeof value==='boolean':key==='botCount'&&Number.isInteger(value)&&value>=0&&value<=7),'Configuración inválida.');
        const next={...room.settings,...Object.fromEntries(changes)};
        const humans=[...room.players.values()].filter(item=>!item.bot).length;
        requireThat(humans+next.botCount<=this.config.maxPlayers,'Los bots y jugadores no pueden superar 8 plazas. No se elimina a ningún jugador.');
        this.syncBots(room,next.botCount);room.settings=next;
      }else if(type==='start'||type==='restart'){
        requireThat(room.phase===(type==='start'?'lobby':'results'),'No se puede iniciar ahora.');
        const participants=[...room.players.values()].filter(player=>player.ready);
        const connected=participants.filter(item=>!item.bot&&item.clientId).length;
        requireThat(connected>=this.config.minPlayers,`Hacen falta ${this.config.minPlayers} jugadores preparados y conectados.`);
        if(participants.length===1){
          requireThat(room.players.size<this.config.maxPlayers,'No queda una plaza libre para el rival automático. Conecta otro jugador o libera una plaza.');
          this.syncBots(room,1);room.settings.botCount=1;
          participants.push([...room.players.values()].find(item=>item.bot));
        }
        requireThat(participants.length>=2&&participants.length<=this.config.maxPlayers,'Se necesitan entre 2 y 8 participantes contando bots.');
        room.roundId=randomUUID();room.phase='playing';
        for(const item of room.players.values()){item.playing=participants.includes(item);item.privateData={};}
        const seats=participants.map(item=>({id:item.id,name:item.name,avatar:item.avatar,bot:Boolean(item.bot)}));
        room.game=deal(seats,{scores:type==='restart'?room.game.scores:{},wins:type==='restart'?room.game.wins:{},random:this.random,now:this.now});
        setHostDevice(client,seat,'player');
      }else if(type==='cancel'||type==='reset'){
        requireThat(type!=='reset'||room.phase==='results','No se puede reiniciar ahora.');
        for(const item of room.players.values())this.tokens.delete(item.token);
        room.players.clear();room.game=null;room.phase='lobby';room.roundId=randomUUID();room.settings={effects:true,botCount:0};
        for(const item of this.clients.values())if(item.roomId===room.id&&(type==='reset'||item.playerId)){item.role='guest';item.playerId=null;}
      }else throw new GameError('Acción desconocida.');
    }
    this.updateEmpty();this.emit();return {};
  }
  syncPhase(room){
    if(room.phase!=='playing'||!room.game?.result)return;
    room.phase='results';showHostResults(room.players,this.clients);
  }
  tick(){
    let changed=false;
    for(const room of this.rooms.values())if(room.phase==='playing'&&botStep(room.game,this.now)){this.syncPhase(room);changed=true;}
    if(changed)this.emit();
  }
  view(id){
    const client=this.clients.get(id)||{role:'guest',roomId:null},room=this.rooms.get(client.roomId),seat=room?.players.get(client.playerId);
    const player=client.role==='player'?seat:null;
    const publicPlayer=item=>({id:item.id,name:item.ready?item.name:'',avatar:item.ready?item.avatar:null,ready:item.ready,bot:Boolean(item.bot),online:Boolean(item.clientId||item.bot),playing:item.playing,wins:room?.game?.wins[item.id]||0});
    return {type:'state',role:client.role,host:Boolean(seat?.hostMode),rooms:[...this.rooms.values()].map(item=>({id:item.id,name:item.name,phase:item.phase,count:item.players.size})),
      room:room?{id:room.id,name:room.name,count:room.players.size}:null,phase:room?.phase||'lobby',roundId:room?.roundId||null,settings:room?{...room.settings}:null,
      players:room?[...room.players.values()].map(publicPlayer):[],game:publicMatch(room?.game),me:player?{...publicPlayer(player),avatar:player.avatar,privateData:privateHand(room?.game,player.id)}:null};
  }
  emit(){for(const id of this.clients.keys())this.notify(id,this.view(id));}
}
