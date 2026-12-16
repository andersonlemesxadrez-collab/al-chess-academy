import { Chess } from 'chess.js';
import type { Arrow, Circle, DrawColor, GameDoc, MoveItem, Nag, Side } from '../types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Cria o jogo aceitando posições de treino (por exemplo, só peões, sem reis). */
export function mk(fen?: string): Chess {
  if (!fen) return new Chess();
  try {
    return new Chess(fen);
  } catch {
    return new Chess(fen, { skipValidation: true } as any);
  }
}

export function fenError(fen: string): string | null {
  try {
    new Chess(fen);
    return null;
  } catch (e) {
    const m = String((e as Error).message);
    if (/king/i.test(m)) return 'A posição precisa de exatamente um rei de cada cor.';
    if (/pawn/i.test(m)) return 'Há peão na primeira ou na última fileira.';
    if (/en-passant/i.test(m)) return 'A casa de en passant não combina com a posição.';
    return 'Esta posição não é válida.';
  }
}
/** Posição jogável: tem os dois reis e quem NÃO joga não está em xeque. */
export function playableError(fen: string): string | null {
  const e = fenError(fen);
  if (e) return e;
  const p = fen.split(' ');
  const other = new Chess([p[0], p[1] === 'w' ? 'b' : 'w', '-', '-', '0', '1'].join(' '), { skipValidation: true } as any);
  if (other.inCheck()) return 'Quem não está na vez está em xeque. Troque a vez ou mova o rei.';
  if (new Chess(fen).isGameOver()) return 'A partida já terminou nesta posição.';
  return null;
}

const NAGS: Record<string, Nag> = { $1: '!', $2: '?', $3: '!!', $4: '??', $5: '!?', $6: '?!' };
const NAG_OUT: Record<string, string> = { '!': '$1', '?': '$2', '!!': '$3', '??': '$4', '!?': '$5', '?!': '$6' };
const COLORS: Record<string, DrawColor> = { G: 'g', R: 'r', B: 'b', Y: 'y' };

