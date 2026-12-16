import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, Send, X } from 'lucide-react';
import { Board } from '../board/Board';
import { San } from '../board/Study';
import { mk, tryMove } from '../lib/pgn';
import { STARTS } from './registry';
import type { LessonSection, QuizQuestion, Side } from '../types';
import { cx } from '../ui/kit';
import { sounds } from '../lib/audio';
import { Shell, useRun } from './Shell';
import type { PlayProps } from './Shell';
import { Feedback } from './GameStudy';

/* ------------------------------------------------------------------ */
/* Questionário                                                         */
/* ------------------------------------------------------------------ */
export function QuizPlayer(p: PlayProps) {
  const qs: QuizQuestion[] = p.content.data?.questions ?? [];
  const run = useRun(p.assignment);
  const done = p.assignment?.status === 'completed';
  const [i, setI] = useState<number>(done ? 0 : (p.assignment?.sub.progress?.i ?? 0));
  const [ans, setAns] = useState<Record<string, any>>(p.assignment?.sub.answers ?? {});
  const [ok, setOk] = useState<Record<string, boolean>>(p.assignment?.sub.detail?.ok ?? {});
  const [txt, setTxt] = useState('');
  const [fen, setFen] = useState<string | null>(null);
  const q = qs[i];
  useEffect(() => { setTxt(typeof ans[i] === 'string' ? ans[i] : ''); setFen(null); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return <Shell {...p}><p className="p-8 text-center text-mute">Este questionário ainda não tem perguntas.</p></Shell>;
  const opts = q.kind === 'truefalse' ? ['Verdadeiro', 'Falso'] : (q.options ?? []);
  const has = ans[i] !== undefined;
  const auto = q.kind !== 'open';
  const set = (v: any, right?: boolean) => {
    const a = { ...ans, [i]: v };
    const o = right === undefined ? ok : { ...ok, [i]: right };
    setAns(a);
    setOk(o);
    if (right !== undefined) (right ? sounds.playCheck() : sounds.playError());
    run.save({ answers: a, detail: { ok: o }, progress: { i } });
  };
  const next = () => {
    let a = ans;
    if (q.kind === 'open' && !done) { a = { ...ans, [i]: txt.trim() }; setAns(a); run.save({ answers: a, progress: { i: Math.min(i + 1, qs.length - 1) } }); }
    if (i + 1 < qs.length) return setI(i + 1);
    if (done) return p.onExit();
    const marks = Object.values(ok);
    run.finish({ score: marks.length ? (marks.filter(Boolean).length / marks.length) * 100 : 100, firstTry: marks.every(Boolean), attempts: 1, sub: { answers: a, detail: { ok }, needsReview: qs.some((x) => x.kind === 'open') } });
  };
  const turn = (q.fen ?? STARTS).split(' ')[1] as Side;
  const fb = p.assignment?.sub.feedback;
  return (
    <Shell {...p} step={[i + (has ? 1 : 0), qs.length]}>
      {fb && <div className="mb-4"><Feedback fb={fb} /></div>}
      <div className={q.fen ? 'play' : 'mx-auto max-w-2xl'}>
        {q.fen && <div className="boardbox"><Board fen={fen ?? q.fen} orientation={turn} arrows={fen ? undefined : q.arrows} circles={fen ? undefined : q.circles} movable={q.kind === 'move' && !has ? turn : null}
          onMove={(m) => { setFen(m.fen); const good = (q.moves ?? []).some((s) => tryMove(mk(q.fen), s)?.san === m.san); set(m.san, good); }} /></div>}
        <div className="flex flex-col gap-4">
          <p className="text-xl font-semibold leading-snug">{q.text}</p>
          {(q.kind === 'choice' || q.kind === 'truefalse') && <div className="grid gap-2.5">{opts.map((o, k) => (
            <button key={k} disabled={has} onClick={() => set(k, k === q.answer)} className={cx('flex min-h-[52px] items-center justify-between gap-3 rounded-xl border-2 bg-white px-4 py-2.5 text-left font-medium', has && k === q.answer ? 'border-ok bg-okbg' : has && k === ans[i] ? 'border-bad bg-badbg' : 'border-line hover:border-court')}>
              {o}{has && k === q.answer && <Check className="size-5 shrink-0 text-ok" />}{has && k === ans[i] && k !== q.answer && <X className="size-5 shrink-0 text-bad" />}</button>))}</div>}
          {q.kind === 'open' && (done ? <p className="whitespace-pre-line rounded-xl bg-wash px-4 py-3">{ans[i] || 'Sem resposta'}</p> : <textarea className="field !text-base" rows={5} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Escreva a sua resposta" aria-label="Sua resposta" />)}
          {q.kind === 'move' && !has && <p className="text-mute">Responda movendo a peça no tabuleiro.</p>}
          {q.kind === 'move' && has && <p className={cx('rounded-xl px-4 py-3 font-medium', ok[i] ? 'bg-okbg' : 'bg-badbg')}>{ok[i] ? <>Certo: <San san={ans[i]} />.</> : <>Você jogou <San san={ans[i]} />. A resposta é <San san={(q.moves ?? [])[0] ?? ''} />.</>}</p>}
          {has && auto && q.explain && <p className="rounded-xl bg-wash px-4 py-3 text-ink2">{q.explain}</p>}
          {fb?.byId?.[i] && <p className="rounded-xl bg-okbg px-4 py-3 text-sm"><b>Professor:</b> {fb.byId[i]}</p>}
          <div className="flex gap-2">
            {i > 0 && <button className="btn btn-line" onClick={() => setI(i - 1)}><ArrowLeft className="size-4" />Anterior</button>}
            <button className="btn btn-main min-h-12 flex-1 text-base" disabled={!done && (auto ? !has : txt.trim().length < 2)} onClick={next}>{i + 1 < qs.length ? <>Próxima<ArrowRight className="size-5" /></> : done ? 'Fechar' : <><Send className="size-4" />Enviar respostas</>}</button>
          </div>
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Lição                                                                */
/* ------------------------------------------------------------------ */
const ytId = (u: string) => u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1];
export function lessonSections(d: any): LessonSection[] {
  return (d?.sections ?? []).map((s: any) => ({ ...s, circles: s.circles ?? (s.highlightSquares ?? []).map((x: string) => [x, 'y']), arrows: s.arrows ?? [] }));
}
export function LessonPlayer(p: PlayProps) {
  const ss = useMemo(() => lessonSections(p.content.data), [p.content]);
  const run = useRun(p.assignment);
  const [i, setI] = useState<number>(p.assignment?.status === 'completed' ? 0 : Math.min(p.assignment?.sub.progress?.i ?? 0, Math.max(0, ss.length - 1)));
  const [ok, setOk] = useState(false);
  const [miss, setMiss] = useState(0);
  const total = useRef(0);
  const s = ss[i];
  const [fen, setFen] = useState<string | null>(null);
  useEffect(() => { setOk(false); setMiss(0); setFen(null); }, [i]);
  if (!s) return <Shell {...p}><p className="p-8 text-center text-mute">Esta lição ainda não tem telas.</p></Shell>;
  const need = !!s.tryMoves?.length && !!s.fen;
  const turn = (s.fen ?? STARTS).split(' ')[1] as Side;
  const next = () => {
    if (i + 1 < ss.length) { setI(i + 1); run.save({ progress: { i: i + 1 } }); return; }
    if (p.assignment?.status === 'completed') return p.onExit();
    run.finish({ score: Math.max(60, 100 - total.current * 10), firstTry: !total.current, attempts: 1 });
  };
  const id = s.video ? ytId(s.video) : undefined;
  return (
    <Shell {...p} step={[i, ss.length]}>
      <div className={s.fen || id ? 'play' : 'mx-auto max-w-2xl'}>
        {(s.fen || id) && <div className="boardbox space-y-3">
          {id && <div className="overflow-hidden rounded-xl bg-ink" style={{ aspectRatio: '16/9' }}>{import.meta.env.VITE_DEMO === '1' ? <a className="grid size-full place-items-center text-sm font-semibold text-white underline" href={s.video} target="_blank" rel="noreferrer">Abrir o vídeo</a> : <iframe className="size-full" src={`https://www.youtube-nocookie.com/embed/${id}`} title={s.title} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen />}</div>}
          {s.fen && <Board fen={fen ?? s.fen} orientation={s.flip ? 'b' : need ? turn : 'w'} arrows={fen ? undefined : s.arrows} circles={fen ? undefined : s.circles} movable={need && !ok ? turn : null}
            onMove={(m) => {
              const good = (s.tryMoves ?? []).some((x) => tryMove(mk(s.fen), x)?.san === m.san);
              setFen(m.fen);
              if (good) { setOk(true); sounds.playSuccess(); } else { total.current++; setMiss(miss + 1); sounds.playError(); setTimeout(() => setFen(null), 650); }
            }} />}
        </div>}
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold leading-tight">{s.title}</h2>
          <p className="whitespace-pre-line text-[17px] leading-relaxed text-ink2">{s.text}</p>
          {s.video && !id && <a href={s.video} target="_blank" rel="noreferrer" className="btn btn-soft self-start"><ExternalLink className="size-4" />Abrir material</a>}
          {need && <p className={cx('rounded-xl px-4 py-3 font-medium', ok ? 'bg-okbg' : miss ? 'bg-badbg' : 'bg-[#e7edfd]')} aria-live="polite">{ok ? 'Isso mesmo!' : miss ? (miss > 2 ? <>Dica: procure <San san={s.tryMoves![0]} />.</> : 'Ainda não. Tente outro lance.') : 'Sua vez: faça o lance no tabuleiro.'}</p>}
          <div className="flex gap-2">
            {i > 0 && <button className="btn btn-line" onClick={() => setI(i - 1)}><ArrowLeft className="size-4" />Voltar</button>}
            <button className="btn btn-main min-h-12 flex-1 text-base" disabled={need && !ok} onClick={next}>{i + 1 < ss.length ? <>Continuar<ArrowRight className="size-5" /></> : 'Concluir lição'}</button>
          </div>
        </div>
      </div>
    </Shell>
  );
}
