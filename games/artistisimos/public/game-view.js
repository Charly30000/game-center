import {createDrawingBoard} from './drawing-board.js';
import {openGameDialog} from '/shared/host-view.js';
import {createDrawingToolbar} from './drawing-toolbar.js';
import {escape} from './views.js';
import {config} from './game-config.js';
import {bestBoardFormat} from './drawing-tools.js';

const scoreGainMs = 1450;

function playerList(players, game) {
  const {artistId, solved, scores} = game;
  const ranked = [...players].sort((a, b) => scores[b.id] - scores[a.id] || a.name.localeCompare(b.name, 'es'));
  return ranked.map(({avatar, name, online, id}, index) => {
    const status = id === artistId ? 'artist' : solved.includes(id) ? 'solved' : 'pending';
    const label = status === 'artist' ? 'Dibuja' : status === 'solved' ? 'Acertó' : 'Por acertar';
    return `<li data-player-id="${escape(id)}" data-status="${status}">
    <span class="rank-position">#${index + 1}</span>
    <img src="${config.avatars[avatar]}" alt="" width="32" height="32">
    <span class="rank-name" title="${escape(name)}">${escape(name)}<small>${label}${online ? '' : ' · Sin conexión'}</small></span>
    <span class="rank-score"><strong aria-label="${scores[id]} puntos">${scores[id]}</strong></span></li>`;
  }).join('');
}

function setMarkup(node, markup) {
  if (node.dataset.content !== markup) {
    node.innerHTML = markup;
    node.dataset.content = markup;
    return true;
  }
  return false;
}

function formatMask(mask) {
  const groups = [[]];
  for (const letter of mask) {
    if (letter === ' ') groups.push([]);
    else groups.at(-1).push(letter);
  }
  return groups.map(group => `<span class="clue-group">${group.map(letter =>
    `<span class="clue-letter ${letter ? 'revealed-letter' : ''}">${escape(letter ?? '')}</span>`).join('')}</span>`).join('');
}

