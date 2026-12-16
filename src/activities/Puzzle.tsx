import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Lightbulb, RotateCcw, X } from 'lucide-react';
import { Board } from '../board/Board';
import type { BoardMove } from '../board/Board';
import { San } from '../board/Study';
import { mk, tryMove } from '../lib/pgn';
import type { PuzzleItem, Side } from '../types';
import { cx } from '../ui/kit';
import { sounds } from '../lib/audio';
import { Shell, useRun } from './Shell';
import type { PlayProps } from './Shell';

export function puzzleItems(data: any): PuzzleItem[] {
  if (Array.isArray(data?.items)) return data.items;
  return data?.fen ? [{ fen: data.fen, solutionMoves: data.solutionMoves ?? [], hint: data.hint, explanation: data.explanation }] : [];
}

export type Result = 'first' | 'retry' | 'shown';
/** Um exercício: confere o lance, responde pelo adversário e avisa quando termina. */
export function usePuzzle(item: PuzzleItem | undefined, onSolved?: (r: Result, tries: number) => void, onWrong?: () => void) {
  const [fen, setFen] = useState(item?.fen ?? '');
  const [idx, setIdx] = useState(0);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [state, setState] = useState<'play' | 'wait' | 'wrong' | 'done'>('play');
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState(0);
  const [shown, setShown] = useState(false);
  const [bad, setBad] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms));
  const cb = useRef({ onSolved, onWrong });
  cb.current = { onSolved, onWrong };
  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setFen(item?.fen ?? ''); setIdx(0); setLast(null); setState('play'); setTries(0); setHint(0); setShown(false); setBad(null);
    return () => timers.current.forEach(clearTimeout);
  }, [item]);
  const side = (item?.fen.split(' ')[1] ?? 'w') as Side;

  const done = (t: number, s: boolean, h: number) => {
    setState('done');
    cb.current.onSolved?.(s ? 'shown' : t || h > 1 ? 'retry' : 'first', t + 1);
  };
  const reply = (from: string, i: number, after: () => void) => {
    const san = item!.solutionMoves[i];
    if (!san) return after();
    setState('wait');
    later(() => {
      const g = mk(from);
      const m = tryMove(g, san);
      if (m) {
        setFen(g.fen());
        setLast({ from: m.from, to: m.to });
      }
      setIdx(i + 1);
      setState('play');
      if (i + 1 >= item!.solutionMoves.length) after();
    }, 420);
  };
  const play = (m: BoardMove): boolean => {
    if (!item || state !== 'play') return false;
    const want = mk(fen);
    const w = tryMove(want, item.solutionMoves[idx] ?? '');
    const mate = /#/.test(m.san);
    const ok = m.san === w?.san || mate || (idx === 0 && (item.alt ?? []).includes(m.san));
    setFen(m.fen);
    setLast({ from: m.from, to: m.to });
    if (ok) {
      setHint(0);
      setBad(null);
      if (mate || m.san !== w?.san || idx + 1 >= item.solutionMoves.length) done(tries, shown, hint);
      else reply(m.fen, idx + 1, () => done(tries, shown, hint));
    } else {
      setState('wrong');
      setTries((t) => t + 1);
      setBad(m.san);
      cb.current.onWrong?.();
      later(() => sounds.playError(), 120);
      const back = fen;
      later(() => { setFen(back); setLast(null); setState('play'); }, 750);
    }
    return true;
  };
  const solve = () => {
    if (!item) return;
    setShown(true);
    setState('wait');
    let f = fen;
    const step = (i: number) => {
      if (i >= item.solutionMoves.length) return done(tries, true, hint);
      const g = mk(f);
      const m = tryMove(g, item.solutionMoves[i]);
      if (!m) return done(tries, true, hint);
      f = g.fen();
      setFen(f);
      setLast({ from: m.from, to: m.to });
      setIdx(i + 1);
      later(() => step(i + 1), 800);
    };
    later(() => step(idx), 250);
  };
  const hintSq = useMemo(() => (hint > 1 && item && state !== 'done' ? tryMove(mk(fen), item.solutionMoves[idx] ?? '')?.from : undefined), [hint, fen, idx, item, state]);
  return { fen, last, state, tries, hint, setHint, shown, bad, side, play, solve, hintSq, idx };
}

