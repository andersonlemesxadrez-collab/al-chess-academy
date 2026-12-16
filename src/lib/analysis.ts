import type { Chess } from 'chess.js';
import type { Nag, PuzzleItem, Side } from '../types';
import { coachEngine, enginePool, winPct } from './engine';
import type { Line } from './engine';
import { PIECE_NAME, PIECE_VALUE, fmtSan, mk } from './pgn';
import type { Notation } from './pgn';
import { openingName } from './openings';

export const WEAKNESS = {
  opening: 'Erros de Abertura',
  tactics: 'Visão Tática / Penduradas',
  middlegame: 'Cálculo no Meio-jogo',
  endgame: 'Finais',
  kingSafety: 'Segurança do Rei',
} as const;
export const WEAKNESS_TIP: Record<string, string> = {
  [WEAKNESS.opening]: 'Desenvolva as peças, controle o centro e faça o roque cedo.',
  [WEAKNESS.tactics]: 'Antes de mover, confira se alguma peça ficou sem defesa e quais capturas o adversário tem.',
  [WEAKNESS.middlegame]: 'Antes de jogar, pense na melhor resposta do adversário.',
  [WEAKNESS.endgame]: 'Nos finais cada lance pesa: ative o rei e conte os tempos dos peões.',
  [WEAKNESS.kingSafety]: 'Procure os xeques do adversário antes de escolher o lance.',
};

export type Mark = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'book' | 'great';
export const MARK: Record<Mark, { label: string; plural: string; color: string; nag: Nag; sign: string }> = {
  great: { label: 'Brilhou', plural: 'Grandes lances', color: '#0f9aa8', nag: '!', sign: '!' },
  best: { label: 'Melhor lance', plural: 'Melhores', color: '#2f9e5b', nag: '', sign: '★' },
  good: { label: 'Bom', plural: 'Bons', color: '#7f9a7a', nag: '', sign: '✓' },
  book: { label: 'Teoria', plural: 'Teoria', color: '#9a7b4f', nag: '', sign: '≡' },
  inaccuracy: { label: 'Impreciso', plural: 'Imprecisões', color: '#d9a21b', nag: '?!', sign: '?!' },
  mistake: { label: 'Erro', plural: 'Erros', color: '#e07a1f', nag: '?', sign: '?' },
  blunder: { label: 'Erro grave', plural: 'Erros graves', color: '#d43d3d', nag: '??', sign: '??' },
};

export interface MoveReview {
  mark: Mark;
  /** avaliação depois do lance (brancas) */
  cp: number;
  mate: number | null;
  /** melhor lance na posição anterior */
  best?: string;
  bestLine?: string[];
  loss: number;
  note?: string;
  category?: string;
}
export interface GameReport {
  v: 2;
  moves: MoveReview[];
  accuracy: { w: number; b: number };
  counts: { w: Partial<Record<Mark, number>>; b: Partial<Record<Mark, number>> };
  weaknesses: string[];
  opening?: string | null;
  level?: ReviewLevel;
  /** profundidade típica alcançada */
  depth?: number;
  /** compatível com o formato antigo */
  blunders: { ply: number; san: string; category: string; bestReply?: string; cpLoss: number }[];
  summary: string;
}

const material = (fen: string) => {
  let s = 0;
  for (const ch of fen.split(' ')[0]) if (/[nbrq]/i.test(ch)) s += PIECE_VALUE[ch.toLowerCase()];
  return s;
};
export const pvToSan = (fen: string, pv: string[], n = 6): string[] => {
  const g = mk(fen);
  const out: string[] = [];
  for (const u of pv.slice(0, n)) {
    try {
      out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
    } catch {
      break;
    }
  }
  return out;
};

/** Explica em português por que o lance foi ruim (ou o que foi perdido). */
export function explain(before: string, san: string, bestSan: string[], replyPv: string[], reply: Line | undefined, color: Side, n: Notation): string {
  const f = (s: string) => fmtSan(s, n);
  const g = mk(before);
  let after: Chess;
  try {
    g.move(san);
    after = mk(g.fen());
  } catch {
    return '';
  }
  const r = pvToSan(after.fen(), replyPv, 3);
  const sign = color === 'w' ? 1 : -1;
  const parts: string[] = [];
  if (reply?.mate && reply.mate * sign < 0) {
    parts.push(Math.abs(reply.mate) === 1 ? `Permite mate em um com ${f(r[0])}.` : `Permite um ataque de mate que começa com ${f(r[0] ?? '')}.`);
  } else if (r[0]) {
    const m = after.move(r[0]);
    if (m.captured && PIECE_VALUE[m.captured] >= 3) {
      const back = after.isAttacked(m.to, color);
      parts.push(back && PIECE_VALUE[m.piece] >= PIECE_VALUE[m.captured] ? `O adversário responde ${f(r[0])} e complica a defesa.` : `Deixa ${m.captured === 'q' || m.captured === 'r' ? 'a' : 'o'} ${PIECE_NAME[m.captured]} em perigo: o adversário joga ${f(r[0])}.`);
    } else if (/[+]/.test(r[0])) parts.push(`Permite o xeque ${f(r[0])}${r[2] ? `, seguido de ${f(r[2])}` : ''}.`);
    else parts.push(`A resposta forte do adversário é ${f(r[0])}.`);
  }
  if (bestSan[0] && bestSan[0] !== san) {
    const b = mk(before).move(bestSan[0]);
    const why = /#/.test(b.san) ? ', que dava mate na hora' : b.captured && PIECE_VALUE[b.captured] >= 3 ? `, que ganhava ${b.captured === 'q' || b.captured === 'r' ? 'a' : 'o'} ${PIECE_NAME[b.captured]}` : '';
    parts.push(`Melhor era ${f(b.san)}${why}.`);
  }
  return parts.join(' ');
}

