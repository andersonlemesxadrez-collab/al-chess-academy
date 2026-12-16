import { useEffect, useMemo, useState } from 'react';
import { Bot, Copy, FlipVertical2, SquarePen, Trash2, Upload } from 'lucide-react';
import type { DrawColor, GameDoc, Side } from '../types';
import { addMove, buildTree, cutFrom, editItem, fenError, mk, parsePgn, playableError, toPgn } from '../lib/pgn';
import { coachEngine, fmtEval, isAbort } from '../lib/engine';
import type { Line } from '../lib/engine';
import { pvToSan } from '../lib/analysis';
import { openingName } from '../lib/openings';
import { ls } from '../lib/prefs';
import { Board } from './Board';
import { EvalBar, MoveList, NavBar, San } from './Study';
import { PositionEditor } from './PositionEditor';
import { PenBar } from '../activities/GameStudy';
import { Modal, Switch, copyText } from '../ui/kit';
import { toast } from '../ui/toast';

/** Tabuleiro livre com Stockfish, variantes, setas e importação. */
export function Lab({ onPlay, actions, initial }: { onPlay?: (fen: string) => void; actions?: (doc: GameDoc, fen: string) => React.ReactNode; initial?: GameDoc }) {
  const [doc, setDoc] = useState<GameDoc>(initial ?? { moves: [] });
  const [cur, setCur] = useState('');
  const [flip, setFlip] = useState<Side>('w');
  const [engine, setEngine] = useState(true);
  const [think, setThink] = useState(() => ls.get('al_think') ?? '30');
  const [count, setCount] = useState(() => Number(ls.get('al_lines')) || 3);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [depth, setDepth] = useState(0);
  const [pen, setPen] = useState<DrawColor | null>(null);
  const [modal, setModal] = useState<'import' | 'setup' | null>(null);
  const [txt, setTxt] = useState('');
  const [err, setErr] = useState('');
  const [setup, setSetup] = useState('');
  const tree = useMemo(() => buildTree(doc), [doc]);
  const n = tree.nodes[cur];
  const fen = n?.fen ?? tree.startFen;
  useEffect(() => {
    setLines([]);
    setDepth(0);
    if (!engine || fenError(fen) || mk(fen).isGameOver()) return;
    const c = new AbortController();
    setBusy(true);
    coachEngine().search(fen, { depth: 60, movetime: think === 'inf' ? 36e5 : Number(think) * 1000, multipv: count, signal: c.signal, onInfo: (r) => { setLines(r.lines); setDepth(r.depth); } }).then(() => setBusy(false)).catch((e) => { if (!isAbort(e)) setEngine(false); });
    return () => c.abort();
  }, [fen, engine, think, count]);
  const load = () => {
    const t = txt.trim();
    if (/^[\w/]+ [wb] /.test(t) && !t.includes('[')) {
      const e = fenError(t);
      if (e) return setErr(e);
      setDoc({ startFen: t, moves: [] });
    } else {
      const g = parsePgn(t)[0];
      if (!g) return setErr('Não reconheci esse texto. Cole um PGN ou um FEN.');
      setDoc(g.doc);
      if (g.error) toast(g.error, 'error');
    }
    setCur(''); setTxt(''); setErr(''); setModal(null);
  };
  const name = !doc.startFen ? openingName(tree.main.map((i) => tree.nodes[i].san)) : null;
  return (
    <div className="play">
      <div className="boardbox">
        {engine && <div className="mb-2"><EvalBar cp={lines[0]?.cp ?? 0} mate={lines[0]?.mate ?? null} flip={flip === 'b'} /></div>}
        <Board fen={fen} orientation={flip} movable="both" lastMove={n ? { from: n.from, to: n.to } : null} onMove={(m) => { const r = addMove(doc, cur, m.san); setDoc(r.doc); setCur(r.id); }}
          arrows={n?.item.arrows ?? (lines[0] && !pen ? [[lines[0].pv[0].slice(0, 2), lines[0].pv[0].slice(2, 4), 'b']] : undefined)} circles={n?.item.circles} drawMode={pen}
          onDraw={n ? (arrows, circles) => setDoc(editItem(doc, cur, { arrows, circles })) : undefined} />
        <NavBar tree={tree} cur={cur} onGo={setCur} onFlip={() => setFlip(flip === 'w' ? 'b' : 'w')}><button type="button" className="btn btn-line btn-icon !w-auto flex-1" aria-label="Apagar a partir deste lance" disabled={!cur} onClick={() => { const p = n.prev; setDoc(cutFrom(doc, cur)); setCur(p); }}><Trash2 className="size-4" /></button></NavBar>
        {n && <div className="mt-2"><PenBar pen={pen} setPen={setPen} /></div>}
      </div>
      <div className="flex flex-col gap-3">
        <div className="panel p-3">
          <Switch on={engine} onChange={setEngine} label="Stockfish" hint={engine ? (depth ? `Profundidade ${depth}${busy ? ', calculando' : ''}` : 'Calculando…') : 'Desligado'} />
          {engine && <div className="mt-1 flex flex-wrap gap-2"><select className="field !min-h-10 !w-auto flex-1 !py-1.5 text-sm" aria-label="Tempo de análise" value={think} onChange={(e) => { setThink(e.target.value); ls.set('al_think', e.target.value); }}><option value="5">Pensar 5 segundos</option><option value="30">Pensar 30 segundos</option><option value="120">Pensar 2 minutos</option><option value="inf">Sem parar</option></select><select className="field !min-h-10 !w-auto !py-1.5 text-sm" aria-label="Número de linhas" value={count} onChange={(e) => { setCount(Number(e.target.value)); ls.set('al_lines', e.target.value); }}>{[1, 2, 3, 5].map((x) => <option key={x} value={x}>{x === 1 ? '1 linha' : `${x} linhas`}</option>)}</select></div>}
          {engine && <div className="mt-1 min-h-[84px] space-y-1 pt-2 text-sm">{lines.map((l, i) => <button key={i} type="button" className="flex w-full gap-2 rounded px-1 text-left hover:bg-wash" onClick={() => { let d = doc; let at = cur; for (const s of pvToSan(fen, l.pv, 1)) { const r = addMove(d, at, s); d = r.doc; at = r.id; } setDoc(d); setCur(at); }}><b className="w-12 shrink-0 tabular-nums">{fmtEval(l)}</b><span className="truncate">{pvToSan(fen, l.pv, 8).map((s, k) => <span key={k} className="mr-1.5"><San san={s} /></span>)}</span></button>)}</div>}
        </div>
        {name && <p className="text-sm font-medium text-mute">{name}</p>}
        <MoveList doc={doc} tree={tree} cur={cur} onGo={setCur} showComments className="panel max-h-64 min-h-24 p-2" />
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-line btn-sm" onClick={() => setModal('import')}><Upload className="size-4" />Colar PGN ou FEN</button>
          <button className="btn btn-line btn-sm" onClick={() => { setSetup(fen); setModal('setup'); }}><SquarePen className="size-4" />Montar posição</button>
          <button className="btn btn-line btn-sm" onClick={async () => toast((await copyText(toPgn(doc))) ? 'PGN copiado' : 'Não foi possível copiar')}><Copy className="size-4" />Copiar PGN</button>
          <button className="btn btn-line btn-sm" onClick={async () => toast((await copyText(fen)) ? 'FEN copiado' : 'Não foi possível copiar')}><FlipVertical2 className="size-4" />Copiar FEN</button>
          {onPlay && <button className="btn btn-soft btn-sm" onClick={() => { const e = playableError(fen); if (e) toast(e, 'error'); else onPlay(fen); }}><Bot className="size-4" />Jogar daqui</button>}
          {(tree.main.length > 0 || doc.startFen) && <button className="btn btn-ghost btn-sm" onClick={() => { setDoc({ moves: [] }); setCur(''); }}>Recomeçar</button>}
        </div>
        {actions?.(doc, fen)}
      </div>
      {modal === 'import' && <Modal title="Colar PGN ou FEN" onClose={() => setModal(null)} footer={<button className="btn btn-main" disabled={!txt.trim()} onClick={load}>Abrir</button>}><textarea className="field font-mono !text-[13px]" rows={9} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="PGN ou FEN" placeholder="1. e4 e5 2. Nf3 …" />{err && <p className="mt-2 text-sm text-bad">{err}</p>}</Modal>}
      {modal === 'setup' && <Modal wide title="Montar posição" onClose={() => setModal(null)} footer={<button className="btn btn-main" disabled={!!fenError(setup)} onClick={() => { setDoc({ startFen: setup, moves: [] }); setCur(''); setModal(null); }}>Usar posição</button>}><PositionEditor fen={setup} onChange={setSetup} /></Modal>}
    </div>
  );
}
