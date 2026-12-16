import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MessageSquareQuote, Pencil, Send, Trash2, X } from 'lucide-react';
import { Board } from '../board/Board';
import { MoveList, NAGS, NAG_COLOR, NavBar, San } from '../board/Study';
import { addMove, buildTree, cutFrom, mk, normalizeDoc, parsePgn, tryMove } from '../lib/pgn';
import { coachEngine, isAbort, winPct } from '../lib/engine';
import type { DrawColor, GameDoc, MoveQuestion, PlyNote, Side } from '../types';
import { cx, plural } from '../ui/kit';
import { sounds } from '../lib/audio';
import { Shell, useRun } from './Shell';
import type { PlayProps } from './Shell';

export const PENS: { id: DrawColor; c: string; name: string }[] = [{ id: 'g', c: '#1f9d55', name: 'Verde' }, { id: 'r', c: '#d64545', name: 'Vermelho' }, { id: 'b', c: '#2f6fe0', name: 'Azul' }, { id: 'y', c: '#e0a400', name: 'Amarelo' }];
export function PenBar({ pen, setPen, onClear }: { pen: DrawColor | null; setPen: (p: DrawColor | null) => void; onClear?: () => void }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Desenhar no tabuleiro">
      <Pencil className="mr-1 size-4 text-mute" aria-hidden="true" />
      {PENS.map((p) => <button key={p.id} type="button" aria-label={`Caneta ${p.name.toLowerCase()}`} aria-pressed={pen === p.id} onClick={() => setPen(pen === p.id ? null : p.id)} className={cx('grid size-9 place-items-center rounded-lg', pen === p.id && 'bg-[#e2e7f3]')}><span className={cx('rounded-full transition-all', pen === p.id ? 'size-6' : 'size-4')} style={{ background: p.c }} /></button>)}
      {onClear && <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>Limpar</button>}
    </div>
  );
}
const header = (d: GameDoc) => [d.white && d.black && `${d.white} x ${d.black}`, d.event, d.date?.slice(0, 4)].filter(Boolean).join(', ');