function parseComment(raw: string): { text: string; arrows: Arrow[]; circles: Circle[] } {
  const arrows: Arrow[] = [];
  const circles: Circle[] = [];
  const text = raw
    .replace(/\[%cal ([^\]]*)\]/g, (_, l: string) => {
      l.split(',').forEach((a) => {
        const m = a.trim().match(/^([GRBY])([a-h][1-8])([a-h][1-8])$/);
        if (m) arrows.push([m[2], m[3], COLORS[m[1]]]);
      });
      return ' ';
    })
    .replace(/\[%csl ([^\]]*)\]/g, (_, l: string) => {
      l.split(',').forEach((a) => {
        const m = a.trim().match(/^([GRBY])([a-h][1-8])$/);
        if (m) circles.push([m[2], COLORS[m[1]]]);
      });
      return ' ';
    })
    .replace(/\[%[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, arrows, circles };
}

const PT: Record<string, string> = { R: 'K', D: 'Q', T: 'R', B: 'B', C: 'N' };
/** Converte lance em notação brasileira (Cf3, Dxe5, Td1) para a inglesa. */
export const fromPt = (san: string) =>
  san.replace(/^[RDTBC]/, (c) => PT[c]).replace(/=([DTBC])/, (_, c) => '=' + PT[c]);

/** Tenta jogar um SAN tolerando sufixos, zeros no roque e notação em português. */
export function tryMove(g: Chess, raw: string) {
  const san = raw.replace(/0/g, 'O').replace(/[!?]+$/, '').replace(/e\.p\.$/, '');
  for (const s of [san, fromPt(san)]) {
    try {
      return g.move(s);
    } catch {
      /* tenta a próxima forma */
    }
  }
  return null;
}

export interface ParsedGame {
  doc: GameDoc;
  tags: Record<string, string>;
  error?: string;
}

/** Lê um ou vários jogos PGN, mantendo comentários, variantes, símbolos, setas e círculos. */
export function parsePgn(text: string): ParsedGame[] {
  const src = text.replace(/\r/g, '').replace(/^﻿/, '');
  const games: ParsedGame[] = [];
  // Separa os jogos: um bloco de cabeçalho depois de lances começa um novo jogo.
  const chunks: { tags: Record<string, string>; body: string }[] = [];
  let cur: { tags: Record<string, string>; body: string } = { tags: {}, body: '' };
  let depth = 0;
  for (const line of src.split('\n')) {
    const tag = depth === 0 && line.match(/^\s*\[(\w+)\s+"(.*)"\]\s*$/);
    if (tag) {
      if (cur.body.trim()) {
        chunks.push(cur);
        cur = { tags: {}, body: '' };
      }
      cur.tags[tag[1]] = tag[2];
    } else {
      cur.body += line + '\n';
      for (const ch of line) {
        if (ch === '{') depth = 1;
        else if (ch === '}') depth = 0;
      }
    }
  }
  if (cur.body.trim() || Object.keys(cur.tags).length) chunks.push(cur);

  for (const { tags, body } of chunks) {
    const startFen = tags.FEN || undefined;
    let g: Chess;
    try {
      g = mk(startFen);
    } catch {
      continue;
    }
    let error: string | undefined;
    const doc: GameDoc = {
      startFen,
      white: tags.White && tags.White !== '?' ? tags.White : undefined,
      black: tags.Black && tags.Black !== '?' ? tags.Black : undefined,
      event: tags.Event && tags.Event !== '?' ? tags.Event : undefined,
      date: tags.Date && !/^\?/.test(tags.Date) ? tags.Date.replace(/\.\?\?/g, '') : undefined,
      result: tags.Result,
      moves: [],
    };
    const tokens = body.match(/\{[^}]*\}|;[^\n]*|\$\d+|\(|\)|[^\s(){}]+/g) ?? [];
    type Frame = { line: MoveItem[]; fenBefore: string; fen: string; last?: MoveItem };
    let f: Frame = { line: doc.moves, fenBefore: g.fen(), fen: g.fen() };
    const stack: Frame[] = [];
    let skip = 0;
    for (const t of tokens) {
      if (skip) {
        if (t === '(') skip++;
        else if (t === ')') skip--;
        continue;
      }
      if (t[0] === '{' || t[0] === ';') {
        const c = parseComment(t.replace(/^[{;]/, '').replace(/\}$/, ''));
        if (f.last) {
          if (c.text) f.last.comment = f.last.comment ? `${f.last.comment} ${c.text}` : c.text;
          if (c.arrows.length) f.last.arrows = [...(f.last.arrows ?? []), ...c.arrows];
          if (c.circles.length) f.last.circles = [...(f.last.circles ?? []), ...c.circles];
        } else if (c.text && !stack.length) doc.intro = doc.intro ? `${doc.intro} ${c.text}` : c.text;
        continue;
      }
      if (t[0] === '$') {
        if (f.last && NAGS[t]) f.last.nag = NAGS[t];
        continue;
      }
      if (t === '(') {
        if (!f.last) {
          skip = 1;
          continue;
        }
        const line: MoveItem[] = [];
        (f.last.vars ??= []).push(line);
        stack.push(f);
        f = { line, fenBefore: f.fenBefore, fen: f.fenBefore };
        continue;
      }
      if (t === ')') {
        const done = f;
        f = stack.pop() ?? f;
        if (!done.line.length && f.last?.vars) f.last.vars = f.last.vars.filter((v) => v.length);
        continue;
      }
      if (/^(\*|1-0|0-1|1\/2-1\/2|½-½)$/.test(t)) {
        if (t !== '*') doc.result = t;
        continue;
      }
      let mv = t.replace(/^\d+\.+/, '');
      if (!mv || /^\d+$/.test(mv) || /^\.+$/.test(mv)) continue;
      if (/^[!?]+$/.test(mv)) {
        if (f.last) f.last.nag = mv as Nag;
        continue;
      }
      const suffix = mv.match(/[!?]+$/)?.[0] as Nag | undefined;
      mv = mv.replace(/[!?]+$/, '');
      const pos = mk(f.fen);
      const m = tryMove(pos, mv);
      if (!m) {
        if (!stack.length) {
          error = `Parei no lance "${t}", que não é possível nesta posição.`;
          break;
        }
        skip = 1; // descarta só esta variante
        f = stack.pop()!;
        if (f.last?.vars) f.last.vars = f.last.vars.filter((v) => v.length);
        continue;
      }
      const item: MoveItem = { san: m.san };
      if (suffix && NAG_OUT[suffix]) item.nag = suffix;
      f.line.push(item);
      f.fenBefore = f.fen;
      f.fen = pos.fen();
      f.last = item;
    }
    if (doc.moves.length || startFen || doc.intro) games.push({ doc, tags, error });
  }
  return games;
}

