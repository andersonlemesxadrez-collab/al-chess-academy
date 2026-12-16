import type { Chess, Move } from 'chess.js';
import type { BotConfig, GoalType, Side, StyleId } from '../types';
import { botEngine } from './engine';
import type { Line } from './engine';
import { buildBook, linesOf, posKey } from './openings';
import type { Book } from './openings';
import { PIECE_VALUE, START_FEN, mk } from './pgn';

/* ------------------------------------------------------------------ */
/* Personagens                                                          */
/* ------------------------------------------------------------------ */
export interface Persona {
  id: string;
  name: string;
  elo: number;
  style: StyleId;
  /** cores do robô 3D */
  look: { body: string; trim: string; glow: string; head: 'box' | 'dome' | 'tv' | 'knight'; extra?: string };
  bio: string;
  says: { start: string; check: string; capture: string; win: string; lose: string; praise: string };
}
export const PERSONAS: Persona[] = [
  { id: 'pingo', name: 'Pingo', elo: 400, style: 'neutral', look: { body: '#7dd3fc', trim: '#ffffff', glow: '#0ea5e9', head: 'dome' }, bio: 'Acabou de aprender. Esquece peças pelo caminho.',
    says: { start: 'Oi! Eu aprendi xadrez ontem. Vamos?', check: 'Xeque! Acertei?', capture: 'Peguei uma!', win: 'Ganhei? Que sorte!', lose: 'Você joga muito bem!', praise: 'Uau, que lance!' } },
  { id: 'faisca', name: 'Faísca', elo: 700, style: 'early_queen', look: { body: '#fb923c', trim: '#fff7ed', glow: '#facc15', head: 'tv' }, bio: 'Sai correndo com a dama. Dá para castigar.',
    says: { start: 'Minha dama não gosta de esperar!', check: 'Xeque! Cuidado!', capture: 'Zás! Minha.', win: 'Rápido como um raio!', lose: 'Ai, saí cedo demais com a dama…', praise: 'Eita, não vi essa!' } },
  { id: 'tronco', name: 'Tronco', elo: 1000, style: 'defensive', look: { body: '#4ade80', trim: '#14532d', glow: '#bbf7d0', head: 'box' }, bio: 'Devagar e sempre. Difícil de derrubar.',
    says: { start: 'Sem pressa. Vou me defender.', check: 'Xeque, com calma.', capture: 'Esta fica comigo.', win: 'Paciência vence.', lose: 'Você achou a rachadura no muro!', praise: 'Boa ideia.' } },
  { id: 'ventania', name: 'Ventania', elo: 1300, style: 'aggressive', look: { body: '#f43f5e', trim: '#1f2937', glow: '#fecdd3', head: 'knight' }, bio: 'Ataca o rei sem parar.',
    says: { start: 'Proteja o seu rei!', check: 'Xeque! E vem mais.', capture: 'Abrindo caminho!', win: 'Ataque perfeito!', lose: 'Defesa de respeito!', praise: 'Essa doeu.' } },
  { id: 'cavalaria', name: 'Cavalaria', elo: 1500, style: 'knights', look: { body: '#a78bfa', trim: '#f5f3ff', glow: '#c4b5fd', head: 'knight' }, bio: 'Adora cavalos e garfos.',
    says: { start: 'Conte os saltos dos meus cavalos.', check: 'Xeque em L!', capture: 'Pulei em cima!', win: 'Garfo servido!', lose: 'Fiquei sem cavalos…', praise: 'Salto bonito!' } },
  { id: 'balanca', name: 'Balança', elo: 1700, style: 'positional', look: { body: '#94a3b8', trim: '#0f172a', glow: '#38bdf8', head: 'box' }, bio: 'Melhora as peças aos poucos.',
    says: { start: 'Cada peça tem a sua melhor casa.', check: 'Xeque, com propósito.', capture: 'A estrutura agradece.', win: 'Plano cumprido.', lose: 'Seu plano foi melhor.', praise: 'Lance sólido.' } },
  { id: 'pirata', name: 'Gambito', elo: 1900, style: 'gambit', look: { body: '#1e293b', trim: '#f59e0b', glow: '#fbbf24', head: 'dome', extra: 'pirate' }, bio: 'Entrega material para atacar.',
    says: { start: 'Aceita um peão de presente?', check: 'Xeque, marujo!', capture: 'Tesouro!', win: 'O baú é meu!', lose: 'Naufraguei!', praise: 'Pelas barbas!' } },
  { id: 'mestre', name: 'Mestre Quartzo', elo: 2300, style: 'neutral', look: { body: '#f8fafc', trim: '#b45309', glow: '#f59e0b', head: 'dome', extra: 'crown' }, bio: 'Joga como um mestre experiente.',
    says: { start: 'Vamos aprender juntos.', check: 'Xeque.', capture: 'Cálculo exato.', win: 'Reveja a partida comigo.', lose: 'Extraordinário. Parabéns!', praise: 'Muito bem calculado.' } },
  { id: 'titan', name: 'Titã', elo: 3200, style: 'neutral', look: { body: '#111827', trim: '#22d3ee', glow: '#22d3ee', head: 'tv', extra: 'visor' }, bio: 'Força máxima do Stockfish.',
    says: { start: 'Iniciando cálculo.', check: 'Xeque.', capture: 'Material obtido.', win: 'Resultado previsto.', lose: 'Impossível. Verificando…', praise: 'Lance ótimo detectado.' } },
];
export const persona = (id?: string) => PERSONAS.find((p) => p.id === id) ?? PERSONAS[4];

