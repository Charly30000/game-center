import { randomUUID, randomBytes, randomInt } from 'node:crypto';
import { identifyDevice, setHostDevice, showHostResults } from '../../../server/host-device.mjs';
import { DEFAULT_ROOM_IDLE_MS } from '../../../server/inactivity.mjs';
import { shuffle, validateTicket } from './tickets.mjs';

export class GameError extends Error {
  constructor(message, code = 'INVALID_ACTION', details = {}) { super(message); this.code = code; this.details = details; }
}
const requireThat = (condition, message, code, details) => { if (!condition) throw new GameError(message, code, details); };
const MAX_PLAYERS = 40;
const LINE_ANNOUNCEMENT_MS = 5000;
const normalizeName = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ');

export class BingoGame {
  constructor({ tickets, notify = () => {}, revoke = () => {}, schedule = setTimeout, unschedule = clearTimeout, drawMs = 5000, now = () => performance.now(), random = () => randomInt(0, 0x100000000) / 0x100000000, roomIdleMs = DEFAULT_ROOM_IDLE_MS } = {}) {
    requireThat(Array.isArray(tickets) && tickets.length >= 5 && tickets.every(validateTicket), 'Catálogo de cartones inválido.');
    requireThat(new Set(tickets.map(ticket => ticket.join(','))).size === tickets.length, 'Hay cartones duplicados en el catálogo.');
    this.catalog = tickets; this.notify = notify; this.revoke = revoke;
    this.schedule = schedule; this.unschedule = unschedule; this.drawMs = drawMs; this.now = now; this.random = random;
    this.clients = new Map(); this.players = new Map(); this.settings = { cardsPerPlayer: 3, effects: true };
    this.roomIdleMs = roomIdleMs;
    this.emptySince = this.now();
    this.phase = 'lobby'; this.roundId = randomUUID(); this.called = []; this.current = null; this.winners = []; this.linePlayers = []; this.timer = null; this.drawEndsAt = null;
  }

  connect(clientId, input = {}) {
    this.collectRoom();
    requireThat(['guest', 'tv', 'player'].includes(input.role), 'Elige televisión o jugador.');
    let player = null;
    if (input.role === 'player') {
      if (input.token) {
        player = [...this.players.values()].find(item => item.token === input.token);
        requireThat(player, 'La sesión anterior ya no está disponible. Elige tu nombre o crea un jugador.', 'SESSION_EXPIRED');
        if (player.clientId && player.clientId !== clientId) player.token = randomBytes(32).toString('hex');
      } else if (input.claimPlayerId) {
        player = this.players.get(input.claimPlayerId);
        requireThat(player?.ready, 'Este jugador ya no está disponible.');
        requireThat(!player.clientId || input.force === true, 'Este jugador está conectado. ¿Quieres recuperar su sesión?', 'CONFIRM_TAKEOVER', { playerId: player.id });
        player.token = randomBytes(32).toString('hex');
      } else {
        requireThat(this.phase === 'lobby', 'La partida ya ha comenzado. Recupera un jugador existente.', 'GAME_STARTED');
        requireThat(this.players.size < MAX_PLAYERS, 'La sala admite hasta 40 jugadores.');
        player = { id: randomUUID(), token: randomBytes(32).toString('hex'), name: '', avatar: Math.floor(this.random() * 20), ready: false, wins: 0, cards: [], marks: [], continued: false, playing: false, clientId: null };
        this.players.set(player.id, player);
      }
    }
    // Resolver la recuperación antes de desvincular al cliente evita perder su borrador si falla.
    this.detach(clientId, false);
    if (player?.clientId && player.clientId !== clientId) {
      const previous = player.clientId;
      this.clients.delete(previous);
      this.revoke(previous);
    }
    if (player) { player.clientId = clientId; this.players.set(player.id, player); }
    this.clients.set(clientId, { role: identifyDevice(input, player), playerId: player?.id || null });
    this.updateEmpty();
    this.advanceIfReady();
    this.emit();
    return { token: player?.token, playerId: player?.id };
  }

  detach(clientId, emit = true) {
    const client = this.clients.get(clientId);
    this.clients.delete(clientId);
    const player = this.players.get(client?.playerId);
    if (player?.clientId === clientId) {
      player.clientId = null;
      if (!player.ready) this.players.delete(player.id);
    }
    if (emit) { this.updateEmpty(); this.advanceIfReady(); this.emit(); }
  }

  updateEmpty() {
    if ([...this.players.values()].some(player => player.clientId)) this.emptySince = null;
    else this.emptySince ??= this.now();
  }

  closeRoom() {
    this.toLobby(true);
    for (const client of this.clients.values()) { client.role = 'guest'; client.playerId = null; }
    this.emptySince = this.now();
    this.emit();
  }

  collectRoom() {
    if (this.emptySince !== null && this.now() - this.emptySince >= this.roomIdleMs) this.closeRoom();
  }

