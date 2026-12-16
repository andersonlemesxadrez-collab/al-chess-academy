import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, FileDown, Loader2, Plus, Sparkles, Trash2, Undo2, Upload, Wand2 } from 'lucide-react';
import type { BotConfig, DrawColor, GameDoc, LessonSection, MoveQuestion, PuzzleItem, QuizQuestion, Side } from '../types';
import { Board, MiniBoard } from '../board/Board';
import type { BoardMove } from '../board/Board';
import { MoveList, NAGS, NAG_COLOR, NavBar, San } from '../board/Study';
import { PositionEditor } from '../board/PositionEditor';
import { PenBar } from '../activities/GameStudy';
import { puzzleItems } from '../activities/Puzzle';
import { lessonSections } from '../activities/Learn';
import { BotFace } from '../avatar/Figure';
import { GOALS, PERSONAS, STYLES, botConfig, persona } from '../lib/bot';
import { START_FEN, addMove, buildTree, cutFrom, editItem, fenError, mk, normalizeDoc, parsePgn, playableError, tryMove } from '../lib/pgn';
import { OPENINGS, OPENING_GROUPS } from '../lib/openings';
import { autoSolve, detect, linesOfDoc, readMoves } from '../lib/import';
import { VISION, sqIndex, visionAnswer } from '../lib/vision';
import type { VisionMode } from '../lib/vision';
import { Field, Modal, Seg, Switch, cx, plural } from '../ui/kit';
import { toast } from '../ui/toast';

export interface EdProps { data: any; set: (d: any) => void }
const EMPTY = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';
const H = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 mt-6 text-base font-semibold first:mt-0">{children}</h3>;
export const readFile = (f: File) => new Promise<string>((r) => { const x = new FileReader(); x.onload = () => { const b = x.result as ArrayBuffer; let t = new TextDecoder('utf-8').decode(b); if (t.includes('�')) t = new TextDecoder('windows-1252').decode(b); r(t); }; x.readAsArrayBuffer(f); });

/** Grava lances no tabuleiro. */
export function Recorder({ fen, moves, onChange, flip }: { fen: string; moves: string[]; onChange: (m: string[]) => void; flip?: Side }) {
  const st = useMemo(() => { const g = mk(fen); let last = null as { from: string; to: string } | null; const ok: string[] = []; for (const s of moves) { const m = tryMove(g, s); if (!m) break; ok.push(m.san); last = { from: m.from, to: m.to }; } return { fen: g.fen(), last, ok }; }, [fen, moves]);
  const blackFirst = fen.split(' ')[1] === 'b';
  return (
    <div>
      <div className="mx-auto max-w-[440px]"><Board fen={st.fen} movable="both" orientation={flip ?? (fen.split(' ')[1] as Side)} lastMove={st.last} onMove={(m) => onChange([...st.ok, m.san])} /></div>
      <div className="mx-auto mt-2 flex max-w-[440px] items-start gap-2"><p className="min-h-11 flex-1 rounded-lg bg-wash px-3 py-2 text-sm">{st.ok.length ? st.ok.map((s, i) => { const w = (i + (blackFirst ? 1 : 0)) % 2 === 0; return <span key={i} className="mr-1.5 inline-block">{(w || i === 0) && <span className="text-mute">{Math.floor((i + (blackFirst ? 1 : 0)) / 2) + 1}{w ? '.' : '…'} </span>}<San san={s} /></span>; }) : <span className="text-mute">Jogue os lances no tabuleiro, dos dois lados.</span>}</p>
        <button type="button" className="btn btn-line btn-icon" aria-label="Desfazer último lance" disabled={!st.ok.length} onClick={() => onChange(st.ok.slice(0, -1))}><Undo2 className="size-4" /></button></div>
    </div>
  );
}
/** Fita de itens (posições, telas, perguntas) com adicionar, mover, duplicar e apagar. */
function Strip<T>({ list, at, go, onList, make, label, thumb, dup = true }: { list: T[]; at: number; go: (i: number) => void; onList: (l: T[]) => void; make: () => T; label: string; thumb: (x: T, i: number) => React.ReactNode; dup?: boolean }) {
  const mv = (d: number) => { const l = [...list]; [l[at], l[at + d]] = [l[at + d], l[at]]; onList(l); go(at + d); };
  return (
    <div className="mb-4 flex items-stretch gap-2 border-b border-line pb-4">
      <div className="noscroll flex flex-1 gap-2 overflow-x-auto p-0.5">
        {list.map((x, i) => <button key={i} type="button" aria-pressed={i === at} onClick={() => go(i)} className={cx('relative w-[70px] shrink-0 overflow-hidden rounded-lg border-[3px]', i === at ? 'border-court' : 'border-transparent')}>{thumb(x, i)}<span className="absolute left-0 top-0 rounded-br-md bg-ink px-1.5 text-[11px] font-semibold text-white">{i + 1}</span></button>)}
        <button type="button" className="grid w-[70px] shrink-0 place-items-center rounded-lg border-2 border-dashed border-[#b7c1dd] text-court hover:bg-wash" style={{ minHeight: 70 }} aria-label={`Adicionar ${label}`} onClick={() => { onList([...list, make()]); go(list.length); }}><Plus className="size-6" /></button>
      </div>
      <div className="grid grid-cols-2 gap-1">
        <button type="button" className="btn btn-ghost btn-sm !px-2" aria-label="Mover para trás" disabled={at === 0} onClick={() => mv(-1)}><ArrowUp className="size-4 -rotate-90" /></button>
        <button type="button" className="btn btn-ghost btn-sm !px-2" aria-label="Mover para frente" disabled={at >= list.length - 1} onClick={() => mv(1)}><ArrowDown className="size-4 -rotate-90" /></button>
        {dup && <button type="button" className="btn btn-ghost btn-sm !px-2" aria-label="Duplicar" onClick={() => { onList([...list.slice(0, at + 1), structuredClone(list[at]), ...list.slice(at + 1)]); go(at + 1); }}><Copy className="size-4" /></button>}
        <button type="button" className="btn btn-ghost btn-sm !px-2 text-bad" aria-label="Apagar" disabled={list.length < 2} onClick={() => { onList(list.filter((_, i) => i !== at)); go(Math.max(0, at - 1)); }}><Trash2 className="size-4" /></button>
      </div>
    </div>
  );
}