/* ------------------------------------------------------------------ */
/* Árvore navegável                                                     */
/* ------------------------------------------------------------------ */
export interface GNode {
  id: string;
  item: MoveItem;
  fen: string;
  before: string;
  from: string;
  to: string;
  captured?: string;
  san: string;
  ply: number; // 1 = primeiro lance
  color: Side;
  num: number;
  prev: string; // '' = posição inicial
  next?: string;
  depth: number;
}
export interface Tree {
  startFen: string;
  nodes: Record<string, GNode>;
  main: string[];
}

export function buildTree(doc: GameDoc): Tree {
  const startFen = doc.startFen || START_FEN;
  const nodes: Record<string, GNode> = {};
  const main: string[] = [];
  const walk = (line: MoveItem[], prefix: string, fen0: string, prev0: string, ply0: number, depth: number) => {
    let fen = fen0;
    let prev = prev0;
    for (let i = 0; i < line.length; i++) {
      const g = mk(fen);
      const m = tryMove(g, line[i].san);
      if (!m) break;
      const id = prefix + i;
      nodes[id] = {
        id, item: line[i], fen: g.fen(), before: fen, from: m.from, to: m.to, captured: m.captured, san: m.san,
        ply: ply0 + i + 1, color: m.color, num: Number(fen.split(' ')[5]) || 1, prev, depth,
      };
      if (i > 0 && nodes[prev]) nodes[prev].next = id;
      if (depth === 0) main.push(id);
      line[i].vars?.forEach((v, vi) => walk(v, `${id}.${vi}.`, fen, prev, ply0 + i, depth + 1));
      fen = g.fen();
      prev = id;
    }
  };
  walk(doc.moves, '', startFen, '', 0, 0);
  return { startFen, nodes, main };
}

/** Encontra a linha e o índice de um nó dentro do documento (para editar). */
export function locate(doc: GameDoc, id: string): { line: MoveItem[]; index: number } | null {
  const p = id.split('.').map(Number);
  let line = doc.moves;
  let i = 0;
  while (i + 1 < p.length) {
    const v = line[p[i]]?.vars?.[p[i + 1]];
    if (!v) return null;
    line = v;
    i += 2;
  }
  return line[p[i]] ? { line, index: p[i] } : null;
}

/** Acrescenta um lance depois de `at` ('' = início). Cria variante se já houver continuação. */
export function addMove(doc: GameDoc, at: string, san: string): { doc: GameDoc; id: string } {
  const d: GameDoc = structuredClone(doc);
  if (at === '') {
    if (!d.moves.length) {
      d.moves.push({ san });
      return { doc: d, id: '0' };
    }
    if (d.moves[0].san === san) return { doc, id: '0' };
    const vars = (d.moves[0].vars ??= []);
    const ex = vars.findIndex((v) => v[0]?.san === san);
    if (ex >= 0) return { doc, id: `0.${ex}.0` };
    vars.push([{ san }]);
    return { doc: d, id: `0.${vars.length - 1}.0` };
  }
  const loc = locate(d, at);
  if (!loc) return { doc, id: at };
  const prefix = at.slice(0, at.length - String(loc.index).length);
  const nextItem = loc.line[loc.index + 1];
  if (!nextItem) {
    loc.line.push({ san });
    return { doc: d, id: prefix + (loc.index + 1) };
  }
  if (nextItem.san === san) return { doc, id: prefix + (loc.index + 1) };
  const vars = (nextItem.vars ??= []);
  const ex = vars.findIndex((v) => v[0]?.san === san);
  if (ex >= 0) return { doc, id: `${prefix}${loc.index + 1}.${ex}.0` };
  vars.push([{ san }]);
  return { doc: d, id: `${prefix}${loc.index + 1}.${vars.length - 1}.0` };
}

/** Apaga o lance e tudo o que vem depois dele na mesma linha. */
export function cutFrom(doc: GameDoc, id: string): GameDoc {
  const d: GameDoc = structuredClone(doc);
  const loc = locate(d, id);
  if (!loc) return doc;
  loc.line.splice(loc.index);
  const p = id.split('.');
  if (loc.line.length === 0 && p.length >= 3) {
    const parent = locate(d, p.slice(0, -2).join('.'));
    parent?.line[parent.index].vars?.splice(Number(p[p.length - 2]), 1);
  }
  return d;
}