  action(clientId, type, payload = {}) {
    this.collectRoom();

    const client = this.clients.get(clientId);
    requireThat(client, 'Reconecta para continuar.', 'NOT_CONNECTED');
    const seat = this.players.get(client.playerId);
    if (type === 'switch-host-view') {
      requireThat(seat?.hostMode, 'Elige Jugador anfitrión para cambiar de vista.', 'FORBIDDEN');
      requireThat(payload.roundId === this.roundId, 'La partida ha cambiado.', 'STALE_ROUND');
      requireThat(payload.mode === 'tv' || payload.mode === 'player', 'Vista no válida.');
      setHostDevice(client, seat, payload.mode);
      this.emit(); return;
    }
    const player = client.role === 'player' ? seat : null;
    if (type === 'close-room') {
      requireThat(client.role === 'guest', 'Cierra la sala desde la selección de dispositivo.');
      requireThat(payload.roundId === this.roundId, 'La partida ha cambiado.', 'STALE_ROUND');
      return this.closeRoom();
    }
    if (type === 'profile') {

      requireThat(client.role === 'player' && player && this.phase === 'lobby', 'No puedes editar el jugador ahora.');
      requireThat(typeof payload.name === 'string', 'Introduce un nombre.');
      const name = normalizeName(payload.name);
      requireThat([...name].length >= 3 && [...name].length <= 40 && !/[\p{Cc}\p{Cf}]/u.test(name), 'El nombre debe tener entre 3 y 40 caracteres.');
      requireThat(![...this.players.values()].some(other => other.id !== player.id && other.ready && other.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es')), 'Este nombre ya está en uso.');
      requireThat(Number.isInteger(payload.avatar) && payload.avatar >= 0 && payload.avatar < 20, 'Selecciona un avatar válido.');
      player.name = name; player.avatar = payload.avatar; player.ready = true;
    } else if (type === 'settings') {
      this.requireTV(client); requireThat(this.phase === 'lobby', 'Las reglas se cambian antes de empezar.');
      if (payload.cardsPerPlayer !== undefined) {
        requireThat(Number.isInteger(payload.cardsPerPlayer) && payload.cardsPerPlayer >= 1 && payload.cardsPerPlayer <= 5, 'Elige entre 1 y 5 cartones.');
        this.settings.cardsPerPlayer = payload.cardsPerPlayer;
      }
      if (payload.effects !== undefined) { requireThat(typeof payload.effects === 'boolean', 'Opción inválida.'); this.settings.effects = payload.effects; }
    } else if (type === 'start') {
      this.requireTV(client); requireThat(this.phase === 'lobby', 'La partida ya ha comenzado.');
      this.startRound(); setHostDevice(client, seat, 'player');
    } else if (type === 'mark') {
      this.requireTurn(player, payload);
      requireThat(Number.isInteger(payload.card) && player.cards[payload.card], 'Cartón inválido.');
      requireThat(Number.isInteger(payload.number) && payload.number > 0 && this.called.includes(payload.number) && player.cards[payload.card].includes(payload.number), 'Este número todavía no se puede marcar.');
      const marks = player.marks[payload.card];
      if (!marks.includes(payload.number)) marks.push(payload.number);
      if (!this.pendingNumbers(player)) { player.continued = true; this.advanceIfReady(); }
    } else if (type === 'continue') {
      this.requireTurn(player, payload);
      requireThat(!this.pendingNumbers(player), 'Todavía tienes números por marcar en tus cartones.');
      player.continued = true; this.advanceIfReady();
    } else if (type === 'restart') {
      this.requireTV(client); requireThat(this.phase === 'results', 'La partida todavía no ha terminado.');
      requireThat([...this.players.values()].some(item => item.ready && item.clientId), 'Debe volver al menos un jugador para la revancha.');
      this.toLobby(false); this.startRound(); setHostDevice(client, seat, 'player');
    } else if (type === 'cancel') {
      this.requireTV(client); requireThat(this.phase !== 'lobby', 'No hay una partida en curso.');
      this.toLobby(true);
    } else if (type === 'reset') {
      this.requireTV(client); requireThat(this.phase === 'results', 'Solo se puede volver a selección al finalizar la partida.');
      this.toLobby(true);
      for (const connected of this.clients.values()) { connected.role = 'guest'; connected.playerId = null; }
    } else throw new GameError('Acción desconocida.');
    this.updateEmpty();
    this.emit();
  }

  requireTV(client) { requireThat(client.role === 'tv', 'Esta acción se controla desde la televisión.'); }
  requireTurn(player, payload) {
    requireThat(player?.playing && this.phase === 'marking', 'Espera a que salga la bola.');
    requireThat(payload.roundId === this.roundId && payload.turn === this.called.length, 'El turno ha cambiado. Vuelve a intentarlo.', 'STALE_TURN');
  }
  pendingNumbers(player) { return player.cards.some((card, i) => card.some(n => n && this.called.includes(n) && !player.marks[i].includes(n))); }

  startRound() {
    const players = [...this.players.values()].filter(player => player.ready);
    requireThat(players.some(player => player.clientId), 'Hace falta al menos un jugador confirmado y conectado.');
    requireThat(players.length * this.settings.cardsPerPlayer <= this.catalog.length, 'No hay suficientes cartones.');
    const tickets = shuffle(this.catalog, this.random);
    let offset = 0;
    for (const player of this.players.values()) {
      player.playing = players.includes(player); player.continued = false;
      player.cards = player.playing ? tickets.slice(offset, offset += this.settings.cardsPerPlayer).map(card => [...card]) : [];
      player.marks = player.cards.map(() => []);
      player.announcedLines = new Set();
    }
    this.roundId = randomUUID(); this.called = []; this.winners = []; this.linePlayers = [];
    this.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1), this.random);
    this.draw();
  }