/* ---------------- Exercícios ---------------- */
export function PuzzleEditor({ data, set }: EdProps) {
  const items = puzzleItems(data).length ? puzzleItems(data) : [{ fen: EMPTY, solutionMoves: [] } as PuzzleItem];
  const [at, setAt] = useState(0);
  const i = Math.min(at, items.length - 1);
  const it = items[i];
  const [tab, setTab] = useState<'pos' | 'sol'>(it.fen === EMPTY ? 'pos' : 'sol');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const put = (l: PuzzleItem[]) => set({ items: l });
  const upd = (p: Partial<PuzzleItem>) => put(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
  useEffect(() => setNote(''), [i]);
  const solve = async () => {
    setBusy(true);
    try { const r = await autoSolve(it.fen); upd({ solutionMoves: r.moves }); setNote(r.unique ? 'O Stockfish confirma: só existe um bom primeiro lance.' : 'Atenção: há outro primeiro lance quase tão bom. Confira, ou aceite mais de uma resposta.'); } catch { toast('O Stockfish não respondeu.', 'error'); }
    setBusy(false);
  };
  const solveAll = async () => {
    setBusy(true);
    const l = [...items];
    for (let k = 0; k < l.length; k++) if (!l[k].solutionMoves.length && !playableError(l[k].fen)) { setNote(`Resolvendo ${k + 1} de ${l.length}…`); try { l[k] = { ...l[k], solutionMoves: (await autoSolve(l[k].fen)).moves }; put([...l]); } catch { break; } }
    setNote('Soluções preenchidas. Vale conferir uma a uma.');
    setBusy(false);
  };
  const err = playableError(it.fen);
  const empty = items.filter((x) => !x.solutionMoves.length).length;
  return (
    <>
      <Strip list={items} at={i} go={setAt} onList={put} make={() => { setTab('pos'); return { fen: EMPTY, solutionMoves: [] }; }} label="posição" thumb={(x) => <span className="relative block"><MiniBoard fen={x.fen} className="!rounded-none" />{!x.solutionMoves.length && <span className="absolute inset-x-0 bottom-0 bg-gold py-px text-center text-[10px] font-semibold">sem solução</span>}</span>} />
      <div className="mb-4 flex flex-wrap items-center gap-2"><Seg label="Etapa" value={tab} onChange={setTab} options={[{ id: 'pos', label: 'Posição' }, { id: 'sol', label: <>Solução{it.solutionMoves.length > 0 && <Check className="ml-1 inline size-4 text-ok" />}</> }]} />{empty > 1 && <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={solveAll}><Wand2 className="size-4" />Resolver as {empty} sem solução</button>}</div>
      {tab === 'pos' ? <PositionEditor fen={it.fen} onChange={(fen) => upd({ fen, solutionMoves: fen.split(' ').slice(0, 2).join() === it.fen.split(' ').slice(0, 2).join() ? it.solutionMoves : [] })}><button type="button" className="btn btn-main w-full" disabled={!!err} onClick={() => setTab('sol')}>Gravar a solução</button></PositionEditor> : err ? <p className="rounded-xl bg-warnbg p-4">{err} <button type="button" className="font-semibold underline" onClick={() => setTab('pos')}>Corrigir posição</button></p> : (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(230px,300px)]">
          <Recorder fen={it.fen} moves={it.solutionMoves} onChange={(solutionMoves) => { setNote(''); upd({ solutionMoves }); }} />
          <div className="space-y-4">
            <button type="button" className="btn btn-soft w-full" disabled={busy} onClick={solve}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}Stockfish, resolva</button>
            {note && <p className="rounded-xl bg-wash px-3 py-2 text-sm" aria-live="polite">{note}</p>}
            <Field label="Também aceitar como primeiro lance" hint="Separe por espaço. Ex.: Dxf7 Cg5"><input className="field" defaultValue={(it.alt ?? []).join(' ')} key={`${i}a`} onBlur={(e) => { const alt = e.target.value.split(/\s+/).map((s) => tryMove(mk(it.fen), s)?.san).filter((x): x is string => !!x); upd({ alt: alt.length ? alt : undefined }); }} /></Field>
            <Field label="Dica"><input className="field" value={it.hint ?? ''} onChange={(e) => upd({ hint: e.target.value })} placeholder="Ex.: a última fileira está sem defesa" /></Field>
            <Field label="Explicação depois de acertar"><textarea className="field" rows={3} value={it.explanation ?? ''} onChange={(e) => upd({ explanation: e.target.value })} /></Field>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- Partida comentada / para comentar / adivinhe ---------------- */
export function GameEditor({ data, set, mode }: EdProps & { mode: 'game' | 'analysis' | 'guess' }) {
  const doc = useMemo(() => normalizeDoc(data), [data]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const [cur, setCur] = useState('');
  const [pen, setPen] = useState<DrawColor | null>(null);
  const [imp, setImp] = useState(false);
  const [setup, setSetup] = useState<string | null>(null);
  const [flip, setFlip] = useState<Side>(data?.side === 'b' ? 'b' : 'w');
  const n = tree.nodes[cur];
  const put = (d: GameDoc, extra = {}) => set({ ...d, side: data?.side, minComments: data?.minComments, fromPly: data?.fromPly, ...extra });
  const upd = (p: Parameters<typeof editItem>[2]) => put(editItem(doc, cur, p));
  const q = n?.item.question;
  const setQ = (x: MoveQuestion | undefined) => upd({ question: x });
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,380px)]">
      <div className="mx-auto w-full max-w-[540px]">
        <Board fen={n?.fen ?? tree.startFen} orientation={flip} movable="both" lastMove={n ? { from: n.from, to: n.to } : null} arrows={n?.item.arrows} circles={n?.item.circles} drawMode={pen} onDraw={n ? (arrows, circles) => upd({ arrows, circles }) : undefined} badge={n?.item.nag ? { sq: n.to, text: n.item.nag, color: NAG_COLOR[n.item.nag] } : null}
          onMove={(m) => { const r = addMove(doc, cur, m.san); put(r.doc); setCur(r.id); }} />
        <NavBar tree={tree} cur={cur} onGo={setCur} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')}><button type="button" className="btn btn-line btn-icon !w-auto flex-1" aria-label="Apagar deste lance em diante" disabled={!cur} onClick={() => { const p = n.prev; put(cutFrom(doc, cur)); setCur(p); }}><Trash2 className="size-4" /></button></NavBar>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><PenBar pen={pen} setPen={setPen} /><div className="flex gap-2"><button type="button" className="btn btn-soft btn-sm" onClick={() => setImp(true)}><Upload className="size-4" />Colar PGN</button>{!tree.main.length && <button type="button" className="btn btn-line btn-sm" onClick={() => setSetup(doc.startFen ?? START_FEN)}>Outra posição</button>}</div></div>
        <p className="mt-1 text-[13px] text-mute">Jogue no tabuleiro para gravar. Um lance diferente no meio vira variante. No computador, o botão direito do mouse desenha setas.</p>
      </div>
      <div className="space-y-4">
        <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} className="panel max-h-56 min-h-20 p-2" />
        {!n ? <Field label="Introdução"><textarea className="field" rows={3} value={doc.intro ?? ''} onChange={(e) => put({ ...doc, intro: e.target.value })} placeholder={mode === 'analysis' ? 'Oriente o aluno: no que ele deve prestar atenção?' : 'Conte a história da partida.'} /></Field> : (
          <>
            {mode !== 'analysis' && <div><p className="label">Símbolo do lance <San san={n.san} /></p><div className="flex flex-wrap gap-1">{NAGS.map((x) => <button key={x.id} type="button" title={x.name} aria-label={x.name} aria-pressed={n.item.nag === x.id} onClick={() => upd({ nag: n.item.nag === x.id ? '' : x.id })} className="h-9 min-w-10 rounded-lg border px-2 font-bold" style={n.item.nag === x.id ? { background: NAG_COLOR[x.id], borderColor: NAG_COLOR[x.id], color: '#fff' } : { color: NAG_COLOR[x.id], borderColor: '#c9d0e2' }}>{x.id}</button>)}</div></div>}
            {mode !== 'analysis' && <Field label="Seu comentário"><textarea className="field" rows={4} value={n.item.comment ?? ''} onChange={(e) => upd({ comment: e.target.value })} placeholder="O que o aluno precisa entender aqui?" /></Field>}
            {mode !== 'guess' && n.depth === 0 && (q ? (
              <div className="space-y-3 rounded-xl border border-[#b9c9f5] bg-[#f2f5fe] p-3">
                <div className="flex items-center justify-between"><b className="text-sm font-semibold">Pergunta depois deste lance</b><button type="button" className="btn btn-ghost btn-sm" onClick={() => setQ(undefined)}>Tirar</button></div>
                {mode === 'game' && <Seg className="w-full" label="Tipo de pergunta" value={q.kind} onChange={(kind) => setQ({ ...q, kind, options: kind === 'choice' ? (q.options ?? ['', '']) : q.options, answer: q.answer ?? 0 })} options={[{ id: 'move', label: 'Achar o lance' }, { id: 'choice', label: 'Alternativas' }, { id: 'text', label: 'Escrever' }]} />}
                <input className="field" value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} placeholder={q.kind === 'move' ? 'Ex.: Como as brancas continuam?' : 'Ex.: Qual é o plano das pretas?'} aria-label="Pergunta" />
                {q.kind === 'move' && (n.next ? <p className="text-[13px] text-mute">Resposta: <San san={tree.nodes[n.next].san} />, o próximo lance da partida.</p> : <p className="text-[13px] text-bad">Este é o último lance; grave o próximo para servir de resposta.</p>)}
                {q.kind === 'choice' && <Options options={q.options ?? []} answer={q.answer ?? 0} onChange={(options, answer) => setQ({ ...q, options, answer })} />}
                {q.kind !== 'text' && <input className="field" value={q.explain ?? ''} onChange={(e) => setQ({ ...q, explain: e.target.value })} placeholder="Explicação depois da resposta" aria-label="Explicação" />}
              </div>
            ) : <button type="button" className="btn btn-soft btn-sm w-full" onClick={() => setQ({ kind: mode === 'game' ? 'move' : 'text', text: '' })}><Plus className="size-4" />Fazer uma pergunta aqui</button>)}
          </>
        )}
        {mode === 'analysis' && <Field label="Quantos lances o aluno deve comentar, no mínimo"><input type="number" min={1} max={40} className="field" value={data?.minComments ?? 3} onChange={(e) => put(doc, { minComments: Number(e.target.value) })} /></Field>}
        {mode === 'guess' && <div className="grid grid-cols-2 gap-3"><Field label="O aluno joga de"><select className="field" value={data?.side ?? 'w'} onChange={(e) => { put(doc, { side: e.target.value }); setFlip(e.target.value as Side); }}><option value="w">Brancas</option><option value="b">Pretas</option></select></Field><Field label="Começar no lance"><input type="number" min={1} className="field" value={Math.floor((data?.fromPly ?? 0) / 2) + 1} onChange={(e) => put(doc, { fromPly: Math.max(0, (Number(e.target.value) - 1) * 2) })} /></Field></div>}
        <details><summary className="min-h-9 text-sm font-semibold">Dados da partida</summary><div className="mt-2 grid grid-cols-2 gap-3">{([['white', 'Brancas'], ['black', 'Pretas'], ['event', 'Evento'], ['date', 'Ano ou data'], ['result', 'Resultado']] as const).map(([k, l]) => <Field key={k} label={l}><input className="field" value={doc[k] ?? ''} onChange={(e) => put({ ...doc, [k]: e.target.value })} /></Field>)}</div></details>
      </div>
      {imp && <PgnModal onClose={() => setImp(false)} onDoc={(d) => { put(d); setCur(''); setImp(false); }} />}
      {setup !== null && <Modal wide title="Posição inicial da partida" onClose={() => setSetup(null)} footer={<button className="btn btn-main" disabled={!!fenError(setup)} onClick={() => { put({ ...doc, startFen: setup === START_FEN ? undefined : setup, moves: [] }); setSetup(null); }}>Usar posição</button>}><PositionEditor fen={setup} onChange={setSetup} /></Modal>}
    </div>
  );
}
function Options({ options, answer, onChange }: { options: string[]; answer: number; onChange: (o: string[], a: number) => void }) {
  return <div className="space-y-2">{options.map((o, i) => <div key={i} className="flex items-center gap-2"><button type="button" role="radio" aria-checked={answer === i} aria-label={`Alternativa ${i + 1} é a correta`} onClick={() => onChange(options, i)} className={cx('grid size-9 shrink-0 place-items-center rounded-full border-2', answer === i ? 'border-ok bg-ok text-white' : 'border-[#c3cadd] text-transparent hover:border-ok')}><Check className="size-4" /></button><input className="field" value={o} onChange={(e) => onChange(options.map((x, k) => (k === i ? e.target.value : x)), answer)} placeholder={`Alternativa ${i + 1}`} aria-label={`Alternativa ${i + 1}`} /><button type="button" className="btn btn-ghost btn-icon" aria-label="Apagar alternativa" disabled={options.length <= 2} onClick={() => onChange(options.filter((_, k) => k !== i), answer > i ? answer - 1 : Math.min(answer, options.length - 2))}><Trash2 className="size-4" /></button></div>)}
    <div className="flex items-center justify-between">{options.length < 6 ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...options, ''], answer)}><Plus className="size-4" />Alternativa</button> : <span />}<span className="text-[13px] text-mute">Marque a correta no círculo</span></div></div>;
}
export function PgnModal({ onClose, onDoc, title = 'Colar PGN' }: { onClose: () => void; onDoc: (d: GameDoc, all: GameDoc[]) => void; title?: string }) {
  const [t, setT] = useState('');
  const games = useMemo(() => (t.trim() ? parsePgn(t).filter((g) => g.doc.moves.length || g.doc.startFen) : []), [t]);
  const [k, setK] = useState(0);
  const g = games[Math.min(k, games.length - 1)];
  return (
    <Modal wide title={title} onClose={onClose} footer={<button className="btn btn-main" disabled={!g} onClick={() => onDoc(g.doc, games.map((x) => x.doc))}>Usar{games.length > 1 ? ' a partida escolhida' : ''}</button>}>
      <textarea className="field font-mono !text-[13px]" rows={8} value={t} onChange={(e) => setT(e.target.value)} placeholder="Cole aqui o PGN. Comentários, variantes, setas e símbolos são mantidos." aria-label="PGN" />
      <label className="btn btn-line btn-sm mt-2"><FileDown className="size-4" />Abrir arquivo .pgn<input type="file" accept=".pgn,.txt" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setT(await readFile(f)); }} /></label>
      {games.length > 1 && <Field label={`Encontrei ${games.length} partidas. Qual usar?`} className="mt-3"><select className="field" value={k} onChange={(e) => setK(Number(e.target.value))}>{games.map((x, i) => <option key={i} value={i}>{x.doc.white ?? '?'} x {x.doc.black ?? '?'} {x.doc.event ? `(${x.doc.event})` : ''}</option>)}</select></Field>}
      {g && <p className="mt-3 rounded-xl bg-okbg px-4 py-2.5 text-sm">{plural(Math.ceil(g.doc.moves.length / 2), 'lance lido', 'lances lidos')}{g.error ? `. ${g.error}` : '.'}</p>}
      {t.trim() && !g && <p className="mt-3 text-sm text-bad">Ainda não encontrei uma partida nesse texto.</p>}
    </Modal>
  );
}