export function createGameView(host, {action, sound}) {
  host.innerHTML = `
    <header class="studio-status">
      <div class="turn-info"><span data-round></span><strong data-role-info></strong></div>
      <div class="studio-word" role="status"></div>
      <div class="studio-clock"><span aria-hidden="true" class="clock-face"></span><time aria-label="Tiempo restante">0 s</time></div>
    </header>
    <div class="studio-arena">
      <section class="turn-roster" aria-labelledby="turn-roster-title"><h2 id="turn-roster-title">Clasificación</h2><ul tabindex="0"></ul></section>
      <div class="studio-board" hidden><canvas aria-label="Pizarra del dibujo"></canvas></div>
      <section class="word-choice" hidden>
        <h2>Elige qué dibujar</h2>
        <p>Dibuja sin escribir letras ni números.</p>
        <div class="word-options"></div>
      </section>
      <section class="guess-panel" hidden>
        <ul class="guess-chat" aria-label="Chat de intentos" role="log"></ul>
        <p class="guess-help">Escribe tu respuesta para intentar acertar.</p>
        <form class="guess-form">
          <input aria-label="Tu intento" placeholder="Tu intento" maxlength="100" required autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send">
          <button type="submit">Enviar</button>
        </form>
        <p class="guess-success" role="status" hidden></p>
      </section>
      <p class="turn-notice" hidden></p>
      <div class="artist-toolbar" hidden></div>
    </div>
    <div class="turn-announcement" role="status" hidden><strong></strong></div>
    <dialog class="guess-celebration" aria-labelledby="guess-celebration-title" aria-describedby="guess-celebration-points">
      <div class="guess-celebration-content">
        <span class="guess-celebration-mark" aria-hidden="true">✓</span>
        <h2 id="guess-celebration-title">¡Has acertado!</h2>
        <p id="guess-celebration-points"><strong></strong> puntos</p>
        <button type="button" autofocus>Continuar</button>
      </div>
    </dialog>`;
  const find = selector => host.querySelector(selector);
  const round = find('[data-round]');
  const roleInfo = find('[data-role-info]');
  const word = find('.studio-word');
  const time = find('time');
  const boardHost = find('.studio-board');
  const canvas = find('canvas');
  const toolbarHost = find('.artist-toolbar');
  const drawing = createDrawingBoard(canvas, action);
  const tools = createDrawingToolbar(toolbarHost, drawing);
  const choices = find('.word-choice');
  const options = find('.word-options');
  const guessPanel = find('.guess-panel');
  const chat = find('.guess-chat');
  const help = find('.guess-help');
  const form = find('.guess-form');
  const input = form.querySelector('input');
  const success = find('.guess-success');
  const celebration = find('.guess-celebration');
  const earnedPoints = celebration.querySelector('strong');
  const notice = find('.turn-notice');
  const roster = find('.turn-roster ul');
  const scoreGains = new Map();
  const scoreAnnouncement = document.createElement('span');
  scoreAnnouncement.className = 'sr-only';
  scoreAnnouncement.setAttribute('role', 'status');
  roster.parentElement.append(scoreAnnouncement);
  const announcement = find('.turn-announcement');
  let announcementTimer;
  let state, game, localDeadline, lastSecond, guessing = false, choosing = false, online = true;
  let requestedFormat;

  function dismissSuccess() {
    if (!celebration.open) return false;
    celebration.removeAttribute('aria-modal');
    celebration.close();
    return true;
  }

  celebration.querySelector('button').onclick = dismissSuccess;
  celebration.addEventListener('cancel', event => {
    event.preventDefault();
    dismissSuccess();
  });

  function syncDrawing(snapshot) {
    drawing.update(game.turn, game.format ?? 'standard', game.boardScale ?? 1,
      online && game.stage === 'drawing' && state.me?.id === game.artistId && Boolean(game.format) && !requestedFormat, snapshot);
  }

  async function prepareBoard() {
    if (!online || game?.stage !== 'drawing' || state.me?.id !== game.artistId || requestedFormat) return;
    const {width, height} = boardHost.getBoundingClientRect();
    if (!width || !height) return;
    const turn = game.turn;
    const format = bestBoardFormat(width, height);
    if (format === game.format) return;
    const request = {turn, format};
    requestedFormat = request;
    await drawing.prepareResize();
    if (requestedFormat !== request) return;
    if (!online || game.turn !== turn || game.stage !== 'drawing') {
      requestedFormat = undefined;
      drawing.disconnect();
      return;
    }
    const accepted = await action('board-format', request);
    if (requestedFormat !== request) return;
    requestedFormat = undefined;
    syncDrawing();
    if (accepted) void prepareBoard();
  }
  const resize = new ResizeObserver(prepareBoard);
  resize.observe(boardHost);

  function showArtist(artist, name) {
    clearTimeout(announcementTimer);
    announcement.firstElementChild.textContent = artist ? '¡Te toca dibujar!' : `Dibuja ${name}`;
    announcement.hidden = false;
    announcementTimer = setTimeout(() => { announcement.hidden = true; }, 2100);
  }

  function updateClock(playTick = false) {
    if (!game) return;
    const remaining = localDeadline - performance.now();
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    if (seconds === lastSecond) return;
    lastSecond = seconds;
    time.textContent = `${seconds} s`;
    time.setAttribute('aria-label', `Tiempo restante, ${seconds} segundos`);
    time.dateTime = `PT${seconds}S`;
    host.classList.toggle('time-low', game.stage === 'drawing' && seconds <= 10);
    if (playTick && online && game.stage === 'drawing' && seconds > 0 && seconds <= 5) sound('tick');
  }

  const clock = setInterval(() => updateClock(true), 100);
  options.onclick = async event => {
    const button = event.target.closest('button');
    if (!button || choosing) return;
    choosing = true;
    const buttons = [...options.querySelectorAll('button')];
    buttons.forEach(item => item.disabled = true);
    try { await action('choose-word', {turn: game.turn, index: Number(button.value)}); }
    finally {
      choosing = false;
      buttons.forEach(item => item.disabled = false);
    }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (guessing || !input.value.trim()) return;
    guessing = true;
    const text = input.value;
    try {
      if (await action('guess', {turn: game.turn, text}) && input.value === text) input.value = '';
    } finally { guessing = false; }
  };
  boardHost.addEventListener('pointerdown', tools.close);

  function renderRanking(players, previous) {
    const now = performance.now();
    const gained = [];
    if (previous && online) for (const {id, name} of players) {
      const points = game.scores[id] - (previous.scores[id] ?? game.scores[id]);
      if (points <= 0) continue;
      const recent = scoreGains.get(id);
      clearTimeout(recent?.timer);
      const total = points + (recent ? recent.points : 0);
      const timer = setTimeout(() => {
        scoreGains.delete(id);
        roster.querySelector(`[data-player-id="${CSS.escape(id)}"] .rank-gain`)?.remove();
      }, scoreGainMs);
      scoreGains.set(id, {points: total, started: now, timer});
      gained.push(`${name} suma ${points} puntos`);
    }

    const changed = setMarkup(roster, playerList(players, game));
    if (changed) for (const row of roster.children) {
      const gain = scoreGains.get(row.dataset.playerId);
      if (!gain) continue;
      const badge = document.createElement('span');
      badge.className = 'rank-gain';
      badge.textContent = `+${gain.points}`;
      badge.setAttribute('aria-hidden', 'true');
      badge.style.animationDelay = `-${now - gain.started}ms`;
      row.querySelector('.rank-score').append(badge);
    }
    if (gained.length) scoreAnnouncement.textContent = gained.join('. ');
  }

  function renderChat(players, solved, active) {
    const pinned = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 32;
    const names = new Map(players.map(player => [player.id, player.name]));
    const entries = game.chat.map(item => `<li class="${item.points ? 'correct-guess' : ''}">
      <strong>${escape(names.get(item.id))}</strong> ${item.points ? 'ha acertado' : escape(item.text)}</li>`);
    if (setMarkup(chat, entries.join('')) && pinned) chat.scrollTop = chat.scrollHeight;
    help.hidden = entries.length > 0 || !active;
    form.hidden = !active || solved;
    success.hidden = !solved;
    if (solved) {
      const points = game.chat.find(item => item.id === state.me.id && item.points)?.points;
      success.textContent = points ? `¡Has acertado! +${points} puntos` : '¡Has acertado!';
    }
  }

  return {
    update(next) {
      const previous = game;
      state = next;
      game = state.game;
      if (!game) return;
      const newTurn = game.turn !== previous?.turn;
      const newStage = newTurn || game.stage !== previous?.stage;
      const tv = state.role === 'tv';
      const artist = state.me?.id === game.artistId;
      const choosingWord = game.stage === 'choosing';
      const active = game.stage === 'drawing';
      const solved = game.solved.includes(state.me?.id);
      const players = state.players.filter(player => player.playing);
      const artistName = players.find(player => player.id === game.artistId)?.name ?? '';
      const personal = state.me?.privateData;
      const spectator = !tv && !state.me?.playing;
      host.dataset.layout = tv ? 'tv' : artist && !choosingWord ? 'artist' : 'player';
      host.dataset.stage = game.stage;
      host.classList.add('studio-effects');
      const score = tv ? game.scores[game.artistId] : game.scores[state.me?.id];
      round.textContent = `Ronda ${game.round}/${game.rounds}${score === undefined ? '' : ` · ${score} pt`}`;
      roleInfo.textContent = artist ? 'Tu turno' : choosingWord ? 'Elección de palabra' : `Dibuja ${artistName}`;
      roleInfo.title = roleInfo.textContent;

      const shownWord = game.answer || personal?.word;
      if (shownWord) {
        word.removeAttribute('aria-label');
        setMarkup(word, `<strong class="studio-answer">${escape(shownWord)}</strong>`);
      } else if (active) {
        word.setAttribute('aria-label', game.mask.map(letter => letter ?? 'letra oculta').join(' '));
        setMarkup(word, formatMask(game.mask));
      } else {
        word.removeAttribute('aria-label');
        setMarkup(word, '');
      }

      choices.hidden = !(artist && choosingWord);
      if (!choices.hidden && newStage) {
        setMarkup(options, personal.options.map((option, index) => `<button value="${index}">${escape(option)}</button>`).join(''));
      }
      toolbarHost.hidden = !(artist && active);
      canvas.setAttribute('aria-label', artist && active ? 'Pizarra para dibujar' : 'Pizarra del dibujo');
      boardHost.hidden = !(tv || artist && !choosingWord);
      if (newTurn) {
        dismissSuccess();
        requestedFormat = undefined;
        tools.reset();
        input.value = '';
        if (choosingWord) showArtist(artist, artistName);
      }

      guessPanel.hidden = tv || artist || choosingWord || spectator;
      if (!guessPanel.hidden) {
        renderChat(players, solved, active);
        if (solved && !newTurn && !previous.solved.includes(state.me.id)) {
          earnedPoints.textContent = `+${game.scores[state.me.id] - previous.scores[state.me.id]}`;
          if (!state.host) celebration.setAttribute('aria-modal', 'true');
          openGameDialog(celebration, state.host);
        }
        if (newStage && !form.hidden && !document.querySelector('[aria-modal="true"]')) {
          input.focus({preventScroll: true});
        }
      }
      notice.hidden = !spectator && (!choosingWord || artist);
      notice.textContent = spectator ? 'Confirma tu perfil cuando vuelva la sala de espera.'
        : choosingWord ? `${artistName} está eligiendo qué dibujar…` : '';
      roster.parentElement.hidden = !tv;
      if (tv) {
        roster.dataset.autoScroll = 'ranking';
        renderRanking(players, previous);
      }

      syncDrawing(state.drawing);
      void prepareBoard();

      localDeadline = performance.now() + Math.max(0, game.deadline - state.serverNow);
      if (newStage) lastSecond = undefined;
      updateClock();
      if (!online) return;
      if (newTurn) sound('turn');
      else if (game.solved.length > previous.solved.length) sound('solved');
      else if (newStage && game.stage === 'reveal') sound('reveal');
      else if (game.mask.filter(Boolean).length > previous.mask.filter(Boolean).length && !newStage) sound('hint');
    },
    dismissSuccess,
    apply(event) { if (event.roundId === state?.roundId) drawing.apply(event); },
    setOnline(value) {
      online = value;
      if (!online) {
        requestedFormat = undefined;
        drawing.disconnect();
      } else if (game) {
        syncDrawing();
        void prepareBoard();
      }
    },
    dispose() {
      dismissSuccess();
      clearInterval(clock);
      clearTimeout(announcementTimer);
      for (const {timer} of scoreGains.values()) clearTimeout(timer);
      scoreGains.clear();
      requestedFormat = undefined;
      resize.disconnect();
      drawing.dispose();
      host.replaceChildren();
    },
  };
}
