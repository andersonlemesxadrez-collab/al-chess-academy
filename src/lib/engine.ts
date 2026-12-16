/** Cliente do Stockfish (WASM em Web Worker), com várias linhas, fila e cancelamento. */
export interface Line {
  /** centipeões do ponto de vista das BRANCAS (mate = ±(10000 − n)) */
  cp: number;
  /** mate em n, ponto de vista das brancas */
  mate: number | null;
  pv: string[];
}
export interface SearchResult {
  best: string;
  lines: Line[];
  depth: number;
}
export interface SearchOpts {
  depth?: number;
  movetime?: number;
  multipv?: number;
  /** limita a força pela própria engine (1320–3190) */
  elo?: number;
  signal?: AbortSignal;
  onInfo?: (r: SearchResult) => void;
}

export class Engine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private listeners = new Set<(l: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private last: Record<string, string> = {};
  /** memória da engine em MB: mais memória, análise longa mais forte */
  constructor(private hash = 16) {}

  private post(c: string) {
    this.worker?.postMessage(c);
  }
  private wait(match: (l: string) => boolean, ms?: number): Promise<string> {
    return new Promise((res, rej) => {
      const t = ms ? setTimeout(() => { this.listeners.delete(fn); rej(new Error('O Stockfish não respondeu.')); }, ms) : undefined;
      const fn = (l: string) => {
        if (!match(l)) return;
        clearTimeout(t);
        this.listeners.delete(fn);
        res(l);
      };
      this.listeners.add(fn);
    });
  }
  init(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const url = new URL('stockfish-19-lite-single.js', document.baseURI).href;
      this.worker = new Worker(url);
      const failed = new Promise<never>((_, rej) => {
        this.worker!.onerror = () => rej(new Error('Não foi possível carregar o Stockfish.'));
      });
      this.worker.onmessage = (e) => {
        for (const l of String(e.data).split('\n')) {
          const s = l.trim();
          if (s) [...this.listeners].forEach((f) => f(s));
        }
      };
      this.last = {};
      const ok = this.wait((l) => l === 'uciok', 30000);
      this.post('uci');
      await Promise.race([ok, failed]);
      this.set('Hash', this.hash);
      const r = this.wait((l) => l === 'readyok', 15000);
      this.post('isready');
      await r;
    })();
    this.ready.catch(() => {
      this.worker?.terminate();
      this.worker = null;
      this.ready = null;
    });
    return this.ready;
  }
  private set(name: string, value: string | number | boolean) {
    const v = String(value);
    if (this.last[name] === v) return;
    this.last[name] = v;
    this.post(`setoption name ${name} value ${v}`);
  }

  search(fen: string, o: SearchOpts = {}): Promise<SearchResult> {
    const run = async (): Promise<SearchResult> => {
      await this.init();
      if (o.signal?.aborted) throw new DOMException('cancelado', 'AbortError');
      const white = fen.split(' ')[1] === 'w' ? 1 : -1;
      const n = o.multipv ?? 1;
      this.set('MultiPV', n);
      this.set('UCI_LimitStrength', !!o.elo);
      if (o.elo) this.set('UCI_Elo', Math.round(Math.max(1320, Math.min(3190, o.elo))));
      const res: SearchResult = { best: '', lines: [], depth: 0 };
      const info = (l: string) => {
        if (!l.startsWith('info') || l.includes('bound')) return;
        const m = l.match(/ depth (\d+).*? multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/);
        if (!m) return;
        const raw = Number(m[4]);
        const mate = m[3] === 'mate' ? raw * white : null;
        const cp = m[3] === 'cp' ? raw * white : raw === 0 ? -white * 10000 : Math.sign(raw) * (10000 - Math.abs(raw)) * white;
        res.lines[Number(m[2]) - 1] = { cp, mate, pv: m[5].split(' ') };
        res.depth = Number(m[1]);
        if (Number(m[2]) === n) o.onInfo?.({ ...res, lines: res.lines.filter(Boolean) });
      };
      this.listeners.add(info);
      const stop = () => this.post('stop');
      o.signal?.addEventListener('abort', stop);
      try {
        const done = this.wait((l) => l.startsWith('bestmove'));
        this.post(`position fen ${fen}`);
        this.post(`go${o.depth ? ` depth ${o.depth}` : ''}${o.movetime ? ` movetime ${o.movetime}` : o.depth ? '' : ' movetime 1000'}`);
        const b = await done;
        if (o.signal?.aborted) throw new DOMException('cancelado', 'AbortError');
        res.best = b.split(' ')[1] ?? '';
        if (res.best === '(none)') res.best = '';
        res.lines = res.lines.filter(Boolean);
        return res;
      } finally {
        this.listeners.delete(info);
        o.signal?.removeEventListener('abort', stop);
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }
  newGame() {
    this.queue = this.queue.then(() => this.init()).then(() => this.post('ucinewgame')).catch(() => undefined);
  }
}

let bot: Engine | null = null;
let coach: Engine | null = null;
/** Motor que joga como bot. */
export const botEngine = () => (bot ??= new Engine());
/** Motor das análises, dicas e barra de avaliação (separado, para não atrasar o bot). */
export const coachEngine = () => (coach ??= new Engine(phone() ? 32 : 128));
const phone = () => matchMedia('(pointer: coarse)').matches;

let pool: Engine[] = [];
/** Vários Stockfish ao mesmo tempo, para a análise de partida. Usa metade dos núcleos, para o aparelho continuar leve. */
export function enginePool(): Engine[] {
  if (!pool.length) {
    const n = Math.max(1, Math.min(phone() ? 2 : 4, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    pool = Array.from({ length: n }, () => new Engine(phone() ? 16 : 64));
  }
  return pool;
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/** Chance de vitória das brancas, 0–100 (mesma curva usada pelos grandes sites). */
export const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
export const fmtEval = (l?: { cp: number; mate: number | null }) =>
  !l ? '0,0' : l.mate !== null && l.mate !== undefined ? (l.mate === 0 ? '#' : `M${Math.abs(l.mate)}`) : `${l.cp > 0 ? '+' : l.cp < 0 ? '−' : ''}${(Math.abs(l.cp) / 100).toFixed(1).replace('.', ',')}`;