/* ---------------- Robô ---------------- */
export function BotEditor({ data, set }: EdProps) {
  const c = botConfig(data);
  const upd = (p: Partial<BotConfig>) => set({ bot: { ...c, ...p } });
  const [pos, setPos] = useState<string | null>(null);
  const [pgn, setPgn] = useState<GameDoc | null>(null);
  const [imp, setImp] = useState<'pos' | 'lines' | null>(null);
  const [rec, setRec] = useState<string[] | null>(null);
  const start = c.startFen ?? START_FEN;
  const standard = start === START_FEN;
  const err = pos ? playableError(pos) : null;
  const mySide = c.playerColor === 'random' ? null : c.playerColor === 'w' ? 'b' : 'w';
  const num = (v: string) => Math.max(1, Math.min(200, Number(v) || 1));
  return (
    <div>
      <H>Quem é o adversário</H>
      <div className="noscroll -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">{PERSONAS.map((p) => <button key={p.id} type="button" aria-pressed={c.persona === p.id} onClick={() => upd({ persona: p.id, elo: p.elo, style: p.style })} className={cx('flex w-[88px] shrink-0 flex-col items-center rounded-xl border-2 p-1.5 text-center', c.persona === p.id ? 'border-court bg-[#f2f5fe]' : 'border-transparent hover:bg-wash')}><BotFace persona={p} size={60} /><b className="mt-1 text-[13px] font-semibold leading-tight">{p.name}</b><span className="text-[12px] text-mute">{p.elo}</span></button>)}</div>
      <Field label="Nome que o aluno vê" className="mt-3 max-w-xs"><input className="field" value={c.name ?? ''} onChange={(e) => upd({ name: e.target.value })} placeholder={persona(c.persona).name} /></Field>

      <H>De onde a partida começa</H>
      <div className="flex flex-wrap items-start gap-4">
        <div className="w-40"><MiniBoard fen={start} flip={c.playerColor === 'b'} className="!rounded-lg" /></div>
        <div className="flex flex-col items-start gap-2">
          <button type="button" className="btn btn-main btn-sm" onClick={() => setPos(start)}>Montar a posição</button>
          <button type="button" className="btn btn-line btn-sm" onClick={() => setImp('pos')}><Upload className="size-4" />De um lance de uma partida</button>
          {!standard && <button type="button" className="btn btn-ghost btn-sm" onClick={() => upd({ startFen: undefined })}>Voltar à posição inicial</button>}
          <p className="text-sm text-mute">{standard ? 'Posição inicial do xadrez.' : `Posição sua. ${start.split(' ')[1] === 'w' ? 'Brancas' : 'Pretas'} começam.`}</p>
        </div>
      </div>
      <div className="mt-4 max-w-sm"><p className="label">O aluno joga de</p><Seg className="w-full" label="Cor do aluno" value={c.playerColor} onChange={(playerColor) => upd({ playerColor })} options={[{ id: 'w', label: 'Brancas' }, { id: 'b', label: 'Pretas' }, { id: 'random', label: 'Sorteio' }]} /></div>

      <H>O que o robô joga</H>
      <p className="mb-3 text-sm text-mute">Escolha aberturas prontas, grave as suas linhas, ou os dois. Enquanto a posição estiver nas linhas, o robô segue exatamente o que você definiu. Depois ele continua por conta própria.</p>
      {standard ? <div className="space-y-3">{OPENING_GROUPS.map((g) => {
        const l = OPENINGS.filter((o) => o.group === g.id && (!mySide || o.side === mySide));
        return l.length ? <div key={g.id}><p className="mb-1.5 text-[13px] font-semibold text-mute">{g.label}</p><div className="flex flex-wrap gap-1.5">{l.map((o) => { const on = c.openings.includes(o.id); return <button key={o.id} type="button" title={o.about} aria-pressed={on} onClick={() => upd({ openings: on ? c.openings.filter((x) => x !== o.id) : [...c.openings, o.id] })} className={cx('min-h-9 rounded-lg border px-3 text-[13px] font-medium', on ? 'border-court bg-court text-white' : 'border-[#c9d0e2] hover:border-court')}>{o.name}</button>; })}</div></div> : null;
      })}{mySide && <p className="text-[13px] text-mute">Mostrando só o que serve para o robô de {mySide === 'w' ? 'brancas' : 'pretas'}. Para ver tudo, use “Sorteio” na cor.</p>}</div> : <p className="text-sm text-mute">Aberturas prontas valem só para a posição inicial. Nesta posição, grave as suas linhas abaixo.</p>}
      {c.lines.length > 0 && <ul className="mt-4 divide-y divide-line rounded-xl border border-line">{c.lines.map((l, i) => <li key={i} className="flex items-center gap-2 px-3 py-1.5"><span className="min-w-0 flex-1 truncate text-sm">{l.map((s, k) => <span key={k} className="mr-1"><San san={s} /></span>)}</span><button type="button" className="btn btn-ghost btn-icon" aria-label="Apagar linha" onClick={() => upd({ lines: c.lines.filter((_, k) => k !== i) })}><Trash2 className="size-4" /></button></li>)}</ul>}
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-soft btn-sm" onClick={() => setRec([])}><Plus className="size-4" />Gravar uma linha</button><button type="button" className="btn btn-line btn-sm" onClick={() => setImp('lines')}><Upload className="size-4" />Linhas de um PGN</button></div>
      {(c.lines.length > 0 || c.openings.length > 0) && <div className="mt-2 max-w-lg"><Switch on={c.strict} onChange={(strict) => upd({ strict })} label="Avisar se o aluno sair da linha" hint="O robô mostra o lance esperado e oferece voltar. Bom para treinar abertura." /></div>}

      <H>Força e jeito de jogar</H>
      <div className="max-w-xl space-y-4">
        <div><div className="flex items-end justify-between"><span className="label">Força</span><b className="text-2xl font-semibold tabular-nums">{c.adaptive === 'student' ? 'do aluno' : c.elo}</b></div><input type="range" min={300} max={3200} step={50} value={c.elo} disabled={c.adaptive === 'student'} onChange={(e) => upd({ elo: Number(e.target.value) })} className="w-full accent-court disabled:opacity-40" aria-label="Força do robô" /><div className="flex justify-between text-[13px] text-mute"><span>Iniciante</span><span>Clube</span><span>Mestre</span><span>Máximo</span></div></div>
        <div><p className="label">Adaptação</p><Seg className="w-full" label="Adaptação" value={c.adaptive} onChange={(adaptive) => upd({ adaptive })} options={[{ id: 'off', label: 'Força fixa' }, { id: 'game', label: 'Ajusta na partida' }, { id: 'student', label: 'Nível do aluno' }]} /><p className="mt-1.5 text-[13px] text-mute">{{ off: 'Joga sempre na força escolhida.', game: 'Alivia quando está ganhando fácil e aperta quando está perdendo.', student: 'Usa a força estimada de cada aluno, que muda conforme ele joga. Uma atividade serve para a turma toda.' }[c.adaptive]}</p></div>
        <div><p className="label">Estilo</p><div className="grid gap-1.5 sm:grid-cols-2">{STYLES.map((s) => <button key={s.id} type="button" aria-pressed={c.style === s.id} onClick={() => upd({ style: s.id })} className={cx('rounded-xl border-2 px-3 py-2 text-left', c.style === s.id ? 'border-court bg-[#f2f5fe]' : 'border-line hover:border-[#b7c1dd]')}><b className="block text-sm font-semibold">{s.name}</b><span className="block text-[13px] leading-snug text-mute">{s.about}</span></button>)}</div></div>
        {c.style !== 'neutral' && <div><span className="label">Intensidade do estilo</span><input type="range" min={10} max={100} step={10} value={c.styleForce} onChange={(e) => upd({ styleForce: Number(e.target.value) })} className="w-full accent-court" aria-label="Intensidade do estilo" /><div className="flex justify-between text-[13px] text-mute"><span>Leve</span><span>Exagerado</span></div></div>}
      </div>

      <H>Objetivo do aluno</H>
      <div className="grid max-w-xl gap-3 sm:grid-cols-2">
        <Field label="Para cumprir a atividade"><select className="field" value={c.goal} onChange={(e) => upd({ goal: e.target.value as BotConfig['goal'], attempts: e.target.value === 'play' ? 1 : 0 })}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.name}{g.n ? ' … lances' : ''}</option>)}</select></Field>
        {(c.goal === 'survive' || c.goal === 'mate_in') && <Field label="Número de lances"><input type="number" min={1} className="field" value={c.goalN} onChange={(e) => upd({ goalN: num(e.target.value) })} /></Field>}
        {c.goal !== 'play' && <Field label="Tentativas"><select className="field" value={c.attempts} onChange={(e) => upd({ attempts: Number(e.target.value) })}><option value={0}>Até conseguir</option><option value={1}>1</option><option value={3}>3</option><option value={5}>5</option></select></Field>}
        <Field label="Relógio"><select className="field" value={c.clock ? `${c.clock.min}+${c.clock.inc}` : ''} onChange={(e) => { const [m, i] = e.target.value.split('+').map(Number); upd({ clock: m ? { min: m, inc: i } : null }); }}><option value="">Sem relógio</option>{['3+2', '5+0', '5+3', '10+0', '10+5', '15+10', '30+0'].map((x) => <option key={x} value={x}>{x.replace('+', ' min + ')} s</option>)}</select></Field>
      </div>
      <H>Ajudas permitidas</H>
      <div className="grid max-w-xl gap-x-6 gap-y-3 sm:grid-cols-2">
        {([['undo', 'Voltar lances'], ['hints', 'Pedir dicas']] as const).map(([k, l]) => <Field key={k} label={l}><select className="field" value={c[k]} onChange={(e) => upd({ [k]: Number(e.target.value) })}><option value={0}>Não</option><option value={1}>1 vez</option><option value={3}>3 vezes</option><option value={5}>5 vezes</option><option value={-1}>À vontade</option></select></Field>)}
        <Switch on={c.blunderGuard} onChange={(blunderGuard) => upd({ blunderGuard })} label="Avisar antes de erro grave" hint="Pergunta “tem certeza?”" />
        <Switch on={c.evalBar} onChange={(evalBar) => upd({ evalBar })} label="Mostrar quem está melhor" hint="Barra de avaliação" />
      </div>

      {pos !== null && <Modal wide="xl" title="Posição inicial da partida" onClose={() => setPos(null)} footer={<><span className="mr-auto self-center text-sm text-bad">{err}</span><button className="btn btn-main" disabled={!!err} onClick={() => { upd({ startFen: pos === START_FEN ? undefined : pos, lines: pos.split(' ')[0] === start.split(' ')[0] ? c.lines : [], openings: pos === START_FEN ? c.openings : [] }); setPos(null); }}>Usar esta posição</button></>}><PositionEditor fen={pos} onChange={setPos} /></Modal>}
      {imp && <PgnModal title={imp === 'pos' ? 'De qual partida?' : 'Linhas que o robô deve seguir'} onClose={() => setImp(null)} onDoc={(d, all) => { if (imp === 'pos') setPgn(d); else { const l = all.filter((x) => (x.startFen ?? START_FEN).split(' ')[0] === start.split(' ')[0]).flatMap(linesOfDoc); if (l.length) { upd({ lines: [...c.lines, ...l] }); toast(`${plural(l.length, 'linha adicionada', 'linhas adicionadas')}`); } else toast('As partidas desse PGN não começam desta posição.', 'error'); } setImp(null); }} />}
      {pgn && <PickPly doc={pgn} onClose={() => setPgn(null)} onPick={(f) => { const e = playableError(f); if (e) return toast(e, 'error'); upd({ startFen: f, openings: [], lines: [] }); setPgn(null); }} />}
      {rec && <Modal wide title="Gravar linha do robô" onClose={() => setRec(null)} footer={<button className="btn btn-main" disabled={!rec.length} onClick={() => { upd({ lines: [...c.lines, rec] }); setRec(null); }}>Guardar linha</button>}><p className="mb-3 text-sm text-mute">Jogue os dois lados: o que o aluno pode jogar e o que o robô deve responder.</p><Recorder fen={start} moves={rec} onChange={setRec} flip={mySide === 'b' ? 'b' : 'w'} /></Modal>}
    </div>
  );
}
function PickPly({ doc, onClose, onPick }: { doc: GameDoc; onClose: () => void; onPick: (fen: string) => void }) {
  const tree = useMemo(() => buildTree(doc), [doc]);
  const [cur, setCur] = useState(tree.main[Math.min(19, tree.main.length - 1)] ?? '');
  const n = tree.nodes[cur];
  return <Modal wide title="A partir de qual lance?" onClose={onClose} footer={<button className="btn btn-main" onClick={() => onPick(n?.fen ?? tree.startFen)}>Começar daqui</button>}><div className="grid gap-4 sm:grid-cols-[minmax(0,360px)_1fr]"><div><Board fen={n?.fen ?? tree.startFen} lastMove={n ? { from: n.from, to: n.to } : null} /><NavBar tree={tree} cur={cur} onGo={setCur} /></div><MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} className="max-h-80" /></div></Modal>;
}