export const STYLES: { id: StyleId; name: string; about: string }[] = [
  { id: 'neutral', name: 'Natural', about: 'Joga o que achar melhor, dentro do nível.' },
  { id: 'aggressive', name: 'Atacante', about: 'Procura xeques e leva as peças para perto do rei.' },
  { id: 'defensive', name: 'Defensor', about: 'Faz roque, protege tudo e evita riscos.' },
  { id: 'positional', name: 'Posicional', about: 'Centro, desenvolvimento e boas casas.' },
  { id: 'trader', name: 'Trocador', about: 'Troca peças sempre que pode e vai para o final.' },
  { id: 'complicator', name: 'Complicador', about: 'Evita trocas e mantém a tensão.' },
  { id: 'gambit', name: 'Gambiteiro', about: 'Oferece material em troca de iniciativa.' },
  { id: 'early_queen', name: 'Dama cedo', about: 'Sai com a dama na abertura. Bom para treinar o castigo.' },
  { id: 'pawn_storm', name: 'Avalanche de peões', about: 'Empurra os peões para cima do adversário.' },
  { id: 'knights', name: 'Cavaleiro', about: 'Prefere cavalos e procura garfos.' },
];

export const GOALS: { id: GoalType; name: string; n?: string }[] = [
  { id: 'play', name: 'Só jogar a partida até o fim' },
  { id: 'win', name: 'Vencer' },
  { id: 'draw', name: 'Empatar ou vencer' },
  { id: 'survive', name: 'Resistir', n: 'lances' },
  { id: 'mate_in', name: 'Dar mate em até', n: 'lances' },
  { id: 'promote', name: 'Promover um peão' },
];
export function goalText(c: BotConfig): string {
  switch (c.goal) {
    case 'win': return 'Vença a partida';
    case 'draw': return 'Empate ou vença';
    case 'survive': return `Resista por ${c.goalN} lances sem levar mate`;
    case 'mate_in': return `Dê mate em até ${c.goalN} ${c.goalN === 1 ? 'lance' : 'lances'}`;
    case 'promote': return 'Promova um peão';
    default: return 'Jogue até o fim';
  }
}

