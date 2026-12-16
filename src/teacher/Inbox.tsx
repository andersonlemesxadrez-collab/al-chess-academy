import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ClipboardCheck, Copy } from 'lucide-react';
import { useApp } from '../lib/app';
import type { Assignment, GameDoc, PlyNote, QuizQuestion } from '../types';
import { Face } from '../avatar/Figure';
import { Board } from '../board/Board';
import { MoveList, NAG_COLOR, NavBar, San } from '../board/Study';
import { buildTree, normalizeDoc, toPgn } from '../lib/pgn';
import { typeMeta } from '../activities/registry';
import { GameReview } from '../activities/Review';
import { Empty, Field, StarPick, copyText, cx, fmtDate, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import { GameRows } from './Students';
import type { Nav } from './TeacherApp';

const QUICK = ['Muito bom!', 'Ótima observação.', 'Pense também na resposta do adversário.', 'Calcule mais um lance.', 'Qual era o plano aqui?'];

export function Inbox({ open }: { open?: string }) {
  const { assignments, contents, students } = useApp();
  const [cur, setCur] = useState<string | undefined>(open);
  useEffect(() => setCur(open), [open]);
  const ok = (a: Assignment) => contents.some((c) => c.id === a.contentId) && students.some((s) => s.id === a.studentId);
  const todo = assignments.filter((a) => a.status === 'completed' && a.sub.needsReview && !a.sub.feedback && ok(a)).sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''));
  const past = assignments.filter((a) => a.sub.feedback && ok(a)).sort((a, b) => b.sub.feedback!.at.localeCompare(a.sub.feedback!.at)).slice(0, 30);
  const a = assignments.find((x) => x.id === cur && ok(x));
  const item = (x: Assignment, dim = false) => { const c = contents.find((y) => y.id === x.contentId)!; const s = students.find((y) => y.id === x.studentId)!; return <li key={x.id}><button onClick={() => setCur(x.id)} aria-current={cur === x.id ? 'true' : undefined} className={cx('flex w-full items-center gap-3 rounded-xl p-2.5 text-left', cur === x.id ? 'bg-[#e7edfd]' : 'hover:bg-wash')}><Face student={s} size={40} /><span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{s.name}</b><span className="block truncate text-[13px] text-mute">{c.title}</span></span>{dim ? <Check className="size-4 text-ok" /> : <span className="text-[13px] text-mute">{fmtDate(x.completedAt)}</span>}</button></li>; };
  return (
    <div className="mx-auto max-w-[1320px]">
      <h1 className={cx('mb-4 text-2xl font-semibold', a && 'hidden lg:block')}>Correções <span className="font-normal text-mute">{todo.length}</span></h1>
      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className={cx(a && 'hidden lg:block')}>{todo.length ? <ul>{todo.map((x) => item(x))}</ul> : <p className="rounded-xl bg-okbg p-4 text-sm font-medium">Tudo corrigido.</p>}{past.length > 0 && <><p className="mb-1 mt-6 text-[13px] font-semibold text-mute">Já corrigidas</p><ul>{past.map((x) => item(x, true))}</ul></>}</aside>
        <div className="min-w-0">{a ? <Correct key={a.id} a={a} onBack={() => setCur(undefined)} onNext={() => { const n = todo.find((x) => x.id !== a.id); setCur(n?.id); }} /> : <div className="hidden lg:block"><Empty icon={<ClipboardCheck className="size-6" />} title={todo.length ? 'Escolha uma entrega ao lado' : 'Nada esperando por você'} text="Partidas comentadas, partidas enviadas e respostas escritas chegam aqui." /></div>}</div>
      </div>
    </div>
  );
}