/** Quanto o Stockfish pensa em cada lance da partida. */
export const REVIEW_LEVELS = {
  quick: { name: 'Rápida', depth: 18, ms: 700, again: 1600 },
  deep: { name: 'Profunda', depth: 26, ms: 4000, again: 9000 },
  max: { name: 'Máxima', depth: 34, ms: 12000, again: 25000 },
} as const;
export type ReviewLevel = keyof typeof REVIEW_LEVELS;

export async function reviewGame(
  moves: string[],
  startFen: string | undefined,
  focus: Side | 'both',
  o: { level?: ReviewLevel; signal?: AbortSignal; onProgress?: (p: number) => void; notation?: Notation } = {},
): Promise<GameReport> {
  const g = mk(startFen);
  const fens = [g.fen()];
  const sans: string[] = [];
  for (const s of moves) {
    try {
      sans.push(g.move(s).san);
      fens.push(g.fen());
    } catch {
      break;
    }
  }
  const lv = REVIEW_LEVELS[o.level ?? 'quick'];
  const engines = enginePool();
  const ev: { line?: Line; second?: Line; depth?: number }[] = [];
  const todo: number[] = [];
  fens.forEach((f, i) => {
    const p = mk(f);
    if (p.isCheckmate()) ev[i] = { line: { cp: p.turn() === 'w' ? -10000 : 10000, mate: 0, pv: [] } };
    else if (p.isGameOver()) ev[i] = { line: { cp: 0, mate: null, pv: [] } };
    else todo.push(i);
  });
  const run = async (list: number[], ms: number, depth: number, from: number, to: number) => {
    let n = 0;
    // De trás para a frente: o que a engine aprende no fim da partida ajuda a avaliar o começo.
    const size = Math.ceil(list.length / engines.length);
    await Promise.all(engines.map(async (e, k) => {
      for (const i of list.slice(k * size, (k + 1) * size).reverse()) {
        const r = await e.search(fens[i], { depth, movetime: ms, multipv: 2, signal: o.signal });
        ev[i] = { line: r.lines[0], second: r.lines[1], depth: r.depth };
        o.onProgress?.(from + ((to - from) * ++n) / list.length);
      }
    }));
  };
  await run(todo, lv.ms, lv.depth, 0, 0.75);
  // Segunda leitura, mais demorada, só nos momentos em que a avaliação mudou: é onde o veredito precisa ser justo.
  const turnPoints = new Set<number>();
  for (let i = 0; i < sans.length; i++) {
    const w = fens[i].split(' ')[1] === 'w' ? 1 : -1;
    if ((winPct(ev[i].line?.cp ?? 0) - winPct(ev[i + 1].line?.cp ?? 0)) * w > 3) [i, i + 1].forEach((x) => todo.includes(x) && turnPoints.add(x));
  }
  if (turnPoints.size) await run([...turnPoints].sort((x, y) => x - y), lv.again, lv.depth + 4, 0.75, 1);
  o.onProgress?.(1);
  const depths = ev.map((e) => e.depth ?? 0).filter(Boolean).sort((x, y) => x - y);
  const open = startFen ? null : openingName(sans);
  const out: MoveReview[] = [];
  const acc = { w: [] as number[], b: [] as number[] };
  const counts: GameReport['counts'] = { w: {}, b: {} };
  const blunders: GameReport['blunders'] = [];
  for (let i = 0; i < sans.length; i++) {
    const color = fens[i].split(' ')[1] as Side;
    const sign = color === 'w' ? 1 : -1;
    const a = ev[i].line;
    const b = ev[i + 1].line;
    const cpA = a?.cp ?? 0;
    const cpB = b?.cp ?? 0;
    const wa = color === 'w' ? winPct(cpA) : 100 - winPct(cpA);
    const wb = color === 'w' ? winPct(cpB) : 100 - winPct(cpB);
    const drop = Math.max(0, wa - wb);
    const bestSan = a ? pvToSan(fens[i], a.pv, 5) : [];
    const isBest = bestSan[0] === sans[i];
    let mark: Mark = isBest ? 'best' : drop < 4 ? 'good' : drop < 9 ? 'inaccuracy' : drop < 18 ? 'mistake' : 'blunder';
    if (isBest && ev[i].second && mk(fens[i]).moves().length > 1) {
      const s2 = color === 'w' ? winPct(ev[i].second!.cp) : 100 - winPct(ev[i].second!.cp);
      const prevMove = i > 0 ? mk(fens[i - 1]).move(sans[i - 1]) : null;
      const me = mk(fens[i]).move(sans[i]);
      if (wa - s2 > 18 && !(prevMove?.captured && prevMove.to === me.to)) mark = 'great';
    }
    if (open && i < 8 && (mark === 'good' || mark === 'best')) mark = 'book';
    const r: MoveReview = { mark, cp: cpB, mate: b?.mate ?? null, best: bestSan[0], bestLine: bestSan, loss: Math.round(drop) };
    if (mark === 'mistake' || mark === 'blunder' || mark === 'inaccuracy') {
      r.note = explain(fens[i], sans[i], bestSan, b?.pv ?? [], b, color, o.notation ?? 'pt');
      const reply = pvToSan(fens[i + 1], b?.pv ?? [], 1)[0];
      const lost = reply ? mk(fens[i + 1]).move(reply).captured : undefined;
      r.category = b?.mate && b.mate * sign < 0 ? WEAKNESS.kingSafety
        : lost && lost !== 'p' ? WEAKNESS.tactics
        : i < 20 && !startFen ? WEAKNESS.opening
        : material(fens[i]) <= 24 ? WEAKNESS.endgame : WEAKNESS.middlegame;
      if (mark !== 'inaccuracy' && (focus === 'both' || focus === color)) blunders.push({ ply: i, san: sans[i], category: r.category, bestReply: reply, cpLoss: Math.round(Math.min(1000, Math.abs(cpA - cpB))) });
    }
    acc[color].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669)));
    counts[color][mark] = (counts[color][mark] ?? 0) + 1;
    out.push(r);
  }
  // Média comum com média harmônica: um erro grave pesa mais do que vários lances bons.
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length + a.length / a.reduce((x, y) => x + 1 / Math.max(4, y), 0)) / 2) : 0);
  const tally = new Map<string, number>();
  blunders.forEach((b) => tally.set(b.category, (tally.get(b.category) ?? 0) + 1));
  const weaknesses = [...tally].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const n = blunders.length;
  return {
    v: 2, level: o.level ?? 'quick', depth: depths[depths.length >> 1], moves: out, accuracy: { w: avg(acc.w), b: avg(acc.b) }, counts, weaknesses, opening: open, blunders,
    summary: n === 1 ? `Só um lance pesou contra você, em “${weaknesses[0].toLowerCase()}”. ${WEAKNESS_TIP[weaknesses[0]]}` : n ? `${n} lances pesaram contra você. O tema que mais apareceu foi “${weaknesses[0].toLowerCase()}”. ${WEAKNESS_TIP[weaknesses[0]]}` : 'Nenhum erro importante. Excelente controle da partida!',
  };
}