export function editItem(doc: GameDoc, id: string, patch: Partial<MoveItem>): GameDoc {
  const d: GameDoc = structuredClone(doc);
  const loc = locate(d, id);
  if (!loc) return doc;
  loc.line[loc.index] = { ...loc.line[loc.index], ...patch };
  return d;
}

export function toPgn(doc: GameDoc, extra: Record<string, string> = {}): string {
  const clean = (s: string) => s.replace(/["[\]\\]/g, '');
  const tags: Record<string, string> = {
    Event: doc.event || 'AL Chess Academy', Site: 'AL Chess Academy', Date: doc.date || '????.??.??',
    White: doc.white || 'Brancas', Black: doc.black || 'Pretas', Result: doc.result || '*', ...extra,
  };
  if (doc.startFen && doc.startFen !== START_FEN) Object.assign(tags, { SetUp: '1', FEN: doc.startFen });
  const up = (c?: DrawColor) => (c ?? 'g').toUpperCase();
  const line = (moves: MoveItem[], fen: string): string => {
    const parts = fen.split(' ');
    let num = Number(parts[5]) || 1;
    let side = parts[1];
    let force = true;
    const out: string[] = [];
    let cur = fen;
    for (const m of moves) {
      if (side === 'w') out.push(`${num}.`);
      else if (force) out.push(`${num}...`);
      out.push(m.san);
      force = false;
      if (m.nag && NAG_OUT[m.nag]) out.push(NAG_OUT[m.nag]);
      const draw =
        (m.circles?.length ? `[%csl ${m.circles.map(([s, c]) => up(c) + s).join(',')}]` : '') +
        (m.arrows?.length ? `[%cal ${m.arrows.map(([a, b, c]) => up(c) + a + b).join(',')}]` : '');
      const com = `${draw}${draw && m.comment ? ' ' : ''}${(m.comment ?? '').replace(/[{}]/g, '')}`;
      if (com) {
        out.push(`{${com}}`);
        force = true;
      }
      for (const v of m.vars ?? []) {
        out.push(`(${line(v, cur)})`);
        force = true;
      }
      const g = mk(cur);
      if (!tryMove(g, m.san)) break;
      cur = g.fen();
      if (side === 'b') num++;
      side = side === 'w' ? 'b' : 'w';
    }
    return out.join(' ');
  };
  const head = Object.entries(tags).map(([k, v]) => `[${k} "${k === 'FEN' ? v : clean(v)}"]`).join('\n');
  const intro = doc.intro ? `{${doc.intro.replace(/[{}]/g, '')}} ` : '';
  return `${head}\n\n${intro}${line(doc.moves, doc.startFen || START_FEN)} ${doc.result || '*'}\n`;
}

/** Normaliza partidas gravadas pela versão antiga do app. */
export function normalizeDoc(data: any): GameDoc {
  const moves: MoveItem[] = (data?.moves ?? []).map((m: any) => {
    const item: MoveItem = { san: m.san };
    for (const k of ['comment', 'nag', 'arrows', 'circles', 'vars', 'question'] as const) if (m[k]) (item as any)[k] = m[k];
    const q = m.teacherPrompt || m.prompt;
    if (!item.question && q) item.question = { kind: 'text', text: q };
    return item;
  });
  const startFen = data?.startFen || data?.initialFen;
  return {
    startFen: startFen && startFen !== START_FEN ? startFen : undefined,
    white: data?.white, black: data?.black, event: data?.event, date: data?.date, result: data?.result,
    intro: data?.intro || data?.guidanceText || undefined, moves,
  };
}

/* ------------------------------------------------------------------ */
/* Notação                                                              */
/* ------------------------------------------------------------------ */
const EN2PT: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };
const FIG: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
export type Notation = 'pt' | 'en' | 'fig';
export function fmtSan(san: string, n: Notation): string {
  if (n === 'en') return san;
  const t = n === 'pt' ? EN2PT : FIG;
  return san.replace(/^[KQRBN]/, (c) => t[c]).replace(/=([QRBN])/, (_, c) => '=' + t[c]);
}
export const PIECE_NAME: Record<string, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
export const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