export function PuzzlePlayer(p: PlayProps) {
  const items = useMemo(() => puzzleItems(p.content.data), [p.content]);
  const run = useRun(p.assignment);
  const prog = p.assignment?.sub.progress;
  const [i, setI] = useState<number>(Math.min(prog?.i ?? 0, Math.max(0, items.length - 1)));
  const [res, setRes] = useState<Result[]>(prog?.res ?? []);
  const [tot, setTot] = useState<number>(prog?.tot ?? 0);
  const item = items[i];
  const z = usePuzzle(item, (r, t) => {
    const nr = [...res, r];
    setRes(nr);
    setTot((x) => x + t);
    run.save({ progress: { i: Math.min(i + 1, items.length - 1), res: i + 1 < items.length ? nr : res, tot: tot + t } });
    sounds.playSuccess();
  });
  if (!item) return <Shell {...p}><p className="p-8 text-center text-mute">Esta atividade ainda não tem posições.</p></Shell>;
  const end = i + 1 >= items.length;
  const go = () => {
    if (!end) return setI(i + 1);
    const pts = res.reduce((s, r) => s + (r === 'first' ? 100 : r === 'retry' ? 70 : 30), 0);
    run.finish({ score: pts / items.length, firstTry: res.every((r) => r === 'first'), attempts: tot, sub: { detail: { res } } });
  };
  const done = z.state === 'done';
  const r = res[i];
  return (
    <Shell {...p} step={items.length > 1 ? [i + (done ? 1 : 0), items.length] : undefined}>
      <div className="play">
        <div className="boardbox">
          <Board fen={z.fen} orientation={z.side} movable={z.state === 'play' ? z.side : null} onMove={z.play} lastMove={z.last}
            tint={z.hintSq ? { [z.hintSq]: 'rgba(245,184,46,.65)' } : undefined}
            badge={done && z.last ? { sq: z.last.to, text: '✓', color: '#1e8a53' } : z.state === 'wrong' && z.last ? { sq: z.last.to, text: '✗', color: '#c73a3a' } : null} />
        </div>
        <div className="flex flex-col gap-3">
          <div className={cx('rounded-2xl p-5', done ? (r === 'shown' ? 'bg-wash' : 'bg-okbg') : z.bad ? 'bg-badbg' : 'bg-wash')} aria-live="polite">
            <p className="flex items-center gap-2 text-lg font-semibold leading-snug">
              {done ? <Check className="size-6 shrink-0 text-ok" /> : z.bad ? <X className="size-6 shrink-0 text-bad" /> : <span className={cx('size-5 shrink-0 rounded-full border-2 border-ink', z.side === 'w' ? 'bg-white' : 'bg-ink')} />}
              {done ? (r === 'first' ? 'Isso! De primeira.' : r === 'shown' ? 'Esta era a solução.' : 'Você achou!') : z.bad ? <span><San san={z.bad} /> não resolve. Tente outro.</span> : z.idx > 0 ? 'Muito bem, continue.' : `Jogam as ${z.side === 'w' ? 'brancas' : 'pretas'}. Qual é o melhor lance?`}
            </p>
            {p.content.description && !done && <p className="mt-2 text-sm text-ink2">{p.content.description}</p>}
            {done && item.explanation && <p className="mt-2 text-ink2">{item.explanation}</p>}
            {!done && z.hint > 0 && <p className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-sm">{item.hint || 'Olhe primeiro os xeques, depois as capturas.'}{z.hint > 1 && ' A peça certa está marcada no tabuleiro.'}</p>}
          </div>
          {done ? (
            <button className="btn btn-main min-h-12 text-base" onClick={go} autoFocus>{end ? 'Concluir' : 'Próximo'}<ArrowRight className="size-5" /></button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-line flex-1" onClick={() => z.setHint((h) => Math.min(2, h + 1))} disabled={z.hint > 1 || z.state !== 'play'}><Lightbulb className="size-4" />{z.hint ? 'Mostrar a peça' : 'Dica'}</button>
              {z.tries >= 2 && <button className="btn btn-line flex-1" onClick={z.solve} disabled={z.state !== 'play'}><Eye className="size-4" />Ver solução</button>}
            </div>
          )}
          {items.length > 1 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Resultado por exercício">
              {items.map((_, k) => <span key={k} className={cx('grid size-7 place-items-center rounded-md text-xs font-semibold', k === i && 'outline-2 outline-court', res[k] === 'first' ? 'bg-ok text-white' : res[k] === 'retry' ? 'bg-gold' : res[k] === 'shown' ? 'bg-[#c3cadd]' : 'bg-wash text-mute')}>{k + 1}</span>)}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
export { RotateCcw };