/* ------------------------------------------------------------------ */
/* Pergunta no meio da partida                                          */
/* ------------------------------------------------------------------ */
export function AskBox({ q, value, onAnswer, tries }: { q: MoveQuestion; value: any; onAnswer: (v: any, ok: boolean | null) => void; tries?: number }) {
  const [t, setT] = useState(typeof value === 'string' ? value : '');
  const answered = value !== undefined;
  if (q.kind === 'move')
    return (
      <div className="rounded-2xl bg-[#e7edfd] p-4">
        <p className="font-semibold">{q.text || 'O que você jogaria aqui?'}</p>
        <p className="mt-1 text-sm text-ink2">{answered ? (q.explain ?? 'Muito bem!') : tries ? 'Não é esse. Tente outro lance no tabuleiro.' : 'Responda movendo a peça no tabuleiro.'}</p>
        {!answered && !!tries && tries > 1 && <button className="btn btn-line btn-sm mt-3" onClick={() => onAnswer('—', false)}>Continuar sem acertar</button>}
      </div>
    );
  if (q.kind === 'choice')
    return (
      <div className="rounded-2xl bg-[#e7edfd] p-4">
        <p className="mb-3 font-semibold">{q.text}</p>
        <div className="grid gap-2">
          {(q.options ?? []).map((o, i) => (
            <button key={i} disabled={answered} onClick={() => { const ok = i === q.answer; (ok ? sounds.playCheck() : sounds.playError()); onAnswer(i, ok); }}
              className={cx('flex min-h-11 items-center justify-between gap-2 rounded-xl border bg-white px-4 py-2 text-left text-sm font-medium', answered && i === q.answer ? 'border-ok bg-okbg' : answered && i === value ? 'border-bad bg-badbg' : 'border-[#c9d0e2] hover:border-court')}>
              {o}{answered && i === q.answer && <Check className="size-4 shrink-0 text-ok" />}{answered && i === value && i !== q.answer && <X className="size-4 shrink-0 text-bad" />}
            </button>
          ))}
        </div>
        {answered && q.explain && <p className="mt-3 text-sm">{q.explain}</p>}
      </div>
    );
  return (
    <div className="rounded-2xl bg-[#e7edfd] p-4">
      <p className="mb-2 font-semibold">{q.text}</p>
      {answered ? <p className="rounded-xl bg-white px-3 py-2 text-sm">{value}</p> : (
        <><textarea className="field" rows={3} value={t} onChange={(e) => setT(e.target.value)} placeholder="Escreva o que você pensa" aria-label="Sua resposta" />
          <button className="btn btn-main btn-sm mt-2" disabled={t.trim().length < 2} onClick={() => onAnswer(t.trim(), null)}>Responder</button></>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Partida comentada pelo professor                                     */
/* ------------------------------------------------------------------ */
export function GamePlayer(p: PlayProps) {
  const doc = useMemo(() => normalizeDoc(p.content.data), [p.content]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const run = useRun(p.assignment);
  const [cur, setCur] = useState<string>(p.assignment?.sub.progress?.cur ?? '');
  const [ans, setAns] = useState<Record<string, any>>(p.assignment?.sub.answers ?? {});
  const [hits, setHits] = useState<Record<string, boolean>>(p.assignment?.sub.detail?.hits ?? {});
  const [tries, setTries] = useState<Record<string, number>>({});
  const [flip, setFlip] = useState<Side>(p.content.data?.side === 'b' ? 'b' : 'w');
  const [tryFen, setTryFen] = useState<string | null>(null);
  const n = tree.nodes[cur];
  const q = n?.item.question;
  const open = !!q && ans[cur] === undefined;
  const last = tree.main[tree.main.length - 1];
  const seen = useRef(new Set<string>());
  seen.current.add(cur);
  const go = (id: string) => {
    // Não deixa pular perguntas ainda sem resposta.
    const a = tree.main.indexOf(id);
    if (a >= 0) {
      const block = tree.main.findIndex((x, i) => i < a && tree.nodes[x].item.question && ans[x] === undefined);
      if (block >= 0) id = tree.main[block];
    }
    setTryFen(null);
    setCur(id);
    run.save({ progress: { cur: id }, answers: ans });
  };
  const answer = (v: any, ok: boolean | null) => {
    const a = { ...ans, [cur]: v };
    const h = ok === null ? hits : { ...hits, [cur]: ok };
    setAns(a);
    setHits(h);
    run.save({ answers: a, detail: { hits: h } }, 100);
  };
  const qs = tree.main.filter((id) => tree.nodes[id].item.question);
  const finish = () => {
    const g = Object.values(hits);
    const text = qs.some((id) => tree.nodes[id].item.question!.kind === 'text');
    run.finish({ score: g.length ? (g.filter(Boolean).length / g.length) * 100 : 100, firstTry: g.every(Boolean), attempts: 1, sub: { answers: ans, detail: { hits }, needsReview: text } });
  };
  const atEnd = cur === last && !open;
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox">
          <Board fen={tryFen ?? n?.fen ?? tree.startFen} orientation={flip} lastMove={n && !tryFen ? { from: n.from, to: n.to } : null} arrows={open ? undefined : n?.item.arrows} circles={open ? undefined : n?.item.circles}
            badge={n?.item.nag ? { sq: n.to, text: n.item.nag, color: NAG_COLOR[n.item.nag] } : null}
            movable={open && q.kind === 'move' && !tryFen ? (n.color === 'w' ? 'b' : 'w') : null}
            onMove={(m) => {
              const next = n.next ? tree.nodes[n.next].san : '';
              const ok = m.san === next || (q!.moves ?? []).includes(m.san);
              if (ok) { sounds.playSuccess(); answer(m.san, !tries[cur]); } else {
                sounds.playError();
                setTries({ ...tries, [cur]: (tries[cur] ?? 0) + 1 });
                setTryFen(m.fen);
                setTimeout(() => setTryFen(null), 700);
              }
            }} />
          <NavBar tree={tree} cur={cur} onGo={go} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')} block={open} />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          {header(doc) && <p className="text-sm font-medium text-mute">{header(doc)}</p>}
          <div className="rounded-2xl bg-wash p-5" aria-live="polite">
            {n ? <p className="mb-1 text-lg font-semibold">{n.num}{n.color === 'w' ? '.' : '…'} <San san={n.san} /> {n.item.nag && <span style={{ color: NAG_COLOR[n.item.nag] }}>{n.item.nag}</span>}</p> : <p className="mb-1 text-lg font-semibold">Vamos começar</p>}
            <p className="whitespace-pre-line text-ink2">{n ? (open ? 'Responda à pergunta para continuar.' : n.item.comment || 'Avance para o próximo lance.') : doc.intro || p.content.description || 'Use as setas para ver os lances e os comentários do professor.'}</p>
          </div>
          {q && <AskBox key={cur} q={q} value={ans[cur]} onAnswer={answer} tries={tries[cur]} />}
          {atEnd && p.assignment?.status !== 'completed' && <button className="btn btn-main min-h-12 text-base" onClick={finish}>Concluir estudo<Check className="size-5" /></button>}
          <MoveList doc={doc} tree={tree} cur={cur} onGo={go} className="panel max-h-72 p-2" />
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Comentários por lance (usado pelo aluno e na correção)               */
/* ------------------------------------------------------------------ */
export function NoteEditor({ note, onChange, readOnly, feedback, ask }: { note: PlyNote; onChange: (n: PlyNote) => void; readOnly?: boolean; feedback?: string; ask?: string }) {
  return (
    <div className="space-y-3">
      {ask && <p className="rounded-xl bg-[#e7edfd] px-4 py-3 font-medium">{ask}</p>}
      {readOnly ? (
        note.text ? <p className="whitespace-pre-line rounded-xl bg-wash px-4 py-3">{note.text}</p> : <p className="text-sm text-mute">Sem comentário neste lance.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Símbolo do lance">
            {NAGS.map((x) => <button key={x.id} type="button" title={x.name} aria-label={x.name} aria-pressed={note.nag === x.id} onClick={() => onChange({ ...note, nag: note.nag === x.id ? '' : x.id })} className="h-10 min-w-11 rounded-lg border px-2 text-base font-bold" style={note.nag === x.id ? { background: NAG_COLOR[x.id], borderColor: NAG_COLOR[x.id], color: '#fff' } : { color: NAG_COLOR[x.id], borderColor: '#c9d0e2' }}>{x.id}</button>)}
          </div>
          <textarea className="field" rows={4} value={note.text ?? ''} onChange={(e) => onChange({ ...note, text: e.target.value })} placeholder="O que você achou deste lance? Qual era a ideia?" aria-label="Seu comentário" />
        </>
      )}
      {feedback && <p className="flex gap-2 rounded-xl border border-[#b9dccb] bg-okbg px-4 py-3 text-sm"><MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-ok" /><span><b>Professor:</b> {feedback}</span></p>}
    </div>
  );
}
const hasNote = (n?: PlyNote) => !!n && !!(n.text?.trim() || n.nag || n.arrows?.length || n.circles?.length);

export function AnalysisPlayer(p: PlayProps) {
  const doc = useMemo(() => normalizeDoc(p.content.data), [p.content]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const run = useRun(p.assignment);
  const done = p.assignment?.status === 'completed';
  const [cur, setCur] = useState(tree.main[0] ?? '');
  const [notes, setNotes] = useState<Record<string, PlyNote>>(p.assignment?.sub.comments ?? {});
  const [pen, setPen] = useState<DrawColor | null>(null);
  const [flip, setFlip] = useState<Side>('w');
  const n = tree.nodes[cur];
  const note = notes[cur] ?? {};
  const fb = p.assignment?.sub.feedback;
  const min = p.content.data?.minComments ?? 3;
  const set = (x: PlyNote) => {
    const all = { ...notes, [cur]: x };
    if (!hasNote(x)) delete all[cur];
    setNotes(all);
    run.save({ comments: all });
  };
  const count = Object.values(notes).filter(hasNote).length;
  const asks = tree.main.filter((id) => tree.nodes[id].item.question);
  const missing = asks.filter((id) => !notes[id]?.text?.trim());
  const ok = count >= min && !missing.length;
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox">
          <Board fen={n?.fen ?? tree.startFen} orientation={flip} lastMove={n ? { from: n.from, to: n.to } : null} arrows={note.arrows ?? n?.item.arrows} circles={note.circles ?? n?.item.circles}
            onDraw={done ? undefined : (arrows, circles) => set({ ...note, arrows, circles })} drawMode={pen} badge={note.nag && n ? { sq: n.to, text: note.nag, color: NAG_COLOR[note.nag] } : null} />
          <NavBar tree={tree} cur={cur} onGo={setCur} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')} />
          {!done && <div className="mt-2"><PenBar pen={pen} setPen={setPen} onClear={note.arrows?.length || note.circles?.length ? () => set({ ...note, arrows: [], circles: [] }) : undefined} /></div>}
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink2">{doc.intro || p.content.description || 'Comente os lances que você achou importantes.'}</p>
          {fb && <Feedback fb={fb} />}
          <div className="panel p-4">
            <p className="mb-3 text-lg font-semibold">{n ? <>{n.num}{n.color === 'w' ? '.' : '…'} <San san={n.san} /></> : 'Posição inicial'}</p>
            {n ? <NoteEditor key={cur} note={note} onChange={set} readOnly={done} feedback={fb?.byId?.[cur]} ask={n.item.question?.text} /> : <p className="text-sm text-mute">Avance um lance para comentar.</p>}
          </div>
          <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} notes={notes} className="panel max-h-56 p-2" />
          {!done && (
            <div>
              <button className="btn btn-main min-h-12 w-full text-base" disabled={!ok} onClick={() => run.finish({ score: 100, firstTry: true, attempts: 1, sub: { comments: notes, needsReview: true } })}><Send className="size-4" />Enviar para o professor</button>
              <p className="mt-1.5 text-center text-[13px] text-mute">{missing.length ? <>Falta responder em <button className="font-semibold text-court underline" onClick={() => setCur(missing[0])}>{plural(missing.length, 'lance', 'lances')}</button>.</> : count < min ? `Comente pelo menos ${plural(min, 'lance', 'lances')}. Você já comentou ${count}.` : `${plural(count, 'lance comentado', 'lances comentados')}. Salvo automaticamente.`}</p>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
export function Feedback({ fb }: { fb: NonNullable<NonNullable<PlayProps['assignment']>['sub']['feedback']> }) {
  return (
    <div className="rounded-2xl border border-[#b9dccb] bg-okbg p-4">
      <p className="flex items-center gap-2 font-semibold"><MessageSquareQuote className="size-5 text-ok" />O professor respondeu{fb.stars ? <span className="ml-auto text-[#a87300]" aria-label={`${fb.stars} de 5 estrelas`}>{'★'.repeat(fb.stars)}</span> : null}</p>
      {fb.text && <p className="mt-1.5 whitespace-pre-line text-ink2">{fb.text}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Adivinhe o lance                                                     */
/* ------------------------------------------------------------------ */
export function GuessPlayer(p: PlayProps) {
  const doc = useMemo(() => normalizeDoc(p.content.data), [p.content]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const run = useRun(p.assignment);
  const d = p.content.data ?? {};
  const side: Side = d.side === 'b' ? 'b' : 'w';
  const from: number = d.fromPly ?? 0;
  const targets = tree.main.filter((id, i) => i >= from && tree.nodes[id].color === side);
  const [k, setK] = useState<number>(p.assignment?.sub.progress?.k ?? 0);
  const [pts, setPts] = useState<number[]>(p.assignment?.sub.progress?.pts ?? []);
  const [fen, setFen] = useState('');
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [phase, setPhase] = useState<'guess' | 'judge' | 'shown' | 'end'>('guess');
  const [mine, setMine] = useState<{ san: string; pts: number; note: string } | null>(null);
  const t = tree.nodes[targets[k]];
  useEffect(() => {
    if (!t) return;
    const prev = tree.nodes[t.prev];
    setFen(t.before);
    setLast(prev ? { from: prev.from, to: prev.to } : null);
    setPhase('guess');
    setMine(null);
  }, [k, t, tree]);
  if (!t) return <Shell {...p}><p className="p-8 text-center text-mute">Não há lances para adivinhar nesta partida.</p></Shell>;
  const guess = (san: string, after: string, m: { from: string; to: string }) => {
    setFen(after);
    setLast(m);
    if (san === t.san) return settle(san, 5, 'Igual ao da partida!');
    setPhase('judge');
    (async () => {
      let s = 1, note = 'Não foi o da partida.';
      try {
        const e = coachEngine();
        const a = await e.search(t.before, { depth: 18, movetime: 900 });
        const b = mk(after).isGameOver() ? null : await e.search(after, { depth: 18, movetime: 900 });
        const w = (cp: number) => (side === 'w' ? winPct(cp) : 100 - winPct(cp));
        const drop = w(a.lines[0]?.cp ?? 0) - (b ? w(b.lines[0]?.cp ?? 0) : mk(after).isCheckmate() ? 100 : 50);
        [s, note] = drop < 2.5 ? [4, 'Tão bom quanto o da partida!'] : drop < 7 ? [3, 'Um bom lance também.'] : drop < 14 ? [1, 'Dá para jogar, mas havia algo melhor.'] : [0, 'Este lance traz problemas.'];
      } catch (er) {
        if (isAbort(er)) return;
      }
      settle(san, s, note);
    })();
    return undefined;
  };
  const settle = (san: string, s: number, note: string) => {
    (s >= 3 ? sounds.playCheck() : sounds.playError());
    setMine({ san, pts: s, note });
    const np = [...pts, s];
    setPts(np);
    setPhase('shown');
    run.save({ progress: { k: k + 1 < targets.length ? k + 1 : k, pts: k + 1 < targets.length ? np : pts } });
    setTimeout(() => { setFen(t.fen); setLast({ from: t.from, to: t.to }); }, san === t.san ? 0 : 900);
  };
  const total = pts.reduce((a, b) => a + b, 0);
  const next = () => {
    if (k + 1 < targets.length) return setK(k + 1);
    run.finish({ score: (total / (targets.length * 5)) * 100, firstTry: pts.every((x) => x >= 3), attempts: 1, sub: { detail: { pts } } });
  };
  return (
    <Shell {...p} step={[k + (phase === 'shown' ? 1 : 0), targets.length]} right={<span className="chip bg-gold text-ink">{total} pts</span>}>
      <div className="play">
        <div className="boardbox"><Board fen={fen || t.before} orientation={side} movable={phase === 'guess' ? side : null} lastMove={last} onMove={(m) => void guess(m.san, m.fen, m)} /></div>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-mute">{header(doc)}</p>
          <div className={cx('rounded-2xl p-5', phase === 'shown' ? (mine!.pts >= 3 ? 'bg-okbg' : 'bg-warnbg') : 'bg-wash')} aria-live="polite">
            {phase === 'guess' && <><p className="text-lg font-semibold">O que {side === 'w' ? doc.white || 'as brancas' : doc.black || 'as pretas'} jogou no lance {t.num}?</p><p className="mt-1 text-sm text-mute">Igual ao da partida vale 5. Um lance tão bom quanto vale 4.</p></>}
            {phase === 'judge' && <p className="text-lg font-semibold">Conferindo o seu lance…</p>}
            {phase === 'shown' && mine && <><p className="text-lg font-semibold">{mine.note} <span className="whitespace-nowrap">+{mine.pts}</span></p>{mine.san !== t.san && <p className="mt-1">Você jogou <b><San san={mine.san} /></b>. Na partida foi <b><San san={t.san} /></b>.</p>}{t.item.comment && <p className="mt-2 text-ink2">{t.item.comment}</p>}</>}
          </div>
          {phase === 'shown' && <button className="btn btn-main min-h-12 text-base" onClick={next} autoFocus>{k + 1 < targets.length ? 'Próximo lance' : 'Concluir'}</button>}
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Enviar a própria partida                                             */
/* ------------------------------------------------------------------ */
export function SendGamePlayer(p: PlayProps) {
  const run = useRun(p.assignment);
  const done = p.assignment?.status === 'completed';
  const [doc, setDoc] = useState<GameDoc>(p.assignment?.sub.game ?? { moves: [] });
  const tree = useMemo(() => buildTree(doc), [doc]);
  const [cur, setCur] = useState('');
  const [notes, setNotes] = useState<Record<string, PlyNote>>(p.assignment?.sub.comments ?? {});
  const [paste, setPaste] = useState('');
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<'reg' | 'com'>(done ? 'com' : 'reg');
  const [flip, setFlip] = useState<Side>('w');
  const n = tree.nodes[cur];
  const fb = p.assignment?.sub.feedback;
  const put = (d: GameDoc, nt = notes) => { setDoc(d); run.save({ game: d, comments: nt }); };
  const setNote = (x: PlyNote) => { const a = { ...notes, [cur]: x }; if (!hasNote(x)) delete a[cur]; setNotes(a); run.save({ comments: a, game: doc }); };
  const load = () => {
    const g = parsePgn(paste)[0];
    if (!g?.doc.moves.length) return setErr('Não encontrei lances nesse texto. Copie a partida inteira (PGN) do site.');
    setErr(g.error ?? '');
    put({ ...g.doc, moves: g.doc.moves.map((m) => ({ san: m.san })) });
    setPaste('');
    setCur('');
  };
  const meta = (k: 'white' | 'black' | 'event' | 'result', label: string) => k === 'result' ? (
    <label className="block"><span className="label">{label}</span><select className="field" disabled={done} value={doc.result ?? '*'} onChange={(e) => put({ ...doc, result: e.target.value })}><option value="*">Não sei</option><option value="1-0">Brancas venceram</option><option value="0-1">Pretas venceram</option><option value="1/2-1/2">Empate</option></select></label>
  ) : <label className="block"><span className="label">{label}</span><input className="field" disabled={done} value={doc[k] ?? ''} onChange={(e) => put({ ...doc, [k]: e.target.value })} /></label>;
  const enough = tree.main.length >= 10;
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox">
          <Board fen={n?.fen ?? tree.startFen} orientation={flip} lastMove={n ? { from: n.from, to: n.to } : null} movable={done || tab === 'com' ? null : 'both'}
            onMove={(m) => { const base = cur && tree.nodes[cur].next ? cutFrom(doc, tree.nodes[cur].next!) : cur === '' && tree.main.length ? { ...doc, moves: [] } : doc; const r = addMove(base, cur, m.san); put(r.doc); setCur(r.id); }} />
          <NavBar tree={tree} cur={cur} onGo={setCur} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')}>
            {!done && tab === 'reg' && cur !== '' && <button type="button" className="btn btn-line btn-icon !w-auto flex-1" aria-label="Apagar a partir deste lance" onClick={() => { const pr = n.prev; put(cutFrom(doc, cur)); setCur(pr); }}><Trash2 className="size-4" /></button>}
          </NavBar>
        </div>
        <div className="flex flex-col gap-3">
          {p.content.description && <p className="text-sm text-ink2">{p.content.description}</p>}
          {fb && <Feedback fb={fb} />}
          {tab === 'reg' ? (
            <div className="panel space-y-3 p-4">
              <p className="font-semibold">1. Coloque a partida</p>
              {!tree.main.length && <><p className="text-sm text-mute">Jogue os lances no tabuleiro, dos dois lados, ou cole o PGN copiado do site onde você jogou.</p>
                <textarea className="field font-mono !text-[13px]" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="1. e4 e5 2. Nf3 …" aria-label="PGN da partida" /><button className="btn btn-soft btn-sm" onClick={load} disabled={!paste.trim()}>Usar esta partida</button></>}
              {err && <p className="text-sm text-bad">{err}</p>}
              {tree.main.length > 0 && <><div className="grid grid-cols-2 gap-3">{meta('white', 'Brancas')}{meta('black', 'Pretas')}{meta('event', 'Onde foi')}{meta('result', 'Resultado')}</div>
                <button className="btn btn-main w-full" disabled={!enough} onClick={() => { setTab('com'); setCur(tree.main[0]); }}>Comentar os lances</button>{!enough && <p className="text-center text-[13px] text-mute">Registre pelo menos 5 lances de cada lado.</p>}</>}
            </div>
          ) : (
            <div className="panel space-y-3 p-4">
              <div className="flex items-center justify-between"><p className="text-lg font-semibold">{n ? <>{n.num}{n.color === 'w' ? '.' : '…'} <San san={n.san} /></> : header(doc) || 'Posição inicial'}</p>{!done && <button className="btn btn-ghost btn-sm" onClick={() => setTab('reg')}>Editar partida</button>}</div>
              {n && <NoteEditor key={cur} note={notes[cur] ?? {}} onChange={setNote} readOnly={done} feedback={fb?.byId?.[cur]} />}
            </div>
          )}
          {tree.main.length > 0 && <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} notes={notes} className="panel max-h-56 p-2" />}
          {!done && tab === 'com' && <button className="btn btn-main min-h-12 text-base" onClick={() => run.finish({ score: 100, firstTry: true, attempts: 1, sub: { game: doc, comments: notes, needsReview: true } })}><Send className="size-4" />Enviar para o professor</button>}
        </div>
      </div>
    </Shell>
  );
}
export { tryMove };
