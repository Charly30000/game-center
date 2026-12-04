import {board, boardFormats, colors, widths} from './drawing-tools.js';

const packetInterval = 60;

export function createDrawingBoard(canvas, action) {
  const context = canvas.getContext('2d');
  let turn, format, scale = 1, revision = 0, editable = false, resizing = false, stroke, flushTimer, sendTimer, resizeReady;
  let batches = [];
  let lastSent = -Infinity;
  const queue = [];
  const tool = {color: 0, width: widths[1]};

  function finishResizeWait() {
    const done = resizeReady;
    resizeReady = undefined;
    done?.();
  }

  function paint([color, width, points]) {
    const x = index => canvas.width / 2 + points[index] * scale;
    const y = index => canvas.height / 2 + points[index] * scale;
    context.strokeStyle = context.fillStyle = colors[color]?.[0] ?? '#000';
    context.lineWidth = width * scale;
    context.lineCap = context.lineJoin = 'round';
    context.beginPath();
    if (points.length === 2) {
      context.arc(x(0), y(1), context.lineWidth / 2, 0, 2 * Math.PI);
      context.fill();
    } else {
      context.moveTo(x(0), y(1));
      for (let index = 2; index < points.length; index += 2) context.lineTo(x(index), y(index + 1));
      context.stroke();
    }
  }

  function sendNext() {
    sendTimer = undefined;
    if (!queue.length) {
      finishResizeWait();
      return;
    }
    const delay = packetInterval - (performance.now() - lastSent);
    if (delay > 0) {
      sendTimer = setTimeout(sendNext, delay);
      return;
    }
    lastSent = performance.now();
    action('ink', queue.shift());
    if (queue.length) sendTimer = setTimeout(sendNext, packetInterval);
    else finishResizeWait();
  }

  function flush() {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    if (!stroke?.pending) return;
    const {color, width, points} = stroke;
    if (queue.length >= 8) queue.shift();
    queue.push({turn, color, width, points});
    stroke.points = points.slice(-2);
    stroke.pending = false;
    if (sendTimer === undefined) sendNext();
  }

  function stop() {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    const pointer = stroke?.pointer;
    stroke = undefined;
    if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
  }

  function discardInput() {
    stop();
    clearTimeout(sendTimer);
    sendTimer = undefined;
    queue.length = 0;
    resizing = false;
    finishResizeWait();
  }

  function sample(event) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {
      stop();
      return;
    }
    if (stroke.bounds && ['left', 'top', 'width', 'height'].some(key => stroke.bounds[key] !== bounds[key])) {
      flush();
      stop();
      return;
    }
    stroke.bounds = bounds;
    const scale = (offset, size) => Math.round(Math.max(0, Math.min(1, offset / size)) * board.coordinateLimit);
    const x = scale(event.clientX - bounds.left, bounds.width);
    const y = scale(event.clientY - bounds.top, bounds.height);
    const points = stroke.points;
    if (x === points.at(-2) && y === points.at(-1)) return;
    if (points.length >= board.batchSize * 2) points.splice(points.length - 2, 2);
    points.push(x, y);
    stroke.pending = true;
  }

  const listeners = new AbortController();
  const on = (name, handler) => canvas.addEventListener(name, handler, {signal: listeners.signal});
  on('pointerdown', event => {
    if (!editable || stroke || event.button !== 0) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    stroke = {pointer: event.pointerId, color: tool.color, width: tool.width, points: [], pending: false};
    sample(event);
    flushTimer = setTimeout(flush, packetInterval);
  });
  on('pointermove', event => {
    if (event.pointerId !== stroke?.pointer) return;
    const samples = event.getCoalescedEvents?.();
    for (const point of samples?.length ? samples : [event]) {
      if (!stroke) break;
      sample(point);
    }
    if (stroke?.pending) flushTimer ??= setTimeout(flush, packetInterval);
  });
  on('pointerup', event => {
    if (event.pointerId !== stroke?.pointer) return;
    sample(event);
    flush();
    stop();
  });
  on('pointercancel', stop);
  on('lostpointercapture', event => { if (event.pointerId === stroke?.pointer) stop(); });

  return {
    tool,
    update(nextTurn, nextFormat, nextScale, canDraw, snapshot) {
      const newTurn = nextTurn !== turn;
      const newFormat = format !== nextFormat;
      const newGeometry = newFormat || scale !== nextScale;
      if (newFormat) {
        format = nextFormat;
        const {width, height} = boardFormats[format];
        canvas.width = width;
        canvas.height = height;
        canvas.style.setProperty('--board-ratio', width / height);
      }
      scale = nextScale;
      if (newTurn || snapshot) {
        discardInput();
        turn = nextTurn;
        revision = snapshot?.revision ?? 0;
        batches = snapshot?.batches ?? [];
      }
      if (newGeometry || newTurn || snapshot) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        for (const batch of batches) paint(batch);
      }
      if (canDraw) resizing = false;
      else if (!resizing) discardInput();
      editable = canDraw;
      canvas.classList.toggle('editable', editable);
    },
    apply(event) {
      if (event.turn !== turn || event.revision !== revision + 1) return;
      revision = event.revision;
      if (event.batch) {
        batches.push(event.batch);
        paint(event.batch);
      } else {
        batches = [];
        context.clearRect(0, 0, canvas.width, canvas.height);
      }
    },
    prepareResize() {
      flush();
      stop();
      resizing = true;
      editable = false;
      canvas.classList.remove('editable');
      // La solicitud de formato sigue a los trazos anteriores en el WebSocket.
      if (!queue.length) return Promise.resolve();
      return new Promise(resolve => { resizeReady = resolve; });
    },
    clear() {
      discardInput();
      return action('clear', {turn});
    },
    disconnect: discardInput,
    dispose() {
      discardInput();
      listeners.abort();
    },
  };
}
