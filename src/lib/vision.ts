import type { Side } from '../types';
import { PIECE_VALUE, mk } from './pgn';

export type VisionMode = 'checks' | 'captures' | 'hanging' | 'piece_moves' | 'mate';
export const VISION: { id: VisionMode; name: string; ask: string; about: string }[] = [
  { id: 'checks', name: 'Ache todos os xeques', ask: 'Marque todas as casas de onde dá para dar xeque', about: 'O aluno marca a casa de chegada de cada lance que dá xeque.' },
  { id: 'captures', name: 'Ache todas as capturas', ask: 'Marque todas as peças que você pode capturar', about: 'Treina ver as capturas antes de qualquer outro lance.' },
  { id: 'hanging', name: 'Peças sem defesa', ask: 'Marque todas as peças do adversário que estão sem defesa', about: 'O melhor remédio contra peças penduradas.' },
  { id: 'piece_moves', name: 'Para onde a peça vai?', ask: 'Marque todas as casas para onde a peça destacada pode ir', about: 'Para quem está aprendendo os movimentos.' },
  { id: 'mate', name: 'Ache o mate em um', ask: 'Marque a casa onde a peça dá o mate', about: 'Visão rápida de mate.' },
];

/** Calcula sozinho o gabarito: o professor só escolhe a posição. */
export function visionAnswer(fen: string, mode: VisionMode, piece?: string): string[] {
  const g = mk(fen);
  const me = g.turn() as Side;
  const foe: Side = me === 'w' ? 'b' : 'w';
  const ms = g.moves({ verbose: true });
  const set = new Set<string>();
  if (mode === 'checks') ms.filter((m) => /[+#]/.test(m.san)).forEach((m) => set.add(m.to));
  if (mode === 'mate') ms.filter((m) => /#/.test(m.san)).forEach((m) => set.add(m.to));
  if (mode === 'captures') ms.filter((m) => m.captured).forEach((m) => set.add(m.to));
  if (mode === 'piece_moves') ms.filter((m) => m.from === piece).forEach((m) => set.add(m.to));
  if (mode === 'hanging')
    for (const row of g.board())
      for (const p of row) if (p && p.color === foe && p.type !== 'k' && !g.isAttacked(p.square, foe)) set.add(p.square);
  return [...set];
}

/* ------------------------------------------------------------------ */
/* Adversário da batalha de peões                                       */
/* ------------------------------------------------------------------ */
export function pawnBattleState(fen: string, me: Side, lastPromoted?: Side): 'play' | 'won' | 'lost' | 'draw' {
  if (lastPromoted) return lastPromoted === me ? 'won' : 'lost';
  const rows = fen.split(' ')[0];
  const w = (rows.match(/P/g) ?? []).length;
  const b = (rows.match(/p/g) ?? []).length;
  if (!w) return me === 'w' ? 'lost' : 'won';
  if (!b) return me === 'b' ? 'lost' : 'won';
  return mk(fen).moves().length ? 'play' : 'draw';
}
export function pawnBot(fen: string, level: number): { from: string; to: string; promotion?: string } | null {
  const root = mk(fen);
  const ms = root.moves({ verbose: true }).filter((m) => !m.promotion || m.promotion === 'q');
  if (!ms.length) return null;
  const me = root.turn();
  const score = (f: string): number => {
    let s = 0;
    const rows = f.split(' ')[0].split('/');
    rows.forEach((r, i) => {
      for (const ch of r) {
        if (ch === 'P') s += 10 + (6 - i) ** 2;
        if (ch === 'p') s -= 10 + (i - 1) ** 2;
      }
    });
    return s;
  };
  const search = (f: string, d: number, al: number, be: number): number => {
    const g = mk(f);
    const t = g.turn() === 'w' ? 1 : -1;
    const list = g.moves({ verbose: true }).filter((m) => !m.promotion || m.promotion === 'q');
    if (!list.length) return 0;
    if (list.some((m) => m.promotion)) return 1000 + d;
    if (!d) return score(f) * t;
    for (const m of list) {
      const v = -search(m.after, d - 1, -be, -al);
      if (v >= be) return be;
      if (v > al) al = v;
    }
    return al;
  };
  const scored = ms.map((m) => ({ m, v: m.promotion ? 9999 : -search(m.after, level, -99999, 99999) + Math.random() * (level === 0 ? 40 : 3) }));
  void me;
  return scored.sort((a, b) => b.v - a.v)[0].m;
}

/** Posição sorteada para o treino de memória. */
export function memoryFen(n: number): string {
  const board: (string | null)[] = Array(64).fill(null);
  const bag = ['K', 'k', ...'QqRrRrBbBbNnNnPPPppp'.split('').sort(() => Math.random() - 0.5)].slice(0, n);
  for (const p of bag) {
    let s = 0;
    do s = Math.floor(Math.random() * 64);
    while (board[s] || (/p/i.test(p) && (s < 8 || s > 55)));
    board[s] = p;
  }
  return boardToFen(board);
}
export function boardToFen(b: (string | null)[]): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let s = '';
    let e = 0;
    for (let c = 0; c < 8; c++) {
      const p = b[r * 8 + c];
      if (!p) e++;
      else {
        if (e) s += e;
        e = 0;
        s += p;
      }
    }
    rows.push(s + (e || ''));
  }
  return rows.join('/');
}
export function fenToBoard(fen: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const ch of fen.split(' ')[0]) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(null);
    else out.push(ch);
  }
  return out;
}
export const sqName = (i: number) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export const sqIndex = (s: string) => 'abcdefgh'.indexOf(s[0]) + (8 - Number(s[1])) * 8;
export { PIECE_VALUE };