  draw() {
    if (!this.bag.length) { this.finish([]); return; }
    this.phase = 'drawing'; this.current = null;
    for (const player of this.players.values()) player.continued = false;
    this.drawEndsAt = Date.now() + this.drawMs;
    this.drawDeadline = this.now() + this.drawMs;
    this.timer = this.schedule(() => {
      this.timer = null; this.current = this.bag.pop(); this.called.push(this.current);
      this.phase = 'marking'; this.drawEndsAt = null; this.emit();
    }, this.drawMs);
  }

  advanceIfReady() {
    if (this.phase !== 'marking') return;
    const participants = [...this.players.values()].filter(player => player.playing);
    const online = participants.filter(player => player.clientId);
    if (!online.length || online.some(player => !player.continued)) return;
    const winners = participants.filter(player => player.marks.some(marks => marks.length === 15));
    if (winners.length) { this.finish(winners); return; }

    const linePlayers = participants.filter(player => this.recordNewLines(player));
    if (!linePlayers.length) { this.draw(); return; }
    this.phase = 'line';
    this.linePlayers = linePlayers.map(player => player.id);
    this.timer = this.schedule(() => {
      this.timer = null;
      this.linePlayers = [];
      this.draw();
      this.emit();
    }, LINE_ANNOUNCEMENT_MS);
  }

  recordNewLines(player) {
    const previousCount = player.announcedLines.size;
    for (const [index, card] of player.cards.entries()) {
      const marks = player.marks[index];
      if (marks.length < 5) continue;
      for (let start = 0; start < card.length; start += 9) {
        const key = index * card.length + start;
        if (player.announcedLines.has(key)) continue;
        const row = card.slice(start, start + 9);
        if (row.every(number => number === 0 || marks.includes(number))) player.announcedLines.add(key);
      }
    }
    return player.announcedLines.size > previousCount;
  }

  finish(winners) {
    this.phase = 'results'; this.winners = winners.map(player => player.id);
    for (const player of winners) player.wins++;
    showHostResults(this.players, this.clients);
  }

  toLobby(clear) {
    if (this.timer !== null) this.unschedule(this.timer);
    this.timer = null; this.current = null; this.drawEndsAt = null; this.phase = 'lobby'; this.called = []; this.winners = []; this.linePlayers = []; this.roundId = randomUUID();
    for (const player of this.players.values()) { player.cards = []; player.marks = []; player.playing = false; player.continued = false; }
    if (clear) {
      this.players.clear(); this.settings = { cardsPerPlayer: 3, effects: true };
      for (const client of this.clients.values()) if (client.playerId) { client.role = 'guest'; client.playerId = null; }
    }
  }

  publicPlayers() {
    return [...this.players.values()].map(item => ({
      id: item.id, name: item.ready ? item.name : '', avatar: item.ready ? item.avatar : null,
      ready: item.ready, online: Boolean(item.clientId), wins: item.wins, playing: item.playing, continued: item.continued,
      bestMarked: Math.max(0, ...item.marks.map(marks => marks.length)),
    }));
  }

  view(clientId, players = this.publicPlayers()) {
    const client = this.clients.get(clientId) || { role: 'guest' };
    const seat = this.players.get(client.playerId);
    const player = client.role === 'player' ? seat : null;
    return {
      type: 'state', role: client.role, host: Boolean(seat?.hostMode), count: this.players.size, maxPlayers: MAX_PLAYERS, phase: this.phase, roundId: this.roundId, turn: this.called.length,
      settings: { ...this.settings }, current: this.current, called: [...this.called], drawEndsAt: this.drawEndsAt, drawDurationMs: this.drawMs,
      drawRemainingMs: this.phase === 'drawing' ? Math.max(0, Math.ceil(this.drawDeadline - this.now())) : null,
      winners: [...this.winners], linePlayers: [...this.linePlayers], players,
      me: player ? { id: player.id, name: player.name, avatar: player.avatar, ready: player.ready, playing: player.playing, cards: player.cards.map(card => [...card]), marks: player.marks.map(marks => [...marks]), continued: player.continued } : null,
    };
  }
  emit() {
    const players = this.publicPlayers();
    for (const clientId of this.clients.keys()) this.notify(clientId, this.view(clientId, players));
  }
}