function Correct({ a, onBack, onNext }: { a: Assignment; onBack: () => void; onNext: () => void }) {
  const { contents, students, patchSub, reopen } = useApp();
  const c = contents.find((x) => x.id === a.contentId)!;
  const s = students.find((x) => x.id === a.studentId)!;
  const [text, setText] = useState(a.sub.feedback?.text ?? '');
  const [stars, setStars] = useState(a.sub.feedback?.stars ?? 0);
  const [by, setBy] = useState<Record<string, string>>(a.sub.feedback?.byId ?? {});
  const m = typeMeta(c.type);
  const isGame = c.type === 'analysis' || c.type === 'send_game' || c.type === 'game';
  const send = () => { patchSub(a.id, { feedback: { text: text.trim() || undefined, stars: stars || undefined, byId: Object.fromEntries(Object.entries(by).filter(([, v]) => v.trim())), at: new Date().toISOString() }, feedbackSeen: false, needsReview: false }); toast(`Correção enviada para ${s.name.split(' ')[0]}`); onNext(); };
  return (
    <div>
      <div className="mb-4 flex items-center gap-3"><button className="btn btn-ghost btn-icon lg:hidden" onClick={onBack} aria-label="Voltar"><ArrowLeft className="size-5" /></button><Face student={s} size={48} /><div className="min-w-0 flex-1"><h2 className="truncate text-lg font-semibold">{c.title}</h2><p className="truncate text-sm text-mute">{s.name}, {m.name.toLowerCase()}, {fmtDate(a.completedAt)}</p></div></div>
      {isGame && <GameCorrect a={a} doc={c.type === 'send_game' ? (a.sub.game ?? { moves: [] }) : normalizeDoc(c.data)} by={by} setBy={setBy} />}
      {c.type === 'quiz' && <ol className="space-y-5">{((c.data?.questions ?? []) as QuizQuestion[]).map((q, i) => { const v = a.sub.answers?.[i]; const good = a.sub.detail?.ok?.[i]; const opts = q.kind === 'truefalse' ? ['Verdadeiro', 'Falso'] : (q.options ?? []); return <li key={i} className="rounded-2xl border border-line p-4"><p className="font-semibold">{i + 1}. {q.text}</p>{q.fen && q.kind === 'open' && <div className="my-3 max-w-[240px]"><Board fen={q.fen} arrows={q.arrows} circles={q.circles} /></div>}<p className={cx('mt-2 whitespace-pre-line rounded-xl px-4 py-2.5', good === undefined ? 'bg-wash' : good ? 'bg-okbg' : 'bg-badbg')}>{q.kind === 'open' ? v || 'Sem resposta' : q.kind === 'move' ? <San san={String(v ?? '–')} /> : (opts[v] ?? 'Sem resposta')}</p>{q.kind === 'open' && <input className="field mt-2" value={by[i] ?? ''} onChange={(e) => setBy({ ...by, [i]: e.target.value })} placeholder="Responder a esta pergunta" aria-label={`Resposta à pergunta ${i + 1}`} />}</li>; })}</ol>}
      <div className="mt-6 rounded-2xl bg-wash p-5"><div className="flex flex-wrap items-center justify-between gap-2"><b className="font-semibold">Resposta geral</b><StarPick value={stars} onChange={setStars} /></div><textarea className="field mt-2" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="O que ficou bom e o que melhorar" aria-label="Resposta geral" />
        <div className="mt-2 flex flex-wrap gap-1.5">{QUICK.map((q) => <button key={q} className="chip border border-[#c9d0e2] bg-white py-1 hover:border-court" onClick={() => setText(text ? `${text} ${q}` : q)}>{q}</button>)}</div>
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-main min-h-12" onClick={send} disabled={!text.trim() && !stars && !Object.values(by).some((x) => x.trim())}><Check className="size-5" />{a.sub.feedback ? 'Atualizar correção' : 'Enviar correção'}</button><button className="btn btn-ghost" onClick={() => { reopen(a.id); toast('Pedido enviado: a atividade voltou para o aluno'); onNext(); }}>Pedir para refazer</button></div></div>
    </div>
  );
}
function GameCorrect({ a, doc, by, setBy }: { a: Assignment; doc: GameDoc; by: Record<string, string>; setBy: (b: Record<string, string>) => void }) {
  const tree = useMemo(() => buildTree(doc), [doc]);
  const notes: Record<string, PlyNote> = useMemo(() => { const n = { ...(a.sub.comments ?? {}) }; Object.entries(a.sub.answers ?? {}).forEach(([k, v]) => { if (typeof v === 'string') n[k] = { ...n[k], text: v }; }); return n; }, [a]);
  const ids = Object.keys(notes).filter((i) => tree.nodes[i]).sort((x, y) => tree.nodes[x].ply - tree.nodes[y].ply);
  const [cur, setCur] = useState(ids[0] ?? '');
  const n = tree.nodes[cur];
  const note = notes[cur];
  return (
    <div className="play">
      <div className="boardbox"><Board fen={n?.fen ?? tree.startFen} lastMove={n ? { from: n.from, to: n.to } : null} arrows={note?.arrows} circles={note?.circles} badge={note?.nag && n ? { sq: n.to, text: note.nag, color: NAG_COLOR[note.nag] } : null} /><NavBar tree={tree} cur={cur} onGo={setCur} />
        <button className="btn btn-ghost btn-sm mt-2" onClick={async () => toast((await copyText(toPgn(doc))) ? 'PGN copiado' : 'Não foi possível copiar')}><Copy className="size-4" />Copiar PGN</button></div>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-mute">{[doc.white, doc.black].filter(Boolean).join(' x ')}{ids.length ? ` ${plural(ids.length, 'lance comentado', 'lances comentados')}` : ' Sem comentários'}</p>
        <ul className="slim max-h-[46vh] space-y-2 overflow-y-auto">{ids.map((i) => <li key={i}><button className={cx('w-full rounded-xl border-2 p-3 text-left', cur === i ? 'border-court' : 'border-line')} onClick={() => setCur(i)}><b className="text-sm font-semibold">{tree.nodes[i].num}{tree.nodes[i].color === 'w' ? '.' : '…'} <San san={tree.nodes[i].san} /> {notes[i].nag && <span style={{ color: NAG_COLOR[notes[i].nag!] }}>{notes[i].nag}</span>}</b>{tree.nodes[i].item.question?.kind === 'text' && <span className="block text-[13px] text-court2">{tree.nodes[i].item.question!.text}</span>}<span className="block whitespace-pre-line text-sm">{notes[i].text || (notes[i].arrows?.length ? 'Desenhou no tabuleiro.' : '')}</span></button></li>)}</ul>
        {n && <Field label={<>Comentar o lance {n.num}</> as unknown as string}><textarea className="field" rows={2} value={by[cur] ?? ''} onChange={(e) => setBy({ ...by, [cur]: e.target.value })} placeholder="Sua resposta para este lance" /></Field>}
        <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} notes={notes} className="panel max-h-40 p-2" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function GamesPage({ open, nav }: { open?: string; nav: Nav }) {
  const { games, students, fetchPgn, updateGame } = useApp();
  const [f, setF] = useState('');
  const [r, setR] = useState('');
  const g = games.find((x) => x.id === open);
  const name = (id: string) => students.find((s) => s.id === id)?.name ?? 'Aluno';
  if (g) {
    const bot = g.level?.replace(/ \(.*/, '') || 'Robô';
    return <div className="mx-auto max-w-[1160px]"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><button className="btn btn-ghost -ml-3" onClick={() => nav.go('games')}><ArrowLeft className="size-4" />Partidas</button><button className="btn btn-line btn-sm" onClick={async () => { const p = await fetchPgn(g.id); toast(p && (await copyText(p)) ? 'PGN copiado' : 'Não foi possível copiar o PGN', p ? 'ok' : 'error'); }}><Copy className="size-4" />PGN original</button></div><h1 className="mb-4 text-2xl font-semibold">{name(g.studentId)} x {g.level || 'Robô'}</h1><GameReview key={g.id} moves={g.moves} startFen={g.startFen} side={g.playerColor} report={g.diagnostics} onReport={(d) => updateGame(g.id, { diagnostics: d })} canRetry={false} start="start" names={{ w: g.playerColor === 'w' ? name(g.studentId) : bot, b: g.playerColor === 'w' ? bot : name(g.studentId) }} /></div>;
  }
  const l = games.filter((x) => (!f || x.studentId === f) && (!r || x.result === r) && students.some((s) => s.id === x.studentId));
  return <div className="mx-auto max-w-[900px]"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Partidas <span className="font-normal text-mute">{l.length}</span></h1><div className="flex flex-wrap gap-2"><select className="field !w-auto" value={f} onChange={(e) => setF(e.target.value)} aria-label="Aluno"><option value="">Todos os alunos</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><select className="field !w-auto" value={r} onChange={(e) => setR(e.target.value)} aria-label="Resultado"><option value="">Todos os resultados</option><option value="win">Vitórias</option><option value="draw">Empates</option><option value="loss">Derrotas</option></select></div></div><GameRows games={l} names={name} onOpen={(x) => nav.go('games', x.id)} /></div>;
}
