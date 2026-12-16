import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Square } from 'chess.js';
import type { Arrow, Circle, DrawColor, Side } from '../types';
import { mk } from '../lib/pgn';
import { BOARDS, usePrefs } from '../lib/prefs';
import { fenToBoard, sqName } from '../lib/vision';
import { sounds } from '../lib/audio';
import { pieceUrl } from './pieces';

export interface BoardMove { from: string; to: string; promotion?: string; san: string; fen: string; captured?: string }
export interface BoardProps {
  fen: string;
  orientation?: Side;
  /** Quem pode mover. null = só leitura. */
  movable?: Side | 'both' | null;
  /** Devolve false para recusar o lance (a peça volta). */
  onMove?: (m: BoardMove) => boolean | void;
  lastMove?: { from: string; to: string } | null;
  arrows?: Arrow[];
  circles?: Circle[];
  /** Cor de fundo por casa. */
  tint?: Record<string, string>;
  /** Selo no canto da casa (ex.: "??"). */
  badge?: { sq: string; text: string; color: string } | null;
  /** Permite desenhar setas e círculos. */
  onDraw?: (a: Arrow[], c: Circle[]) => void;
  drawMode?: DrawColor | null;
  onSquare?: (sq: string) => void;
  premove?: boolean;
  silent?: boolean;
  /** Casas com estrela ou outro marcador. */
  stars?: string[];
  children?: ReactNode;
}

const DC: Record<DrawColor, string> = { g: '#1f9d55', r: '#d64545', b: '#2f6fe0', y: '#e0a400' };
interface P { id: number; p: string; sq: string }
let seq = 0;

function diff(old: P[], fen: string): P[] {
  const board = fenToBoard(fen);
  const want: { p: string; sq: string }[] = [];
  board.forEach((p, i) => p && want.push({ p, sq: sqName(i) }));
  const pool = [...old];
  const out: P[] = [];
  const rest: typeof want = [];
  for (const w of want) {
    const i = pool.findIndex((o) => o.sq === w.sq && o.p === w.p);
    if (i >= 0) out.push(pool.splice(i, 1)[0]);
    else rest.push(w);
  }
  for (const w of rest) {
    let bi = -1;
    let bd = 99;
    pool.forEach((o, i) => {
      if (o.p !== w.p) return;
      const d = Math.abs(o.sq.charCodeAt(0) - w.sq.charCodeAt(0)) + Math.abs(Number(o.sq[1]) - Number(w.sq[1]));
      if (d < bd) { bd = d; bi = i; }
    });
    if (bi >= 0) out.push({ ...pool.splice(bi, 1)[0], sq: w.sq });
    else out.push({ id: ++seq, ...w });
  }
  return out.sort((a, b) => a.id - b.id);
}