/* ---------------- Lição ---------------- */
export function LessonEditor({ data, set }: EdProps) {
  const ss = lessonSections(data).length ? lessonSections(data) : [{ title: '', text: '' } as LessonSection];
  const [at, setAt] = useState(0);
  const i = Math.min(at, ss.length - 1);
  const s = ss[i];
  const [pen, setPen] = useState<DrawColor | null>('g');
  const [pos, setPos] = useState<string | null>(null);
  const upd = (p: Partial<LessonSection>) => set({ sections: ss.map((x, k) => (k === i ? { ...x, ...p, highlightSquares: undefined } : x)) });
  return (
    <>
      <Strip<LessonSection> list={ss} at={i} go={setAt} onList={(l) => set({ sections: l })} make={() => ({ title: '', text: '' })} label="tela" thumb={(x) => (x.fen ? <MiniBoard fen={x.fen} className="!rounded-none" /> : <span className="line-clamp-3 block aspect-square bg-wash p-1.5 pt-5 text-left text-[10px] leading-tight">{x.title || 'Tela'}</span>)} />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <Field label="Título da tela"><input className="field" value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Texto"><textarea className="field" rows={7} value={s.text} onChange={(e) => upd({ text: e.target.value })} /></Field>
          <Field label="Vídeo ou link" hint="Vídeo do YouTube abre dentro da lição. Outros links viram botão."><input className="field" value={s.video ?? ''} onChange={(e) => upd({ video: e.target.value || undefined })} placeholder="https://" /></Field>
        </div>
        <div>
          {s.fen ? (
            <>
              <div className="mx-auto max-w-[420px]"><Board fen={s.fen} orientation={s.flip ? 'b' : 'w'} arrows={s.arrows} circles={s.circles} drawMode={pen} onDraw={(arrows, circles) => upd({ arrows, circles })} /></div>
              <div className="mt-2 flex flex-wrap items-center gap-2"><PenBar pen={pen} setPen={setPen} onClear={() => upd({ arrows: [], circles: [] })} /><button type="button" className="btn btn-line btn-sm" onClick={() => setPos(s.fen!)}>Mudar posição</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => upd({ fen: undefined, arrows: [], circles: [], tryMoves: undefined })}>Tirar tabuleiro</button></div>
              <Field label="Pedir que o aluno faça o lance" hint="Deixe vazio para só mostrar. Aceita vários, separados por espaço." className="mt-3"><input className="field" key={i + s.fen} defaultValue={(s.tryMoves ?? []).join(' ')} placeholder="Ex.: Cf3" onBlur={(e) => { const m = e.target.value.split(/\s+/).filter(Boolean).map((x) => tryMove(mk(s.fen), x)?.san).filter((x): x is string => !!x); if (e.target.value.trim() && !m.length) toast('Esse lance não é possível nesta posição.', 'error'); upd({ tryMoves: m.length ? m : undefined }); }} /></Field>
              <Switch on={!!s.flip} onChange={(flip) => upd({ flip })} label="Ver do lado das pretas" />
            </>
          ) : <button type="button" className="grid aspect-square w-full max-w-[420px] place-items-center rounded-2xl border-2 border-dashed border-[#b7c1dd] font-semibold text-court hover:bg-wash" onClick={() => setPos(START_FEN)}><span className="flex items-center gap-2"><Plus className="size-5" />Colocar um tabuleiro</span></button>}
        </div>
      </div>
      {pos !== null && <Modal wide="xl" title="Posição da tela" onClose={() => setPos(null)} footer={<button className="btn btn-main" onClick={() => { upd({ fen: pos }); setPos(null); }}>Usar posição</button>}><PositionEditor free fen={pos} onChange={setPos} /></Modal>}
    </>
  );
}

