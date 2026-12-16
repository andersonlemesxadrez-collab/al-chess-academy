import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Crosshair, Loader2, Microscope, Sparkles } from 'lucide-react';
import { Board } from '../board/Board';
import { EvalBar, MoveList, NavBar, San } from '../board/Study';
import { MARK, REVIEW_LEVELS, puzzlesFromGame, reviewGame } from '../lib/analysis';
import type { GameReport, Mark, ReviewLevel } from '../lib/analysis';
import { isAbort, winPct } from '../lib/engine';
import { buildTree, tryMove, mk, toPgn } from '../lib/pgn';
import { getPrefs } from '../lib/prefs';
import type { GameDoc, Side } from '../types';
import { Bar, copyText, cx } from '../ui/kit';
import { toast } from '../ui/toast';
import { usePuzzle } from './Puzzle';

const ORDER: Mark[] = ['great', 'best', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];

/** Análise completa da partida: gráfico, precisão, erros explicados e "refazer meus erros". */
export function GameReview({ moves, startFen, side, report, onReport, names, canRetry = true, start = 'end' }: {
  moves: string[]; startFen?: string; side: Side; report?: GameReport | null; onReport?: (r: GameReport) => void; names?: { w: string; b: string }; canRetry?: boolean; start?: 'end' | 'start';
}) {
  const doc = useMemo<GameDoc>(() => ({ startFen, moves: moves.map((san) => ({ san })) }), [moves, startFen]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const [cur, setCur] = useState(start === 'end' ? (tree.main[tree.main.length - 1] ?? '') : '');
  const good = report?.v === 2 ? report : null;
  const [rep, setRep] = useState<GameReport | null>(good);
  const [prog, setProg] = useState(0);
  const [fail, setFail] = useState(false);
  const [flip, setFlip] = useState(side);
  const [retry, setRetry] = useState(false);
  const cb = useRef(onReport);
  cb.current = onReport;
  const job = useRef<AbortController | null>(null);
  const [running, setRunning] = useState<ReviewLevel | null>(null);
  const analyse = (level: ReviewLevel) => {
    job.current?.abort();
    const c = new AbortController();
    job.current = c;
    setRunning(level); setProg(0); setFail(false);
    reviewGame(moves, startFen, side, { level, signal: c.signal, onProgress: (p) => !c.signal.aborted && setProg(p), notation: getPrefs().notation })
      .then((r) => { if (c.signal.aborted) return; setRep(r); setRunning(null); cb.current?.(r); })
      .catch((e) => { if (c.signal.aborted || isAbort(e)) return; setRunning(null); setFail(true); });
  };
  useEffect(() => {
    if (!good && moves.length >= 4) analyse('quick');
    return () => job.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const stop = () => { job.current?.abort(); setRunning(null); };
  const i = tree.main.indexOf(cur);
  const n = tree.nodes[cur];
  const r = i >= 0 ? rep?.moves[i] : undefined;
  const marks = useMemo(() => {
    const o: Record<string, { color: string; sign: string }> = {};
    rep?.moves.forEach((m, k) => { if (['great', 'inaccuracy', 'mistake', 'blunder'].includes(m.mark)) o[tree.main[k]] = { color: MARK[m.mark].color, sign: MARK[m.mark].sign }; });
    return o;
  }, [rep, tree]);
  const best = r?.best && r.mark !== 'best' && r.mark !== 'great' && r.mark !== 'book' ? tryMove(mk(n.before), r.best) : null;
  const fixes = useMemo(() => (rep ? puzzlesFromGame(moves, startFen, rep, side) : []), [rep, moves, startFen, side]);
  if (retry && fixes.length) return <Retry items={fixes} onBack={() => setRetry(false)} />;
  return (
    <div className="play">
      <div className="boardbox">
        {rep && <div className="mb-2"><EvalBar cp={r?.cp ?? 20} mate={r?.mate ?? null} flip={flip === 'b'} /></div>}
        <Board fen={n?.fen ?? tree.startFen} orientation={flip} lastMove={n ? { from: n.from, to: n.to } : null} badge={r && n ? { sq: n.to, text: MARK[r.mark].sign, color: MARK[r.mark].color } : null} arrows={best ? [[best.from, best.to, 'g']] : undefined} />
        <NavBar tree={tree} cur={cur} onGo={setCur} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')} />
      </div>
      <div className="flex flex-col gap-3">
        {!rep && moves.length >= 4 && <div className="rounded-2xl bg-wash p-4"><p className="flex items-center gap-2 font-semibold">{fail ? 'Não consegui analisar esta partida agora.' : <><Loader2 className="size-5 animate-spin text-court" />Analisando cada lance…</>}</p>{!fail && <Bar pct={prog * 100} className="mt-3" />}</div>}
        {rep && (
          <>
            <Graph rep={rep} at={i} onGo={(k) => setCur(tree.main[k])} />
            <div className="grid grid-cols-2 gap-2">
              {(['w', 'b'] as const).map((s) => (
                <div key={s} className={cx('rounded-xl border p-3', s === side ? 'border-court bg-[#f2f5fe]' : 'border-line')}>
                  <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-mute"><span className={cx('size-3 shrink-0 rounded-full border border-ink', s === 'w' ? 'bg-white' : 'bg-ink')} />{names?.[s] ?? (s === 'w' ? 'Brancas' : 'Pretas')}</p>
                  <p className="text-2xl font-semibold tabular-nums">{rep.accuracy[s]}%</p>
                  <p className="text-[13px] text-mute">de precisão</p>
                </div>
              ))}
            </div>
            <div className="min-h-[92px] rounded-2xl bg-wash p-4" aria-live="polite">
              {r && n ? <><p className="font-semibold" style={{ color: MARK[r.mark].color }}><span className="text-ink"><San san={n.san} /></span> {MARK[r.mark].label.toLowerCase()}</p>{r.note ? <p className="mt-1 text-sm">{r.note}</p> : r.mark === 'good' && r.best && r.best !== n.san ? <p className="mt-1 text-sm text-mute">O motor preferia <San san={r.best} />.</p> : null}</> : <><p className="font-semibold">{rep.opening ? `Abertura: ${rep.opening}` : 'Resumo'}</p><p className="mt-1 text-sm">{rep.summary}</p></>}
            </div>
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-sm">
              {ORDER.filter((m) => rep.counts.w[m] || rep.counts.b[m]).map((m) => <div key={m} className="contents"><span className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: MARK[m].color }}>{MARK[m].sign}</span>{MARK[m].plural}</span><span className="w-8 text-right tabular-nums">{rep.counts.w[m] ?? 0}</span><span className="w-8 text-right tabular-nums">{rep.counts.b[m] ?? 0}</span></div>)}
            </div>
            {running ? <div className="rounded-xl border border-line p-3"><p className="flex items-center gap-2 text-sm font-semibold"><Loader2 className="size-4 animate-spin text-court" />Análise {REVIEW_LEVELS[running].name.toLowerCase()} em andamento<button className="btn btn-ghost btn-sm ml-auto" onClick={stop}>Parar</button></p><Bar pct={prog * 100} className="mt-2" /><p className="mt-2 text-[13px] text-mute">Pode levar alguns minutos. Deixe esta tela aberta.</p></div>
              : <div className="flex flex-wrap items-center gap-2 text-sm text-mute"><span className="mr-auto">Análise {REVIEW_LEVELS[rep.level ?? 'quick'].name.toLowerCase()}{rep.depth ? `, profundidade ${rep.depth}` : ''}</span>{(['deep', 'max'] as const).filter((l) => l !== rep.level && !(rep.level === 'max')).map((l) => <button key={l} className="btn btn-line btn-sm" onClick={() => analyse(l)}><Microscope className="size-4" />{REVIEW_LEVELS[l].name}</button>)}</div>}
            {fail && <p className="text-sm text-bad">Não consegui refazer a análise agora.</p>}
            {canRetry && fixes.length > 0 && <button className="btn btn-gold min-h-12" onClick={() => setRetry(true)}><Crosshair className="size-5" />Refazer {fixes.length === 1 ? 'o erro' : `os ${fixes.length} erros`}</button>}
          </>
        )}
        <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} marks={marks} className="panel max-h-60 p-2" />
        <button className="btn btn-ghost btn-sm self-start" onClick={async () => toast((await copyText(toPgn({ ...doc, white: names?.w, black: names?.b }))) ? 'PGN copiado' : 'Não foi possível copiar')}><Copy className="size-4" />Copiar PGN</button>
      </div>
    </div>
  );
}