/** Transforma os erros de uma partida em exercícios: "ache o lance que você deveria ter jogado". */
export function puzzlesFromGame(moves: string[], startFen: string | undefined, report: GameReport, side: Side): PuzzleItem[] {
  const g = mk(startFen);
  const out: PuzzleItem[] = [];
  moves.forEach((san, i) => {
    const before = g.fen();
    const r = report.moves?.[i];
    if (r && g.turn() === side && (r.mark === 'mistake' || r.mark === 'blunder') && r.best) {
      out.push({
        fen: before, solutionMoves: [r.best],
        hint: r.category ? WEAKNESS_TIP[r.category] : undefined,
        explanation: `Na partida foi jogado ${fmtSan(san, 'pt')}. ${r.note ?? ''}`.trim(),
      });
    }
    try {
      g.move(san);
    } catch {
      /* fim da parte legível */
    }
  });
  return out;
}

/** O lance perde material ou leva mate? Usado pelo aviso "tem certeza?". */
export async function isBlunder(fenBefore: string, fenAfter: string, signal?: AbortSignal): Promise<{ bad: boolean; reply?: string }> {
  const e = coachEngine();
  const a = await e.search(fenBefore, { depth: 14, movetime: 450, signal });
  if (mk(fenAfter).isGameOver()) return { bad: false };
  const b = await e.search(fenAfter, { depth: 14, movetime: 450, signal });
  const w = fenBefore.split(' ')[1] === 'w';
  const pa = winPct(a.lines[0]?.cp ?? 0);
  const pb = winPct(b.lines[0]?.cp ?? 0);
  const drop = w ? pa - pb : pb - pa;
  return { bad: drop > 16, reply: pvToSan(fenAfter, b.lines[0]?.pv ?? [], 1)[0] };
}