export const DEFAULT_BOT: BotConfig = {
  persona: 'tronco', elo: 1000, adaptive: 'off', style: 'neutral', styleForce: 60, openings: [], lines: [], strict: false,
  playerColor: 'w', goal: 'play', goalN: 20, undo: 0, hints: 0, evalBar: false, blunderGuard: false, clock: null, attempts: 1,
};

const OLD_LEVELS: Record<string, [number, string]> = {
  beginner: [1000, 'tronco'], intermediate: [1600, 'balanca'], advanced: [2200, 'mestre'], master: [2600, 'mestre'], superhuman: [3200, 'titan'],
};
/** Lê a configuração do bot, inclusive das atividades criadas na versão antiga. */
export function botConfig(data: any, overrides?: Partial<BotConfig>): BotConfig {
  const d = data ?? {};
  const c: BotConfig = { ...DEFAULT_BOT, ...(d.bot ?? {}) };
  if (!d.bot) {
    if (typeof d.botLevel === 'string' && OLD_LEVELS[d.botLevel]) [c.elo, c.persona] = OLD_LEVELS[d.botLevel];
    else if (typeof d.botLevel === 'number') {
      c.elo = Math.round((400 + (Math.max(1, Math.min(20, d.botLevel)) - 1) * 147) / 50) * 50;
      c.persona = [...PERSONAS].reverse().find((p) => p.elo <= c.elo)?.id ?? 'pingo';
    }
    const f = d.startFen || d.initialFen;
    if (f && f !== START_FEN) c.startFen = f;
    if (['w', 'b', 'random'].includes(d.playerColor)) c.playerColor = d.playerColor;
  }
  return { ...c, ...(overrides ?? {}) };
}
export const botName = (c: BotConfig) => c.name?.trim() || persona(c.persona).name;

/* ------------------------------------------------------------------ */
/* Cérebro                                                              */
/* ------------------------------------------------------------------ */
const lerp = (x: number, pts: [number, number][]) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++)
    if (x <= pts[i][0]) {
      const [a, b] = [pts[i - 1], pts[i]];
      return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    }
  return pts[pts.length - 1][1];
};

const dist = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));
export function kingSquare(g: Chess, c: Side): string {
  for (const row of g.board()) for (const p of row) if (p && p.type === 'k' && p.color === c) return p.square;
  return c === 'w' ? 'e1' : 'e8';
}

/** Hábitos de abertura que até um iniciante tem: centro e desenvolvimento antes dos peões da beirada. */
function openingSense(m: Move): number {
  const file = m.to[0];
  if (m.captured) return 0;
  if (m.piece === 'p') return 'de'.includes(file) ? 55 : file === 'c' ? 25 : 'ah'.includes(file) ? -90 : 'fg'.includes(file) ? -35 : -10;
  if (m.piece === 'n') return 'ah'.includes(file) ? -80 : 35;
  if (m.piece === 'b') return 30;
  if (m.piece === 'q') return -50;
  return /O-O/.test(m.san) ? 60 : -70;
}

