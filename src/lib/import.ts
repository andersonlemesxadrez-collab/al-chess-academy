import type { GameDoc, MoveItem, PuzzleItem } from '../types';
import { coachEngine } from './engine';
import { pvToSan } from './analysis';
import { fenError, mk, parsePgn, tryMove } from './pgn';
import type { ParsedGame } from './pgn';

export interface Found { positions: PuzzleItem[]; games: ParsedGame[]; warn?: string }

const FEN = /^\s*((?:[pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+)(?:\s+([wb])(?:\s+([KQkq-]+)(?:\s+([a-h][36]|-))?(?:\s+(\d+)\s+(\d+))?)?)?/;
export function cleanFen(s: string): { fen: string; rest: string } | null {
  const m = s.match(FEN);
  if (!m) return null;
  const fen = `${m[1]} ${m[2] ?? 'w'} ${m[3] ?? '-'} ${m[4] ?? '-'} ${m[5] ?? 0} ${m[6] ?? 1}`;
  return { fen, rest: s.slice(m[0].length) };
}
/** Lê lances em qualquer notação (SAN, português ou UCI) a partir da posição. */
export function readMoves(fen: string, txt: string): string[] {
  const g = mk(fen);
  const out: string[] = [];
  for (const raw of txt.replace(/\{[^}]*\}|bm\b|am\b/g, ' ').split(/[\s,;|]+/)) {
    const t = raw.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
    if (!t) continue;
    let m = null;
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t)) { try { m = g.move({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t[4] }); } catch { m = null; } }
    m ??= tryMove(g, t);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** Descobre sozinho o que foi colado: PGN, lista de FEN ou exercícios do Lichess (CSV). */
export function detect(text: string): Found {
  const src = text.trim();
  if (!src) return { positions: [], games: [] };
  const lines = src.split(/\r?\n/).filter((l) => l.trim());
  // CSV do banco de exercícios do Lichess: PuzzleId,FEN,Moves,Rating,...
  const csv = lines.filter((l) => /^\w{4,6},(?:[pnbrqkPNBRQK1-8]+\/){7}/.test(l));
  if (csv.length) {
    const positions: PuzzleItem[] = [];
    for (const l of csv) {
      const c = l.split(',');
      const g = mk(c[1]);
      const uci = c[2].split(' ');
      try { g.move({ from: uci[0].slice(0, 2), to: uci[0].slice(2, 4), promotion: uci[0][4] }); } catch { continue; }
      const sol = readMoves(g.fen(), uci.slice(1).join(' '));
      if (sol.length) positions.push({ fen: g.fen(), solutionMoves: sol });
    }
    return { positions, games: [] };
  }
  if (!/^\s*\[\w+ "/m.test(src)) {
    const pos = lines.map((l) => cleanFen(l.replace(/^\s*\d+[.)]\s+/, ''))).filter((x): x is { fen: string; rest: string } => !!x);
    if (pos.length) {
      const ok = pos.filter((p) => !fenError(p.fen));
      return { games: [], positions: ok.map((p) => ({ fen: p.fen, solutionMoves: readMoves(p.fen, p.rest) })), warn: ok.length < pos.length ? `${pos.length - ok.length} posição(ões) inválida(s) ficaram de fora.` : undefined };
    }
  }
  const games = parsePgn(src).filter((g) => g.doc.moves.length || g.doc.startFen);
  // PGN que começa de uma posição e tem poucos lances costuma ser exercício.
  const isEx = (g: ParsedGame) => !!g.doc.startFen && g.doc.moves.length <= 16;
  const ex = games.filter(isEx);
  if (ex.length && ex.length === games.length) {
    return { games: [], positions: ex.map((g) => ({ fen: g.doc.startFen!, solutionMoves: g.doc.moves.map((m) => m.san), alt: g.doc.moves[0]?.vars?.map((v) => v[0].san), hint: undefined, explanation: [g.doc.intro, ...g.doc.moves.map((m) => m.comment)].filter(Boolean).join(' ') || undefined })) };
  }
  const bad = games.filter((g) => g.error).length;
  return { positions: [], games, warn: bad ? `${bad === 1 ? 'Uma partida tem' : `${bad} partidas têm`} um lance ilegível; trouxe até onde deu.` : undefined };
}

/** Baixa estudo, partida ou exercício a partir do link do Lichess. */
export async function fromLink(url: string): Promise<string> {
  const u = url.trim();
  const get = async (x: string, accept = 'application/x-chess-pgn') => {
    const r = await fetch(x, { headers: { Accept: accept } });
    if (!r.ok) throw new Error(r.status === 404 ? 'Não encontrei esse link. Se for um estudo privado, deixe-o público ou não listado.' : 'O Lichess não respondeu. Tente de novo.');
    return r.text();
  };
  let m = u.match(/lichess\.org\/study\/(\w{8})(?:\/(\w{8}))?/);
  if (m) return get(`https://lichess.org/api/study/${m[1]}${m[2] ? `/${m[2]}` : ''}.pgn`);
  m = u.match(/lichess\.org\/training\/(?:\w+\/)?(\w{5})/);
  if (m) {
    const j = JSON.parse(await get(`https://lichess.org/api/puzzle/${m[1]}`, 'application/json'));
    const g = mk();
    for (const s of j.game.pgn.split(' ').slice(0, j.puzzle.initialPly + 1)) tryMove(g, s);
    return `${g.fen()} ; ${j.puzzle.solution.join(' ')}`;
  }
  m = u.match(/lichess\.org\/(\w{8})/);
  if (m) return get(`https://lichess.org/game/export/${m[1]}?clocks=false&evals=false`);
  throw new Error('Por enquanto, só links do Lichess. De outros sites, copie o PGN e cole aqui.');
}

/** O Stockfish escreve a solução: segue enquanto houver um único lance bom. */
export async function autoSolve(fen: string, signal?: AbortSignal): Promise<{ moves: string[]; unique: boolean }> {
  const e = coachEngine();
  const g = mk(fen);
  const me = g.turn();
  const out: string[] = [];
  let unique = true;
  for (let i = 0; i < 9; i++) {
    if (g.isGameOver()) break;
    const mine = g.turn() === me;
    const r = await e.search(g.fen(), { depth: 24, movetime: 3000, multipv: mine ? 2 : 1, signal });
    const a = r.lines[0];
    if (!a) break;
    if (mine) {
      const s = me === 'w' ? 1 : -1;
      const b = r.lines[1];
      const gap = b ? (a.cp - b.cp) * s : 9999;
      const close = b && (a.mate !== null && a.mate * s > 0 ? b.mate !== null && b.mate * s > 0 && b.mate * s <= a.mate * s : gap < 120);
      if (i === 0) unique = !close;
      else if (close && !(a.mate !== null && a.mate * s > 0 && a.mate * s <= 3)) break;
    }
    out.push(pvToSan(g.fen(), a.pv, 1)[0]);
    g.move(out[out.length - 1]);
    if (mine && i >= 4 && a.mate === null) break;
  }
  if (out.length % 2 === 0) out.pop();
  return { moves: out, unique };
}

/** Todas as linhas de uma partida com variantes, da raiz até cada ponta. */
export function linesOfDoc(doc: GameDoc): string[][] {
  const out: string[][] = [];
  const walk = (line: MoveItem[], head: string[]) => {
    const cur = [...head];
    for (const m of line) {
      m.vars?.forEach((v) => walk(v, cur));
      cur.push(m.san);
    }
    out.push(cur);
  };
  walk(doc.moves, []);
  return out.filter((l) => l.length).reverse();
}