export const Board = memo(function Board({
  fen, orientation = 'w', movable = null, onMove, lastMove, arrows, circles, tint, badge, onDraw, drawMode, onSquare, premove, silent, stars, children,
}: BoardProps) {
  const prefs = usePrefs();
  const theme = BOARDS[prefs.board] ?? BOARDS.torneio;
  const root = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<number, HTMLDivElement>());
  const [pieces, setPieces] = useState<P[]>(() => diff([], fen));
  const prevFen = useRef(fen);
  const skipAnim = useRef<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string; color: Side } | null>(null);
  const [pre, setPre] = useState<{ from: string; to: string } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ id: number; from: string; moved: boolean; x: number; y: number; was: boolean; el: HTMLDivElement } | null>(null);
  const pen = useRef<{ from: string; color: DrawColor } | null>(null);
  const [penTo, setPenTo] = useState<string | null>(null);

  const game = useMemo(() => mk(fen), [fen]);
  const turn = game.turn() as Side;
  const canMove = movable === 'both' || movable === turn;
  const dests = useMemo(() => {
    if (!sel) return [];
    if (canMove) return [...new Set(game.moves({ square: sel as Square, verbose: true }).map((m) => m.to as string))];
    return [];
  }, [sel, game, canMove]);
  const checkSq = useMemo(() => {
    if (!game.inCheck()) return null;
    for (const r of game.board()) for (const c of r) if (c && c.type === 'k' && c.color === turn) return c.square as string;
    return null;
  }, [game, turn]);

  const xy = (sq: string): [number, number] => {
    const f = 'abcdefgh'.indexOf(sq[0]);
    const r = Number(sq[1]) - 1;
    return orientation === 'w' ? [f, 7 - r] : [7 - f, r];
  };
  const at = (cx: number, cy: number): string | null => {
    const b = root.current!.getBoundingClientRect();
    const x = Math.floor(((cx - b.left) / b.width) * 8);
    const y = Math.floor(((cy - b.top) / b.height) * 8);
    if (x < 0 || y < 0 || x > 7 || y > 7) return null;
    return orientation === 'w' ? 'abcdefgh'[x] + (8 - y) : 'abcdefgh'[7 - x] + (y + 1);
  };

  // Nova posição: anima as peças e toca o som do lance.
  useLayoutEffect(() => {
    if (prevFen.current === fen) return;
    const before = prevFen.current;
    prevFen.current = fen;
    setPieces((p) => diff(p, fen));
    setSel(null);
    setPromo(null);
    if (!silent) {
      const n = (f: string) => (f.split(' ')[0].match(/[a-z]/gi) ?? []).length;
      const changed = fenToBoard(before).filter((p, i) => p !== fenToBoard(fen)[i]).length;
      if (changed > 0 && changed <= 4) {
        if (game.inCheck()) sounds.playCheck();
        else if (n(before) > n(fen)) sounds.playCapture();
        else sounds.playMove();
      }
    }
  }, [fen, game, silent]);

  const attempt = (from: string, to: string, promotion?: string): boolean => {
    const g = mk(fen);
    const opts = g.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!opts.length) return false;
    if (opts[0].promotion && !promotion) {
      setPromo({ from, to, color: opts[0].color as Side });
      return true;
    }
    const m = g.move({ from, to, promotion });
    const ok = onMove?.({ from, to, promotion: m.promotion, san: m.san, fen: g.fen(), captured: m.captured });
    setSel(null);
    return ok !== false;
  };

  // Pré-lance: executa assim que a vez chegar.
  useEffect(() => {
    if (!pre || !canMove) return;
    const p = pre;
    setPre(null);
    const promoQ = /p/i.test(fenToBoard(fen)['abcdefgh'.indexOf(p.from[0]) + (8 - Number(p.from[1])) * 8] ?? '') && /[18]/.test(p.to[1]);
    const t = setTimeout(() => attempt(p.from, p.to, promoQ ? 'q' : undefined), 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, canMove]);

  const place = (el: HTMLDivElement, sq: string) => {
    const [x, y] = xy(sq);
    el.style.transform = `translate(${x * 100}%,${y * 100}%)`;
  };
  const toggleCircle = (sq: string, c: DrawColor) => {
    const list = circles ?? [];
    const i = list.findIndex((x) => x[0] === sq);
    const same = i >= 0 && (list[i][1] ?? 'g') === c;
    const next = list.filter((_, k) => k !== i);
    if (!same) next.push([sq, c]);
    onDraw?.(arrows ?? [], next);
  };
  const toggleArrow = (a: string, b: string, c: DrawColor) => {
    const list = arrows ?? [];
    const i = list.findIndex((x) => x[0] === a && x[1] === b);
    const same = i >= 0 && (list[i][2] ?? 'g') === c;
    const next = list.filter((_, k) => k !== i);
    if (!same) next.push([a, b, c]);
    onDraw?.(next, circles ?? []);
  };

  const down = (e: React.PointerEvent) => {
    if (promo) return;
    const sq = at(e.clientX, e.clientY);
    if (!sq) return;
    sounds.unlockOnce();
    const right = e.button === 2;
    if (onDraw && (right || drawMode)) {
      e.preventDefault();
      const c: DrawColor = drawMode && !right ? drawMode : e.shiftKey ? 'r' : e.altKey ? 'b' : e.ctrlKey ? 'y' : 'g';
      pen.current = { from: sq, color: c };
      setPenTo(sq);
      root.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (right) {
      setPre(null);
      return;
    }
    if (onSquare) {
      onSquare(sq);
      return;
    }
    if (!movable) return;
    if (pre) setPre(null);
    const pc = pieces.find((p) => p.sq === sq);
    const color: Side | null = pc ? (pc.p === pc.p.toUpperCase() ? 'w' : 'b') : null;
    if (sel && sel !== sq) {
      if (canMove && dests.includes(sq)) {
        attempt(sel, sq);
        return;
      }
      if (!canMove && premove) {
        if (!(color === movable)) {
          setPre({ from: sel, to: sq });
          setSel(null);
          return;
        }
      }
    }
    const mine = pc && (movable === 'both' ? color === turn : color === movable) && (canMove || premove);
    if (!mine || !pc) {
      setSel(null);
      return;
    }
    e.preventDefault();
    const el = els.current.get(pc.id)!;
    drag.current = { id: pc.id, from: sq, moved: false, x: e.clientX, y: e.clientY, was: sel === sq, el };
    setSel(sq);
    root.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (pen.current) {
      setPenTo(at(e.clientX, e.clientY));
      return;
    }
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const b = root.current!.getBoundingClientRect();
    const s = b.width / 8;
    d.el.classList.add('drag');
    d.el.classList.remove('mv');
    // No toque, levanta a peça para o dedo não cobrir.
    const lift = e.pointerType === 'touch' ? s * 0.55 : 0;
    d.el.style.transform = `translate(${e.clientX - b.left - s / 2}px,${e.clientY - b.top - s / 2 - lift}px)${lift ? ' scale(1.35)' : ''}`;
    setHover(at(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    if (pen.current) {
      const { from, color } = pen.current;
      pen.current = null;
      setPenTo(null);
      const to = at(e.clientX, e.clientY);
      if (to === from) toggleCircle(from, color);
      else if (to) toggleArrow(from, to, color);
      return;
    }
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setHover(null);
    d.el.classList.remove('drag');
    if (!d.moved) {
      if (d.was) setSel(null);
      return;
    }
    const to = at(e.clientX, e.clientY);
    let ok = false;
    if (to && to !== d.from && e.type !== 'pointercancel') {
      if (canMove) {
        skipAnim.current = to;
        ok = attempt(d.from, to);
      } else if (premove) {
        setPre({ from: d.from, to });
        setSel(null);
      }
    }
    if (ok && to) place(d.el, to);
    else {
      skipAnim.current = null;
      d.el.classList.add('mv');
      place(d.el, d.from);
    }
  };

  // Se o lance foi recusado pela tela, a posição não muda: devolve as peças às casas.
  useLayoutEffect(() => {
    for (const p of pieces) {
      const el = els.current.get(p.id);
      if (!el || drag.current?.id === p.id) continue;
      const anim = prefs.anim && skipAnim.current !== p.sq;
      el.classList.toggle('mv', anim);
      place(el, p.sq);
    }
    skipAnim.current = null;
  });

  const flip = (s: string) => {
    const [x, y] = xy(s);
    return { left: `${x * 12.5}%`, top: `${y * 12.5}%` };
  };
  const under: { sq: string; bg: string }[] = [];
  if (lastMove) under.push({ sq: lastMove.from, bg: theme.last }, { sq: lastMove.to, bg: theme.last });
  for (const [sq, c] of Object.entries(tint ?? {})) under.push({ sq, bg: c });
  if (checkSq) under.push({ sq: checkSq, bg: 'radial-gradient(circle, rgba(226,40,40,.95) 5%, rgba(226,40,40,.55) 50%, transparent 78%)' });
  if (sel) under.push({ sq: sel, bg: 'rgba(40,170,110,.55)' });
  if (pre) under.push({ sq: pre.from, bg: 'rgba(60,110,220,.5)' }, { sq: pre.to, bg: 'rgba(60,110,220,.5)' });
  if (hover && dests.includes(hover)) under.push({ sq: hover, bg: 'rgba(40,170,110,.4)' });

  const c8 = (sq: string): [number, number] => {
    const [x, y] = xy(sq);
    return [x + 0.5, y + 0.5];
  };
  const allArrows: Arrow[] = [...(arrows ?? [])];
  const allCircles: Circle[] = [...(circles ?? [])];
  if (pen.current && penTo) {
    if (penTo === pen.current.from) allCircles.push([penTo, pen.current.color]);
    else allArrows.push([pen.current.from, penTo, pen.current.color]);
  }
  const files = orientation === 'w' ? 'abcdefgh' : 'hgfedcba';

  return (
    <div className="bdwrap w-full">
      <div
        ref={root}
        className={`bd ${!movable && !onSquare && !drawMode ? 'scrollable' : ''}`}
        style={{ backgroundImage: `conic-gradient(${theme.dark} 25%, ${theme.light} 0 50%, ${theme.dark} 0 75%, ${theme.light} 0)`, backgroundSize: '25% 25%', backgroundPosition: '0 0' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        role="application"
        aria-label={`Tabuleiro. ${turn === 'w' ? 'Brancas' : 'Pretas'} jogam.`}
      >
        {under.map((u, i) => <div key={`${u.sq}${i}`} className="sq" style={{ ...flip(u.sq), background: u.bg }} />)}
        {prefs.coords && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <span key={i}>
            <span className="co" style={{ left: '.6%', top: `${i * 12.5 + 0.8}%`, color: i % 2 ? theme.light : theme.dark }}>{orientation === 'w' ? 8 - i : i + 1}</span>
            <span className="co" style={{ left: `${(i + 1) * 12.5 - 0.6}%`, bottom: '.7%', transform: 'translateX(-100%)', color: i % 2 ? theme.dark : theme.light }}>{files[i]}</span>
          </span>
        ))}
        {pieces.map((p) => (
          <div
            key={p.id}
            ref={(el) => { if (el) { if (!els.current.has(p.id)) place(el, p.sq); els.current.set(p.id, el); } else els.current.delete(p.id); }}
            className="pc"
            data-sq={p.sq}
            data-p={p.p}
            style={{ backgroundImage: `url("${pieceUrl(prefs.pieces, p.p)}")` }}
          />
        ))}
        {stars?.map((s) => (
          <div key={s} className="sq grid place-items-center" style={{ ...flip(s), zIndex: 3 }}>
            <svg viewBox="0 0 24 24" className="pop size-[62%]"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z" fill="#f5b82e" stroke="#a06a00" strokeWidth="1.2" strokeLinejoin="round" /></svg>
          </div>
        ))}
        {prefs.dests && dests.map((d) => {
          const occ = pieces.some((p) => p.sq === d);
          return <div key={d} className="sq" style={{ ...flip(d), zIndex: 3, background: occ ? 'radial-gradient(circle, transparent 0 57%, rgba(22,33,63,.3) 58%)' : 'radial-gradient(circle, rgba(22,33,63,.3) 0 21%, transparent 22%)' }} />;
        })}
        {(allArrows.length > 0 || allCircles.length > 0) && (
          <svg className="draw" viewBox="0 0 8 8">
            {allCircles.map(([s, c], i) => {
              const [x, y] = c8(s);
              return <circle key={`c${i}`} cx={x} cy={y} r=".44" fill="none" stroke={DC[c ?? 'g']} strokeWidth=".08" opacity=".9" />;
            })}
            {allArrows.map(([a, b, c], i) => {
              const [x1, y1] = c8(a);
              const [x2, y2] = c8(b);
              const L = Math.hypot(x2 - x1, y2 - y1) || 1;
              const [ux, uy] = [(x2 - x1) / L, (y2 - y1) / L];
              const tip = 0.12;
              const [tx, ty] = [x2 - ux * tip, y2 - uy * tip];
              const [bx, by] = [tx - ux * 0.36, ty - uy * 0.36];
              return (
                <g key={`a${i}`} fill={DC[c ?? 'g']} stroke={DC[c ?? 'g']} opacity=".82">
                  <line x1={x1 + ux * 0.28} y1={y1 + uy * 0.28} x2={bx} y2={by} strokeWidth=".15" strokeLinecap="round" />
                  <path stroke="none" d={`M${tx} ${ty}L${bx - uy * 0.23} ${by + ux * 0.23}L${bx + uy * 0.23} ${by - ux * 0.23}Z`} />
                </g>
              );
            })}
          </svg>
        )}
        {badge && (
          <div className="sq" style={{ ...flip(badge.sq), zIndex: 6 }}>
            <span className="pop absolute -right-[8%] -top-[8%] grid size-[46%] place-items-center rounded-full border-2 border-white font-bold leading-none text-white" style={{ background: badge.color, fontSize: 'clamp(9px,2.7cqw,16px)' }}>{badge.text}</span>
          </div>
        )}
        {promo && (
          <div className="absolute inset-0 z-20 bg-ink/45" onPointerDown={(e) => { e.stopPropagation(); setPromo(null); setSel(null); skipAnim.current = null; setPieces((p) => [...p]); }}>
            <div className="absolute flex w-[12.5%] flex-col overflow-hidden rounded-md bg-white shadow-xl" style={{ left: flip(promo.to).left, ...(xy(promo.to)[1] === 0 ? { top: 0 } : { bottom: 0, flexDirection: 'column-reverse' }) }}>
              {(['q', 'n', 'r', 'b'] as const).map((k) => (
                <button key={k} type="button" aria-label={{ q: 'Dama', n: 'Cavalo', r: 'Torre', b: 'Bispo' }[k]} className="aspect-square w-full bg-contain hover:bg-gold/50" style={{ backgroundImage: `url("${pieceUrl(prefs.pieces, promo.color === 'w' ? k.toUpperCase() : k)}")` }}
                  onPointerDown={(e) => { e.stopPropagation(); const p = promo; setPromo(null); attempt(p.from, p.to, k); }} />
              ))}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
});

/** Posição pequena, só para ver. */
export const MiniBoard = memo(function MiniBoard({ fen, flip = false, className = '' }: { fen: string; flip?: boolean; className?: string }) {
  const { board, pieces } = usePrefs();
  const t = BOARDS[board] ?? BOARDS.torneio;
  const b = useMemo(() => fenToBoard(fen), [fen]);
  return (
    <div className={`relative aspect-square w-full overflow-hidden rounded ${className}`} aria-hidden="true"
      style={{ backgroundImage: `conic-gradient(${t.dark} 25%, ${t.light} 0 50%, ${t.dark} 0 75%, ${t.light} 0)`, backgroundSize: '25% 25%' }}>
      {b.map((p, i) => {
        if (!p) return null;
        const k = flip ? 63 - i : i;
        return <div key={i} className="absolute size-[12.5%] bg-contain" style={{ left: `${(k % 8) * 12.5}%`, top: `${Math.floor(k / 8) * 12.5}%`, backgroundImage: `url("${pieceUrl(pieces, p)}")` }} />;
      })}
    </div>
  );
});