/** Bônus do estilo, em centipeões, para um lance. */
export function styleBonus(g: Chess, m: Move, style: StyleId, ply: number): number {
  if (style === 'neutral') return 0;
  const foe: Side = m.color === 'w' ? 'b' : 'w';
  const ek = kingSquare(g, foe);
  const check = /[+#]/.test(m.san);
  const near = dist(m.from, ek) - dist(m.to, ek);
  const castle = /O-O/.test(m.san);
  const fwd = (Number(m.to[1]) - Number(m.from[1])) * (m.color === 'w' ? 1 : -1);
  const center = ['d4', 'e4', 'd5', 'e5'].includes(m.to) ? 1 : ['c4', 'f4', 'c5', 'f5', 'c3', 'f3', 'c6', 'f6'].includes(m.to) ? 0.5 : 0;
  const develop = ply < 24 && (m.piece === 'n' || m.piece === 'b') && (m.from[1] === '1' || m.from[1] === '8') ? 1 : 0;
  const cap = m.captured ? PIECE_VALUE[m.captured] : 0;
  const own = PIECE_VALUE[m.piece];
  const after = mk(m.after);
  const attacked = after.isAttacked(m.to, foe);
  switch (style) {
    case 'aggressive':
      return (check ? 70 : 0) + near * 14 + (cap ? 25 : 0) + (m.piece === 'p' && dist(m.to, ek) <= 3 ? 30 : 0) - (m.captured === 'q' && m.piece === 'q' ? 90 : 0) - (fwd < 0 ? 35 : 0);
    case 'defensive':
      return (castle ? 110 : 0) + (attacked ? -45 : 15) - Math.max(0, fwd) * 7 - (m.piece === 'p' && dist(m.from, kingSquare(g, m.color)) <= 2 && ply > 10 ? 40 : 0) + (develop ? 20 : 0);
    case 'positional':
      return center * 35 + develop * 40 + (castle ? 70 : 0) - (m.piece === 'q' && ply < 16 ? 50 : 0) + (m.piece === 'r' && !g.board().some((r) => r.some((p) => p?.type === 'p' && p.square[0] === m.to[0])) ? 45 : 0);
    case 'trader':
      return cap ? (cap >= own ? 110 : 0) + own * 4 : 0;
    case 'complicator':
      return (cap && cap === own ? -100 : 0) + (m.piece !== 'p' && !cap ? 8 : 0) + (check ? 15 : 0);
    case 'gambit':
      return (attacked && !cap && m.piece === 'p' ? 75 : 0) + near * 10 + (check ? 45 : 0) + develop * 40 + (m.captured === 'p' && ply < 20 ? -25 : 0);
    case 'early_queen':
      return m.piece === 'q' && ply < 24 ? 130 + (check ? 50 : 0) : ply < 6 && (m.san === 'e4' || m.san === 'e5') ? 120 : 0;
    case 'pawn_storm':
      return m.piece === 'p' ? 45 + fwd * 15 : 0;
    case 'knights': {
      if (m.piece !== 'n') return m.captured === 'n' ? 40 : 0;
      const probe = mk(after.fen().replace(/ [wb] /, ` ${m.color} `).replace(/ [a-h][36] /, ' - '));
      const hits = probe.moves({ square: m.to, verbose: true }).filter((x) => x.captured && PIECE_VALUE[x.captured] >= 5 || x.captured === 'k').length;
      return 45 + center * 25 + hits * 45;
    }
  }
  return 0;
}

export interface BotMove { from: string; to: string; promotion?: string; san: string; book: boolean; evalCp?: number }

export class BotBrain {
  readonly book: Book | null;
  readonly hasBook: boolean;
  private last: Line | null = null;
  constructor(readonly cfg: BotConfig, readonly color: Side, readonly studentRating = 1000) {
    const standard = !cfg.startFen || cfg.startFen === START_FEN;
    const lines = [...cfg.lines, ...(standard ? linesOf(cfg.openings) : [])];
    this.hasBook = lines.length > 0;
    this.book = this.hasBook ? buildBook(lines, cfg.startFen) : null;
  }
  /** Lances do repertório nesta posição (para o bot ou para conferir o aluno). */
  bookMoves(fen: string): string[] {
    return this.book?.get(posKey(fen)) ?? [];
  }
  /** Nível efetivo, com a adaptação ligada. */
  effectiveElo(): number {
    const { cfg } = this;
    let e = cfg.adaptive === 'student' ? this.studentRating + 50 : cfg.elo;
    if (cfg.adaptive === 'game' && this.last) {
      const mine = this.color === 'w' ? this.last.cp : -this.last.cp;
      // Ganhando muito: alivia. Perdendo: aperta um pouco.
      if (mine > 150) e -= Math.min(700, (mine - 150) * 1.3);
      else if (mine < -150) e += Math.min(400, (-mine - 150) * 0.7);
    }
    return Math.max(300, Math.min(3200, Math.round(e)));
  }

  async choose(fen: string, history: string[], signal: AbortSignal): Promise<BotMove | null> {
    const g = mk(fen);
    const legal = g.moves({ verbose: true });
    if (!legal.length) return null;
    const wrap = (m: Move, book = false): BotMove => ({ from: m.from, to: m.to, promotion: m.promotion, san: m.san, book, evalCp: this.last?.cp });

    const bk = this.bookMoves(fen);
    if (bk.length) {
      const san = bk[Math.floor(Math.random() * bk.length)];
      const m = legal.find((x) => x.san === san);
      if (m) return wrap(m, true);
    }
    if (legal.length === 1) return wrap(legal[0]);

    const elo = this.effectiveElo();
    const { style, styleForce } = this.cfg;
    const ply = history.length;
    const uci = (u: string) => legal.find((x) => x.from === u.slice(0, 2) && x.to === u.slice(2, 4) && (x.promotion ?? '') === (u[4] ?? ''));
    const eng = botEngine();

    // Força alta e jogo natural: deixa o próprio Stockfish regular o nível.
    if ((style === 'neutral' || styleForce === 0) && elo >= 1320) {
      const full = elo >= 3150;
      const r = await eng.search(fen, { movetime: ply < 8 ? 250 : full ? 1500 : Math.round(lerp(elo, [[1320, 250], [2000, 500], [2800, 1000]])), elo: full ? undefined : elo, signal });
      this.last = r.lines[0] ?? this.last;
      const m = uci(r.best);
      return m ? wrap(m) : wrap(legal[0]);
    }

    // Níveis humanos baixos e estilos: compara vários lances e escolhe com "gosto".
    const n = Math.min(legal.length, elo < 900 ? 24 : 14);
    const r = await eng.search(fen, { depth: Math.round(lerp(elo, [[300, 2], [700, 4], [1100, 6], [1600, 9], [2200, 12], [3000, 14]])), movetime: 1500, multipv: n, signal });
    this.last = r.lines[0] ?? this.last;
    const sign = this.color === 'w' ? 1 : -1;
    const best = Math.max(-1200, Math.min(1200, (r.lines[0]?.cp ?? 0) * sign));

    // Distração: às vezes o iniciante simplesmente não vê o tabuleiro todo.
    const slip = lerp(elo, [[300, 0.3], [600, 0.17], [900, 0.09], [1200, 0.04], [1600, 0.01], [2000, 0]]);
    // Nos primeiros lances de uma partida completa, o robô joga com bom senso.
    const early = ply < 12 && (fen.split(' ')[0].match(/[a-z]/gi)?.length ?? 0) >= 26;
    if (!(early && ply < 6) && Math.random() < slip) {
      const quiet = legal.filter((m) => !/#/.test(m.san));
      return wrap(quiet[Math.floor(Math.random() * quiet.length)] ?? legal[0]);
    }
    const T = (early ? 0.6 : 1) * lerp(elo, [[300, 190], [700, 105], [1000, 62], [1400, 32], [1800, 16], [2400, 6], [3000, 2]]);
    const k = styleForce / 60;
    const tolerance = 60 + styleForce * 1.6 + T;
    const cands = r.lines
      .map((l) => {
        const m = uci(l.pv[0]);
        if (!m) return null;
        const loss = best - Math.max(-1200, Math.min(1200, l.cp * sign));
        return { m, loss, score: -loss + styleBonus(g, m, style, ply) * k + (early && !(m.piece === 'q' && style === 'early_queen') ? openingSense(m) : 0) };
      })
      .filter((x): x is { m: Move; loss: number; score: number } => !!x && x.loss <= Math.max(tolerance, T * 4));
    if (!cands.length) return wrap(uci(r.best) ?? legal[0]);
    const top = Math.max(...cands.map((c) => c.score));
    const w = cands.map((c) => Math.exp((c.score - top) / T));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cands.length; i++) if ((x -= w[i]) <= 0) return wrap(cands[i].m);
    return wrap(cands[0].m);
  }
}