function Graph({ rep, at, onGo }: { rep: GameReport; at: number; onGo: (i: number) => void }) {
  const N = rep.moves.length;
  const x = (i: number) => (N < 2 ? 0 : (i / (N - 1)) * 300);
  const y = (i: number) => 70 - (rep.moves[i].mate && rep.moves[i].mate !== 0 ? (rep.moves[i].mate! > 0 ? 100 : 0) : winPct(rep.moves[i].cp)) * 0.7;
  const line = rep.moves.map((_, i) => `${x(i).toFixed(1)} ${y(i).toFixed(1)}`).join('L');
  return (
    <svg viewBox="0 0 300 70" className="h-[72px] w-full cursor-pointer rounded-xl bg-[#2a3350]" preserveAspectRatio="none" role="img" aria-label="Gráfico da avaliação ao longo da partida" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); onGo(Math.round(((e.clientX - b.left) / b.width) * (N - 1))); }}>
      <path d={`M0 70L${line}L300 70Z`} fill="#eef1f9" />
      <path d="M0 35H300" stroke="#8d97b8" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="3 3" />
      {at >= 0 && <path d={`M${x(at)} 0V70`} stroke="#f5b82e" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      {rep.moves.map((m, i) => (m.mark === 'blunder' || m.mark === 'mistake') && <path key={i} d={`M${x(i)} ${y(i)}h0.01`} stroke={MARK[m.mark].color} strokeWidth="8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}

function Retry({ items, onBack }: { items: ReturnType<typeof puzzlesFromGame>; onBack: () => void }) {
  const [i, setI] = useState(0);
  const it = items[i];
  const z = usePuzzle(it);
  return (
    <div className="play">
      <div className="boardbox"><Board fen={z.fen} orientation={z.side} movable={z.state === 'play' ? z.side : null} onMove={z.play} lastMove={z.last} tint={z.hintSq ? { [z.hintSq]: 'rgba(245,184,46,.65)' } : undefined} /></div>
      <div className="flex flex-col gap-3">
        <div className={cx('rounded-2xl p-5', z.state === 'done' ? 'bg-okbg' : z.bad ? 'bg-badbg' : 'bg-wash')}>
          <p className="text-lg font-semibold">{z.state === 'done' ? 'Agora sim!' : z.bad ? 'Ainda não. Procure melhor.' : `Erro ${i + 1} de ${items.length}: ache um lance melhor`}</p>
          <p className="mt-1 text-sm">{z.state === 'done' ? it.explanation : z.hint ? it.hint : ''}</p>
        </div>
        {z.state === 'done' ? <button className="btn btn-main min-h-12" onClick={() => (i + 1 < items.length ? setI(i + 1) : onBack())}>{i + 1 < items.length ? 'Próximo' : 'Voltar à análise'}</button>
          : <div className="flex gap-2"><button className="btn btn-line flex-1" onClick={() => z.setHint((h) => Math.min(2, h + 1))}><Sparkles className="size-4" />Dica</button><button className="btn btn-line flex-1" onClick={z.solve}>Ver lance</button></div>}
        <button className="btn btn-ghost self-start" onClick={onBack}>Voltar à análise</button>
      </div>
    </div>
  );
}