/* ---------------- Questionário ---------------- */
export function QuizEditor({ data, set }: EdProps) {
  const qs: QuizQuestion[] = data?.questions?.length ? data.questions : [{ kind: 'choice', text: '', options: ['', '', ''], answer: 0 }];
  const [at, setAt] = useState(0);
  const i = Math.min(at, qs.length - 1);
  const q = qs[i];
  const [pos, setPos] = useState<string | null>(null);
  const upd = (p: Partial<QuizQuestion>) => set({ questions: qs.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  return (
    <>
      <Strip<QuizQuestion> list={qs} at={i} go={setAt} onList={(l) => set({ questions: l })} make={() => ({ kind: 'choice', text: '', options: ['', '', ''], answer: 0 })} label="pergunta" thumb={(x) => (x.fen ? <MiniBoard fen={x.fen} className="!rounded-none" /> : <span className="line-clamp-4 block aspect-square bg-wash p-1.5 pt-5 text-left text-[10px] leading-tight">{x.text || 'Pergunta'}</span>)} />
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <div><p className="label">Como o aluno responde</p><Seg label="Tipo" value={q.kind} onChange={(kind) => upd({ kind, options: kind === 'choice' ? (q.options?.length ? q.options : ['', '', '']) : q.options, answer: kind === 'truefalse' ? 0 : (q.answer ?? 0), fen: kind === 'move' ? (q.fen ?? START_FEN) : q.fen })} options={[{ id: 'choice', label: 'Alternativas' }, { id: 'truefalse', label: 'Verdadeiro ou falso' }, { id: 'move', label: 'Fazer o lance' }, { id: 'open', label: 'Escrever' }]} /></div>
          <Field label="Pergunta"><textarea className="field" rows={3} value={q.text} onChange={(e) => upd({ text: e.target.value })} /></Field>
          {q.kind === 'choice' && <Options options={q.options ?? []} answer={q.answer ?? 0} onChange={(options, answer) => upd({ options, answer })} />}
          {q.kind === 'truefalse' && <Seg label="Resposta certa" value={String(q.answer ?? 0)} onChange={(a) => upd({ answer: Number(a) })} options={[{ id: '0', label: 'Verdadeiro' }, { id: '1', label: 'Falso' }]} />}
          {q.kind === 'open' ? <p className="rounded-xl bg-wash px-4 py-3 text-sm">As respostas escritas chegam para você em Correções.</p> : <Field label="Explicação depois da resposta"><textarea className="field" rows={2} value={q.explain ?? ''} onChange={(e) => upd({ explain: e.target.value })} /></Field>}
        </div>
        <div>
          {q.fen ? <><div className="mx-auto max-w-[380px]"><Board fen={q.fen} orientation={q.fen.split(' ')[1] as Side} movable={q.kind === 'move' ? (q.fen.split(' ')[1] as Side) : null} arrows={q.arrows} circles={q.circles} onDraw={(arrows, circles) => upd({ arrows, circles })} onMove={(m: BoardMove) => { upd({ moves: [...new Set([...(q.moves ?? []), m.san])] }); return false; }} /></div>
            {q.kind === 'move' && <div className="mt-2 rounded-xl bg-wash p-3 text-sm">{q.moves?.length ? <span className="flex flex-wrap items-center gap-1.5">Certo: {q.moves.map((m) => <button key={m} type="button" className="chip bg-okbg text-ok" aria-label={`Tirar ${m}`} onClick={() => upd({ moves: q.moves!.filter((x) => x !== m) })}><San san={m} /> ×</button>)}</span> : 'Faça no tabuleiro o lance certo. Pode marcar mais de um.'}</div>}
            <div className="mt-2 flex gap-2"><button type="button" className="btn btn-line btn-sm" onClick={() => setPos(q.fen!)}>Mudar posição</button>{q.kind !== 'move' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => upd({ fen: undefined })}>Tirar tabuleiro</button>}</div></>
            : <button type="button" className="btn btn-line" onClick={() => setPos(START_FEN)}><Plus className="size-4" />Colocar um tabuleiro</button>}
        </div>
      </div>
      {pos !== null && <Modal wide="xl" title="Posição da pergunta" onClose={() => setPos(null)} footer={<button className="btn btn-main" disabled={q.kind === 'move' && !!fenError(pos)} onClick={() => { upd({ fen: pos, moves: q.fen === pos ? q.moves : [] }); setPos(null); }}>Usar posição</button>}><PositionEditor free={q.kind !== 'move'} fen={pos} onChange={setPos} /></Modal>}
    </>
  );
}

/* ---------------- Visão ---------------- */
export function VisionEditor({ data, set }: EdProps) {
  const mode: VisionMode = data?.mode ?? 'checks';
  const items: { fen: string; piece?: string }[] = data?.items?.length ? data.items : [{ fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4' }];
  const [at, setAt] = useState(0);
  const i = Math.min(at, items.length - 1);
  const it = items[i];
  const ans = !fenError(it.fen) ? visionAnswer(it.fen, mode, it.piece) : [];
  const tint: Record<string, string> = {};
  ans.forEach((s) => (tint[s] = 'rgba(30,138,83,.6)'));
  if (it.piece) tint[it.piece] = 'rgba(245,184,46,.65)';
  const upd = (p: Partial<typeof it>) => set({ mode, items: items.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const [t, setT] = useState('');
  return (
    <>
      <Field label="O que treinar" className="mb-4 max-w-md"><select className="field" value={mode} onChange={(e) => set({ mode: e.target.value, items })}>{VISION.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
      <p className="mb-4 text-sm text-mute">{VISION.find((v) => v.id === mode)!.about} Em verde, o gabarito calculado pelo app.</p>
      <Strip list={items} at={i} go={setAt} onList={(l) => set({ mode, items: l })} make={() => ({ fen: START_FEN })} label="posição" thumb={(x) => <MiniBoard fen={x.fen} className="!rounded-none" />} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
        <div><Board fen={it.fen} tint={tint} orientation={it.fen.split(' ')[1] as Side} onSquare={mode === 'piece_moves' ? (s) => upd({ piece: s }) : undefined} silent /><p className="mt-2 text-sm font-medium">{mode === 'piece_moves' && !it.piece ? 'Toque na peça que o aluno vai estudar.' : ans.length ? `${plural(ans.length, 'resposta', 'respostas')}` : 'Nenhuma resposta nesta posição.'}</p>
          <details className="mt-3"><summary className="min-h-9 text-sm font-semibold">Colar várias posições</summary><textarea className="field mt-1 font-mono !text-[12px]" rows={4} value={t} onChange={(e) => setT(e.target.value)} placeholder="Um FEN por linha" aria-label="Lista de FEN" /><button type="button" className="btn btn-soft btn-sm mt-2" disabled={!t.trim()} onClick={() => { const p = detect(t).positions; if (!p.length) return toast('Não encontrei posições.', 'error'); set({ mode, items: [...items, ...p.map((x) => ({ fen: x.fen }))] }); setT(''); toast(`${plural(p.length, 'posição adicionada', 'posições adicionadas')}`); }}>Adicionar</button></details></div>
        <PositionEditor fen={it.fen} onChange={(fen) => upd({ fen })} />
      </div>
    </>
  );
}

/* ---------------- Treino de abertura ---------------- */
export function OpeningEditor({ data, set }: EdProps) {
  const side: Side = data?.side === 'b' ? 'b' : 'w';
  const lines: { name?: string; moves: string[] }[] = data?.lines ?? [];
  const put = (p: any) => set({ side, lines, learn: data?.learn ?? true, ...p });
  const [rec, setRec] = useState<{ i: number; moves: string[] } | null>(null);
  const [imp, setImp] = useState(false);
  const [pick, setPick] = useState(false);
  return (
    <>
      <div className="mb-5 grid max-w-xl gap-4 sm:grid-cols-2"><div><p className="label">O aluno joga de</p><Seg className="w-full" label="Lado do aluno" value={side} onChange={(s) => put({ side: s })} options={[{ id: 'w', label: 'Brancas' }, { id: 'b', label: 'Pretas' }]} /></div><Switch on={data?.learn ?? true} onChange={(learn) => put({ learn })} label="Mostrar a linha antes" hint="Desligue para cobrar direto de memória" /></div>
      <div className="mb-4 flex flex-wrap gap-2"><button type="button" className="btn btn-main btn-sm" onClick={() => setRec({ i: -1, moves: [] })}><Plus className="size-4" />Gravar linha</button><button type="button" className="btn btn-line btn-sm" onClick={() => setPick(true)}><Sparkles className="size-4" />Aberturas prontas</button><button type="button" className="btn btn-line btn-sm" onClick={() => setImp(true)}><Upload className="size-4" />PGN com variantes</button></div>
      {!lines.length && <p className="rounded-2xl bg-wash p-6 text-center text-mute">Nenhuma linha ainda. Grave no tabuleiro, escolha uma abertura pronta ou cole um PGN: cada variante vira uma linha.</p>}
      <ul className="space-y-2">{lines.map((l, i) => <li key={i} className="flex items-center gap-3 rounded-xl border border-line p-2.5"><div className="w-16 shrink-0"><MiniBoard flip={side === 'b'} fen={(() => { const g = mk(); l.moves.forEach((s) => tryMove(g, s)); return g.fen(); })()} /></div><div className="min-w-0 flex-1"><input className="w-full rounded border border-transparent px-1 font-semibold hover:border-line" value={l.name ?? ''} placeholder={`Linha ${i + 1}`} aria-label="Nome da linha" onChange={(e) => put({ lines: lines.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} /><p className="line-clamp-2 px-1 text-sm text-mute">{l.moves.map((s, k) => <span key={k} className="mr-1">{k % 2 === 0 && `${k / 2 + 1}. `}<San san={s} /></span>)}</p></div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setRec({ i, moves: l.moves })}>Editar</button><button type="button" className="btn btn-ghost btn-icon" aria-label="Apagar linha" onClick={() => put({ lines: lines.filter((_, k) => k !== i) })}><Trash2 className="size-4" /></button></li>)}</ul>
      {rec && <Modal wide title="Linha de abertura" onClose={() => setRec(null)} footer={<button className="btn btn-main" disabled={rec.moves.length < 2} onClick={() => { put({ lines: rec.i < 0 ? [...lines, { moves: rec.moves }] : lines.map((x, k) => (k === rec.i ? { ...x, moves: rec.moves } : x)) }); setRec(null); }}>Guardar linha</button>}><Recorder fen={START_FEN} moves={rec.moves} onChange={(moves) => setRec({ ...rec, moves })} flip={side} /></Modal>}
      {imp && <PgnModal onClose={() => setImp(false)} title="PGN com variantes" onDoc={(_d, all) => { const l = all.filter((d) => !d.startFen).flatMap((d) => linesOfDoc(d).map((moves, k) => ({ name: [d.event, k ? `variante ${k}` : ''].filter(Boolean).join(', ') || undefined, moves }))); put({ lines: [...lines, ...l] }); setImp(false); toast(`${plural(l.length, 'linha adicionada', 'linhas adicionadas')}`); }} />}
      {pick && <Modal wide title="Aberturas prontas" onClose={() => setPick(false)}><div className="grid gap-2 sm:grid-cols-2">{OPENINGS.filter((o) => o.side === side).map((o) => <button key={o.id} type="button" className="rounded-xl border border-line p-3 text-left hover:border-court" onClick={() => { put({ lines: [...lines, ...o.lines.map((l, k) => ({ name: o.lines.length > 1 ? `${o.name} ${k + 1}` : o.name, moves: l.split(' ') }))] }); setPick(false); }}><b className="block font-semibold">{o.name}</b><span className="block text-[13px] text-mute">{o.about} {plural(o.lines.length, 'linha', 'linhas')}.</span></button>)}</div></Modal>}
    </>
  );
}

/* ---------------- Minijogos ---------------- */
export function CaptureEditor({ data, set }: EdProps) {
  const fen: string = data?.fen ?? data?.initialFen ?? '8/8/8/8/8/8/8/1N6 w - - 0 1';
  const stars: string[] = (data?.stars ?? data?.targetPieces ?? []).map((s: string) => s.toLowerCase());
  const put = (p: any) => set({ fen, stars, maxMoves: data?.maxMoves ?? 0, ...p });
  const [mode, setMode] = useState<'pos' | 'star'>(stars.length ? 'star' : 'pos');
  return (
    <>
      <div className="mb-4"><Seg label="Etapa" value={mode} onChange={setMode} options={[{ id: 'pos', label: 'Peças' }, { id: 'star', label: `Estrelas (${stars.length})` }]} /></div>
      {mode === 'pos' ? <PositionEditor free presets={false} fen={fen} onChange={(f) => put({ fen: f, stars: stars.filter((s) => !boardHas(f, s)) })}><p className="text-sm text-mute">Coloque a peça do aluno. Peças adversárias e peões servem de obstáculo.</p><button type="button" className="btn btn-main w-full" onClick={() => setMode('star')}>Colocar estrelas</button></PositionEditor>
        : <div className="grid gap-5 md:grid-cols-[minmax(0,460px)_1fr]"><Board fen={fen} stars={stars} silent onSquare={(s) => !boardHas(fen, s) && put({ stars: stars.includes(s) ? stars.filter((x) => x !== s) : [...stars, s] })} /><div className="space-y-4"><p className="text-sm text-mute">Toque nas casas para pôr ou tirar estrelas.</p><Field label="Limite de lances" hint="0 é sem limite"><input type="number" min={0} className="field" value={data?.maxMoves ?? 0} onChange={(e) => put({ maxMoves: Number(e.target.value) })} /></Field></div></div>}
    </>
  );
}
const boardHas = (fen: string, s: string) => { const i = sqIndex(s); let k = 0; for (const ch of fen.split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) k += Number(ch); else { if (k === i) return true; k++; } } return false; };
export function PawnEditor({ data, set }: EdProps) {
  const fen: string = data?.fen ?? data?.initialFen ?? '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1';
  const put = (p: any) => set({ fen, side: data?.side ?? 'w', level: data?.level ?? 1, ...p });
  return <><div className="mb-4 grid max-w-lg gap-4 sm:grid-cols-2"><div><p className="label">O aluno joga de</p><Seg className="w-full" label="Cor" value={data?.side ?? 'w'} onChange={(side) => put({ side })} options={[{ id: 'w', label: 'Brancas' }, { id: 'b', label: 'Pretas' }]} /></div><div><p className="label">Adversário</p><Seg className="w-full" label="Nível" value={String(data?.level ?? 1)} onChange={(l) => put({ level: Number(l) })} options={[{ id: '0', label: 'Fácil' }, { id: '1', label: 'Médio' }, { id: '3', label: 'Difícil' }]} /></div></div><PositionEditor free presets={false} fen={fen} onChange={(f) => put({ fen: f })} /></>;
}
export function MemoryEditor({ data, set }: EdProps) {
  const d = { rounds: 3, pieces: 5, seconds: 8, ...data };
  const [t, setT] = useState((d.fens ?? []).join('\n'));
  return <div className="max-w-xl space-y-4"><div className="grid grid-cols-3 gap-3">{([['rounds', 'Rodadas', 1, 10], ['pieces', 'Peças', 2, 20], ['seconds', 'Segundos para ver', 2, 60]] as const).map(([k, l, a, b]) => <Field key={k} label={l}><input type="number" min={a} max={b} className="field" value={d[k]} onChange={(e) => set({ ...d, [k]: Math.max(a, Math.min(b, Number(e.target.value))) })} /></Field>)}</div><Field label="Usar posições suas (opcional)" hint="Um FEN por linha, um para cada rodada. Vazio: posições sorteadas."><textarea className="field font-mono !text-[12px]" rows={4} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => { const f = t.split('\n').map((x: string) => detect(x).positions[0]?.fen).filter(Boolean); set({ ...d, fens: f.length ? f : undefined, rounds: f.length || d.rounds }); }} /></Field></div>;
}
export function CoordsEditor({ data, set }: EdProps) {
  const d = { seconds: 60, goal: 12, side: 'w', pieces: false, ...data };
  return <div className="max-w-xl space-y-4"><div className="grid grid-cols-2 gap-3"><Field label="Tempo (segundos)"><input type="number" min={15} max={300} className="field" value={d.seconds} onChange={(e) => set({ ...d, seconds: Number(e.target.value) })} /></Field><Field label="Meta de acertos"><input type="number" min={1} className="field" value={d.goal} onChange={(e) => set({ ...d, goal: Number(e.target.value) })} /></Field></div><div><p className="label">Lado do tabuleiro</p><Seg label="Lado" value={d.side} onChange={(side) => set({ ...d, side })} options={[{ id: 'w', label: 'Brancas' }, { id: 'b', label: 'Pretas' }, { id: 'random', label: 'Alternar' }]} /></div><Switch on={d.pieces} onChange={(pieces) => set({ ...d, pieces })} label="Mostrar as peças no tabuleiro" /></div>;
}

export function TypeEditor({ type, ...p }: EdProps & { type: string }) {
  switch (type) {
    case 'puzzle': return <PuzzleEditor {...p} />;
    case 'game': case 'analysis': case 'guess': return <GameEditor key={type} {...p} mode={type} />;
    case 'bot_match': return <BotEditor {...p} />;
    case 'lesson': return <LessonEditor {...p} />;
    case 'quiz': return <QuizEditor {...p} />;
    case 'vision': return <VisionEditor {...p} />;
    case 'opening': return <OpeningEditor {...p} />;
    case 'piece_capture': return <CaptureEditor {...p} />;
    case 'pawn_battle': return <PawnEditor {...p} />;
    case 'memory': return <MemoryEditor {...p} />;
    case 'coords': return <CoordsEditor {...p} />;
    case 'send_game': return <p className="max-w-xl rounded-2xl bg-wash p-5">O aluno registra uma partida dele (jogando os lances ou colando o PGN), escreve os comentários e envia. Ela chega em Correções. Use as instruções ao lado para dizer qual partida você quer.</p>;
    default: return <p className="text-mute">Sem editor para este tipo.</p>;
  }
}
/** O que falta para a atividade funcionar. */
export function problems(type: string, d: any): string | null {
  if (type === 'puzzle') { const l = puzzleItems(d); if (!l.length) return 'Monte pelo menos uma posição.'; const a = l.findIndex((x) => playableError(x.fen)); if (a >= 0) return `Posição ${a + 1}: ${playableError(l[a].fen)}`; const b = l.findIndex((x) => !x.solutionMoves.length); return b >= 0 ? `A posição ${b + 1} está sem solução.` : null; }
  if (['game', 'analysis', 'guess'].includes(type)) return (d?.moves ?? []).length ? null : 'Coloque os lances da partida.';
  if (type === 'lesson') return (d?.sections ?? []).some((s: any) => s.title?.trim() || s.text?.trim()) ? null : 'Escreva pelo menos uma tela.';
  if (type === 'quiz') { const l: QuizQuestion[] = d?.questions ?? []; if (!l.length) return 'Escreva pelo menos uma pergunta.'; const a = l.findIndex((q) => !q.text.trim()); if (a >= 0) return `A pergunta ${a + 1} está sem texto.`; const b = l.findIndex((q) => (q.kind === 'choice' && (q.options ?? []).filter((o) => o.trim()).length < 2) || (q.kind === 'move' && !q.moves?.length)); return b >= 0 ? `A pergunta ${b + 1} está sem resposta certa.` : null; }
  if (type === 'opening') return d?.lines?.length ? null : 'Adicione pelo menos uma linha.';
  if (type === 'vision') { const l = d?.items ?? []; if (!l.length) return 'Monte pelo menos uma posição.'; return d.mode === 'piece_moves' && l.some((x: any) => !x.piece) ? 'Escolha a peça em todas as posições.' : null; }
  if (type === 'piece_capture') return (d?.stars ?? d?.targetPieces ?? []).length ? null : 'Coloque pelo menos uma estrela.';
  if (type === 'bot_match') { const f = botConfig(d).startFen; return f ? playableError(f) : null; }
  return null;
}
export { readMoves, useRef };
