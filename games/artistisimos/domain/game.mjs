import {randomInt} from 'node:crypto';
import {requireThat} from './errors.mjs';
import words from '../data/words.json' with {type: 'json'};
import {board, boardFormats, colors, widths} from '../public/drawing-tools.js';

const selectionMs = 15000;
const drawingMs = 100000;
const revealMs = 4500;
const minGuessPoints = 10;
const speedBonus = 50;
const maxDrawingPoints = 18000;
const maxDrawingBatches = 4000;
const maxWorldExtent = 16000;
const hintTimes = [25000, 50000, 75000, 90000];

export function normalizeGuess(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')
    .replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/[\s-]+/gu, ' ').trim();
}

function shuffle(items, random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = random(index + 1);
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function reveal(match, now) {
  Object.assign(match.publicData, {
    stage: 'reveal',
    answer: match.word,
    deadline: now + revealMs,
  });
  match.privateData = {};
}

function startDrawing(match, index, now, random) {
  const game = match.publicData;
  const word = match.options[index];
  match.unusedOptions.push(...match.options.filter((_, position) => position !== index));
  const letters = [...word].flatMap((character, position) => /\p{L}/u.test(character) ? [position] : []);
  match.word = word;
  match.hints = shuffle(letters, random).slice(0, Math.min(4, Math.floor(letters.length / 2)));
  match.hintsShown = 0;
  match.privateData = {[game.artistId]: {word}};
  Object.assign(game, {
    stage: 'drawing',
    deadline: now + drawingMs,
    mask: [...word].map(character => /\p{L}/u.test(character) ? null : character),
  });
}

function nextTurn(match, now, random) {
  const game = match.publicData;
  match.turn++;
  if (match.deck.length < 3) match.deck.push(...shuffle(match.unusedOptions.splice(0), random));
  match.options = match.deck.splice(0, 3);
  match.word = null;
  match.drawing = {revision: 0, batches: []};
  match.pointCount = 0;
  match.drawingExtent = [0, 0];
  match.lastGuess = {};
  match.guessPoints = 0;
  const artistId = match.order[match.turn % match.order.length];
  match.privateData = {[artistId]: {options: match.options}};
  Object.assign(game, {
    turn: match.turn + 1,
    round: Math.floor(match.turn / match.order.length) + 1,
    artistId,
    format: null,
    boardScale: 1,
    stage: 'choosing',
    deadline: now + selectionMs,
    mask: [],
    answer: null,
    solved: [],
    chat: [],
  });
}

function ranking(game) {
  const best = Math.max(...Object.values(game.scores));
  return {winners: best ? Object.keys(game.scores).filter(id => game.scores[id] === best) : [], scores: game.scores};
}

function guess(match, id, text, now) {
  const game = match.publicData;
  requireThat(!game.solved.includes(id), 'Ya has acertado esta palabra.');
  requireThat(typeof text === 'string' && text.length <= 100, 'Escribe un intento de hasta 100 caracteres.');
  const cleaned = text.trim().replace(/\s+/gu, ' ');
  const normalized = normalizeGuess(cleaned);
  requireThat(normalized, 'Escribe un intento.');
  requireThat(now - (match.lastGuess[id] ?? -Infinity) >= 450, 'Espera un momento antes de enviar otro intento.');
  match.lastGuess[id] = now;
  if (normalized !== normalizeGuess(match.word)) {
    game.chat.push({id, text: cleaned});
    if (game.chat.length > 40) game.chat.shift();
    return;
  }
  const remaining = Math.max(0, Math.min(drawingMs, game.deadline - now));
  const points = minGuessPoints + Math.round(speedBonus * remaining / drawingMs);
  game.solved.push(id);
  game.scores[id] += points;
  const artistPoints = total => Math.round(total / (2 * (match.order.length - 1)));
  game.scores[game.artistId] += artistPoints(match.guessPoints + points) - artistPoints(match.guessPoints);
  match.guessPoints += points;
  game.chat.push({id, points});
  if (game.chat.length > 40) game.chat.shift();
  if (game.solved.length === match.order.length - 1) reveal(match, now);
}

function ink(match, type, payload) {
  const drawing = match.drawing;
  if (type === 'clear') {
    drawing.batches = [];
    match.pointCount = 0;
    match.drawingExtent = [0, 0];
    return {revision: ++drawing.revision, batch: null};
  }
  const {color, width, points} = payload;
  requireThat(Number.isInteger(color) && color >= 0 && color < colors.length
    && widths.includes(width), 'Herramienta de dibujo inválida.');
  requireThat(Array.isArray(points) && points.length >= 2 && points.length <= board.batchSize * 2
    && points.length % 2 === 0 && points.every(point => Number.isInteger(point) && point >= 0 && point <= board.coordinateLimit),
  'Trazo inválido.');
  requireThat(match.pointCount + points.length / 2 <= maxDrawingPoints && drawing.batches.length < maxDrawingBatches, 'La pizarra está llena. Puedes limpiarla para seguir dibujando.');
  const game = match.publicData;
  const size = boardFormats[game.format ?? 'standard'];
  const axes = [size.width, size.height];
  const worldWidth = Math.round(width / game.boardScale);
  const extent = [...match.drawingExtent];
  const worldPoints = points.map((point, index) => {
    const axis = index % 2;
    const value = Math.round((point / board.coordinateLimit - .5) * axes[axis] / game.boardScale);
    extent[axis] = Math.max(extent[axis], Math.abs(value) + worldWidth / 2);
    return value;
  });
  requireThat(extent.every(value => value <= maxWorldExtent), 'El dibujo ocupa todo el espacio. Puedes borrar la pizarra para continuar.');
  const batch = [color, worldWidth, worldPoints];
  match.drawingExtent = extent;
  match.pointCount += points.length / 2;
  drawing.batches.push(batch);
  return {revision: ++drawing.revision, batch};
}

function changeBoardFormat(match, format) {
  requireThat(typeof format === 'string' && Object.hasOwn(boardFormats, format), 'Formato de pizarra inválido.');
  const game = match.publicData;
  if (game.format === format) return;
  const {width, height} = boardFormats[format];
  const [extentX, extentY] = match.drawingExtent;
  game.format = format;
  game.boardScale = Math.min(1, width / (2 * extentX), height / (2 * extentY));
}

export function createRules({random = randomInt, vocabulary = words} = {}) {
  return {
    initialSettings: () => ({rounds: 3}),
    updateSettings(current, changes) {
      requireThat(Object.keys(changes).every(key => key === 'rounds'), 'Configuración desconocida.');
      const {rounds = current.rounds} = changes;
      requireThat(Number.isInteger(rounds) && rounds >= 1 && rounds <= 5, 'Elige entre 1 y 5 rondas.');
      return {...current, rounds};
    },
    start({players, settings, previous, now}) {
      const order = shuffle(players.map(player => player.id), random);
      const turns = order.length * settings.rounds;
      requireThat(vocabulary.length >= turns + 2, 'Faltan palabras para preparar esta partida.');
      const remaining = previous ? [...previous.deck, ...previous.unusedOptions] : [];
      const deck = remaining.length >= turns + 2 ? shuffle(remaining, random) : shuffle(vocabulary, random);
      const match = {
        order, deck, unusedOptions: [], turn: -1,
        publicData: {rounds: settings.rounds, scores: Object.fromEntries(order.map(id => [id, 0]))},
      };
      nextTurn(match, now, random);
      return match;
    },
    tick(match, now) {
      const game = match.publicData;
      if (now >= game.deadline) {
        if (game.stage === 'choosing') startDrawing(match, 0, now, random);
        else if (game.stage === 'drawing') reveal(match, now);
        else if (game.turn === match.order.length * game.rounds) return {result: ranking(game)};
        else nextTurn(match, now, random);
        return {changed: true};
      }
      if (game.stage !== 'drawing') return {};
      const elapsed = drawingMs - (game.deadline - now);
      let changed = false;
      while (match.hintsShown < match.hints.length && elapsed >= hintTimes[match.hintsShown]) {
        const index = match.hints[match.hintsShown++];
        game.mask[index] = [...match.word][index];
        changed = true;
      }
      return {changed};
    },
    action({match, player, role, type, payload, now}) {
      const game = match.publicData;
      requireThat(role === 'player', 'Esta acción se controla desde el jugador.', 'FORBIDDEN');
      requireThat(payload.turn === game.turn, 'El turno ha cambiado.', 'STALE_TURN');
      const artist = player.id === game.artistId;
      if (type === 'board-format') {
        requireThat(artist && ['choosing', 'drawing'].includes(game.stage), 'Solo el artista puede preparar la pizarra.', 'FORBIDDEN');
        changeBoardFormat(match, payload.format);
        return {};
      }
      if (type === 'choose-word') {
        requireThat(artist && game.stage === 'choosing', 'No puedes elegir palabra ahora.', 'FORBIDDEN');
        requireThat(Number.isInteger(payload.index) && payload.index >= 0 && payload.index < match.options.length, 'Elige una palabra válida.');
        startDrawing(match, payload.index, now, random);
        return {};
      }
      requireThat(game.stage === 'drawing', 'El turno de dibujo no está activo.');
      if (type === 'ink' || type === 'clear') {
        requireThat(artist, 'Solo el artista puede dibujar.', 'FORBIDDEN');
        return {drawing: ink(match, type, payload)};
      }
      requireThat(type === 'guess' && !artist, 'No puedes enviar un intento ahora.', 'FORBIDDEN');
      guess(match, player.id, payload.text, now);
      return {};
    },
  };
}
