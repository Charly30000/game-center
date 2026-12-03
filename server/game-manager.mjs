import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findGame } from './catalog.mjs';
import { DEFAULT_GAME_IDLE_MS } from './inactivity.mjs';

const root = new URL('../', import.meta.url);

export class GameManager {
  constructor({ idleMs = Number(process.env.GAME_IDLE_MS || DEFAULT_GAME_IDLE_MS) } = {}) {
    this.idleMs = idleMs;
    this.runtimes = new Map();
    this.closing = false;
  }

  async launch(id, { reserve = false } = {}) {
    const game = findGame(id);
    if (!game || this.closing) throw new Error('Juego no disponible.');
    let runtime = this.runtimes.get(id);
    if (runtime?.retirement) {
      await runtime.retirement;
      return this.launch(id, { reserve });
    }
    if (!runtime) {
      runtime = { clients: 0, pending: 0, lastEmptyAt: Date.now() };
      this.runtimes.set(id, runtime);
      runtime.ready = this.start(game, runtime).catch(async error => {
        await this.retire(id, runtime);
        throw error;
      });
    }
    runtime.pending++;
    try {
      const endpoint = await runtime.ready;
      if (this.closing || runtime.retirement || this.runtimes.get(id) !== runtime) throw new Error('Juego no disponible.');
      if (reserve) runtime.clients++;
      runtime.lastEmptyAt = Date.now();
      return { ...endpoint, release: () => {
        if (!reserve) return;
        reserve = false;
        this.disconnected(runtime);
      } };
    } finally {
      runtime.pending--;
    }
  }

  async start(game, runtime) {
    const child = fork(fileURLToPath(new URL(game.entrypoint, root)), [], {
      cwd: fileURLToPath(root), execArgv: [], windowsHide: true,
    });
    runtime.child = child;
    runtime.closed = new Promise(resolve => {
      const onExit = () => {
        if (this.runtimes.get(game.id) === runtime) this.runtimes.delete(game.id);
        resolve();
      };
      child.once('exit', onExit);
      if (!child.pid) child.once('error', onExit);
    });
    let startTimeout;
    const port = await new Promise((resolve, reject) => {
      startTimeout = setTimeout(() => reject(new Error('El juego no ha terminado de arrancar.')), 25000);
      child.on('error', error => reject(error));
      child.once('exit', () => reject(new Error('El proceso del juego se ha cerrado.')));
      child.once('message', message => {
        if (Number.isInteger(message?.port) && message.port > 0 && message.port <= 65535) resolve(message.port);
        else reject(new Error('Puerto interno inválido.'));
      });
    }).finally(() => clearTimeout(startTimeout));
    const origin = 'http://127.0.0.1:' + port;
    const health = await fetch(origin + '/health', { signal: AbortSignal.timeout(1200) });
    if (!health.ok) throw new Error('El juego no ha confirmado su estado.');
    return { origin, socket: 'ws://127.0.0.1:' + port + '/socket' };
  }

  disconnected(runtime) {
    if (runtime.clients && --runtime.clients === 0) runtime.lastEmptyAt = Date.now();
  }

  retire(id, runtime) {
    runtime.retirement ??= (async () => {
      const { child, closed } = runtime;
      if (child) {
        const deadline = setTimeout(() => child.kill('SIGKILL'), 3000);
        try {
          if (child.connected) child.disconnect();
          await closed;
        } finally {
          clearTimeout(deadline);
        }
      }
      if (this.runtimes.get(id) === runtime) this.runtimes.delete(id);
    })();
    return runtime.retirement;
  }

  async collectIdle(now = Date.now()) {
    await Promise.all([...this.runtimes].filter(([, runtime]) =>
      !runtime.clients && !runtime.pending && now - runtime.lastEmptyAt >= this.idleMs
    ).map(([id, runtime]) => this.retire(id, runtime)));
  }

  async close() {
    this.closing = true;
    await Promise.all([...this.runtimes].map(([id, runtime]) => this.retire(id, runtime)));
  }
}
