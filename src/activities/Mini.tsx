import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Eraser, Eye, RotateCcw, Timer } from 'lucide-react';
import { Board } from '../board/Board';
import { San } from '../board/Study';
import { pieceUrl } from '../board/pieces';
import { START_FEN, mk, tryMove } from '../lib/pgn';
import { VISION, boardToFen, fenToBoard, memoryFen, pawnBattleState, pawnBot, sqIndex, sqName, visionAnswer } from '../lib/vision';
import type { VisionMode } from '../lib/vision';
import { usePrefs } from '../lib/prefs';
import type { Side } from '../types';
import { cx, plural } from '../ui/kit';
import { sounds } from '../lib/audio';
import { Shell, useRun } from './Shell';
import type { PlayProps } from './Shell';

const Note = ({ tone = 'wash', children }: { tone?: 'wash' | 'ok' | 'bad'; children: React.ReactNode }) => <div className={cx('rounded-2xl p-5', tone === 'ok' ? 'bg-okbg' : tone === 'bad' ? 'bg-badbg' : 'bg-wash')} aria-live="polite">{children}</div>;

/* ---------------- Treino de visão ---------------- */
export function VisionPlayer(p: PlayProps) {
  const d = p.content.data ?? {};
  const items: { fen: string; piece?: string }[] = d.items ?? [];
  const mode: VisionMode = d.mode ?? 'checks';
  const meta = VISION.find((v) => v.id === mode)!;
  const run = useRun(p.assignment);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string[]>([]);
  const [judged, setJudged] = useState(false);
  const [pts, setPts] = useState<number[]>([]);
  const it = items[i];
  const ans = useMemo(() => (it ? visionAnswer(it.fen, mode, it.piece) : []), [it, mode]);
  if (!it) return <Shell {...p}><p className="p-8 text-center text-mute">Sem posições ainda.</p></Shell>;
  const turn = it.fen.split(' ')[1] as Side;
  const right = pick.filter((s) => ans.includes(s)).length;
  const wrong = pick.length - right;
  const perfect = right === ans.length && !wrong;
  const check = () => { setJudged(true); setPts([...pts, ans.length ? Math.max(0, right - wrong) / ans.length : pick.length ? 0 : 1]); (perfect ? sounds.playSuccess() : sounds.playError()); };
  const next = () => {
    if (i + 1 < items.length) { setI(i + 1); setPick([]); setJudged(false); } else run.finish({ score: (pts.reduce((a, b) => a + b, 0) / items.length) * 100, firstTry: pts.every((x) => x === 1), attempts: 1 });
  };
  const tint: Record<string, string> = {};
  if (it.piece) tint[it.piece] = 'rgba(245,184,46,.6)';
  pick.forEach((s) => (tint[s] = judged ? (ans.includes(s) ? 'rgba(30,138,83,.7)' : 'rgba(199,58,58,.7)') : 'rgba(47,91,234,.6)'));
  if (judged) ans.filter((s) => !pick.includes(s)).forEach((s) => (tint[s] = 'rgba(245,184,46,.85)'));
  return (
    <Shell {...p} step={[i + (judged ? 1 : 0), items.length]}>
      <div className="play">
        <div className="boardbox"><Board fen={it.fen} orientation={turn} tint={tint} onSquare={judged ? undefined : (s) => s !== it.piece && setPick(pick.includes(s) ? pick.filter((x) => x !== s) : [...pick, s])} /></div>
        <div className="flex flex-col gap-3">
          <Note tone={judged ? (perfect ? 'ok' : 'bad') : 'wash'}>
            <p className="text-lg font-semibold">{judged ? (perfect ? 'Você viu tudo!' : `Você achou ${right} de ${ans.length}${wrong ? ` e marcou ${plural(wrong, 'casa errada', 'casas erradas')}` : ''}.`) : meta.ask}</p>
            <p className="mt-1 text-sm text-ink2">{judged ? (perfect ? '' : 'Em amarelo estão as que faltaram.') : `${mode === 'piece_moves' ? '' : `Você joga de ${turn === 'w' ? 'brancas' : 'pretas'}. `}Toque nas casas para marcar. ${pick.length ? `${plural(pick.length, 'marcada', 'marcadas')}.` : ''}`}</p>
          </Note>
          {judged ? <button className="btn btn-main min-h-12 text-base" onClick={next} autoFocus>{i + 1 < items.length ? 'Próxima' : 'Concluir'}<ArrowRight className="size-5" /></button> : <button className="btn btn-main min-h-12 text-base" onClick={check}>{pick.length ? 'Conferir' : 'Não há nenhuma'}</button>}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Caça às estrelas ---------------- */
export function CapturePlayer(p: PlayProps) {
  const d = p.content.data ?? {};
  const fen0: string = d.fen ?? d.initialFen ?? '8/8/8/8/8/8/8/R7 w - - 0 1';
  const stars0: string[] = useMemo(() => (d.stars ?? d.targetPieces ?? []).map((s: string) => s.trim().toLowerCase()), [d]);
  const run = useRun(p.assignment);
  const [fen, setFen] = useState(fen0);
  const [left, setLeft] = useState(stars0);
  const [n, setN] = useState(0);
  const [tries, setTries] = useState(1);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const side = fen0.split(' ')[1] as Side;
  const max: number = d.maxMoves ?? 0;
  const won = !left.length;
  const out = !won && max > 0 && n >= max;
  const reset = () => { setFen(fen0); setLeft(stars0); setN(0); setLast(null); setTries(tries + 1); };
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox"><Board fen={fen} orientation={side} movable={won || out ? null : side} stars={left} lastMove={last}
          onMove={(m) => {
            const f = m.fen.split(' ');
            f[1] = side; f[3] = '-';
            setFen(f.join(' ')); setLast(m); setN(n + 1);
            if (left.includes(m.to)) { const l = left.filter((x) => x !== m.to); setLeft(l); setTimeout(() => (l.length ? sounds.playCheck() : sounds.playSuccess()), 80); }
          }} /></div>
        <div className="flex flex-col gap-3">
          <Note tone={won ? 'ok' : out ? 'bad' : 'wash'}><p className="text-lg font-semibold">{won ? `Pegou todas em ${plural(n, 'lance', 'lances')}!` : out ? 'Acabaram os lances. Tente outro caminho.' : `Faltam ${plural(left.length, 'estrela', 'estrelas')}`}</p><p className="mt-1 text-sm text-ink2">{won ? '' : `${p.content.description || 'Leve a peça até cada estrela.'}${max ? ` Você tem ${plural(max - n, 'lance', 'lances')}.` : ''}`}</p></Note>
          {won ? <button className="btn btn-main min-h-12 text-base" onClick={() => run.finish({ score: 100 - Math.min(40, (tries - 1) * 10), firstTry: tries === 1, attempts: tries })}>Concluir<Check className="size-5" /></button> : <button className="btn btn-line" onClick={reset}><RotateCcw className="size-4" />Recomeçar</button>}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Batalha de peões ---------------- */
export function PawnPlayer(p: PlayProps) {
  const d = p.content.data ?? {};
  const fen0: string = d.fen ?? d.initialFen ?? '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1';
  const me: Side = d.side === 'b' ? 'b' : 'w';
  const run = useRun(p.assignment);
  const [fen, setFen] = useState(fen0);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [st, setSt] = useState<'play' | 'won' | 'lost' | 'draw'>('play');
  const [tries, setTries] = useState(1);
  const after = (f: string, l: { from: string; to: string }, promo?: Side) => { setFen(f); setLast(l); const s = pawnBattleState(f, me, promo); setSt(s); if (s === 'won') sounds.playSuccess(); if (s === 'lost') sounds.playError(); };
  useEffect(() => {
    if (st !== 'play' || fen.split(' ')[1] === me) return;
    const t = setTimeout(() => {
      const m = pawnBot(fen, d.level ?? 1);
      if (!m) return setSt('draw');
      const g = mk(fen);
      const r = g.move(m);
      after(g.fen(), r, r.promotion ? r.color as Side : undefined);
    }, 550);
    return () => clearTimeout(t);
  }, [fen, st]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox"><Board fen={fen} orientation={me} movable={st === 'play' ? me : null} premove lastMove={last} onMove={(m) => after(m.fen, m, m.promotion ? me : undefined)} /></div>
        <div className="flex flex-col gap-3">
          <Note tone={st === 'won' ? 'ok' : st === 'lost' ? 'bad' : 'wash'}><p className="text-lg font-semibold">{{ play: 'Leve um peão até o outro lado primeiro', won: 'Você venceu a batalha!', lost: 'O adversário chegou antes.', draw: 'Os peões travaram. Deu empate!' }[st]}</p><p className="mt-1 text-sm text-ink2">{st === 'play' ? p.content.description || 'Capture na diagonal e procure um caminho livre.' : ''}</p></Note>
          {st === 'won' || (st !== 'play' && tries >= 3) ? <button className="btn btn-main min-h-12 text-base" onClick={() => run.finish({ score: st === 'won' ? 100 - Math.min(40, (tries - 1) * 15) : 50, firstTry: st === 'won' && tries === 1, attempts: tries })}>Concluir<Check className="size-5" /></button> : null}
          {st !== 'play' && st !== 'won' && <button className="btn btn-line" onClick={() => { setFen(fen0); setLast(null); setSt('play'); setTries(tries + 1); }}><RotateCcw className="size-4" />Jogar de novo</button>}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Memória ---------------- */
export function MemoryPlayer(p: PlayProps) {
  const d = p.content.data ?? {};
  const rounds: number = d.rounds ?? 3;
  const secs: number = d.seconds ?? 8;
  const { pieces: set } = usePrefs();
  const run = useRun(p.assignment);
  const [r, setR] = useState(0);
  const target = useMemo(() => fenToBoard((d.fens?.[r] as string) || memoryFen(d.pieces ?? 5)), [r, d]);
  const [phase, setPhase] = useState<'ready' | 'look' | 'build' | 'judge'>('ready');
  const [left, setLeft] = useState(secs);
  const [b, setB] = useState<(string | null)[]>(Array(64).fill(null));
  const [tool, setTool] = useState<string | null>(null);
  const [pts, setPts] = useState<number[]>([]);
  useEffect(() => {
    if (phase !== 'look') return;
    const end = Date.now() + secs * 1000;
    const t = setInterval(() => { const l = Math.ceil((end - Date.now()) / 1000); setLeft(l); if (l <= 0) { setPhase('build'); setTool(null); } }, 200);
    return () => clearInterval(t);
  }, [phase, secs]);
  const need = target.filter(Boolean) as string[];
  const placed = b.filter(Boolean) as string[];
  const bag = [...new Set(need)].map((x) => ({ x, n: need.filter((y) => y === x).length - placed.filter((y) => y === x).length }));
  const ok = target.filter((x, i) => x && b[i] === x).length;
  const tap = (s: string) => { const i = sqIndex(s); const n = [...b]; if (n[i]) { const was = n[i]; n[i] = null; if (!tool) setTool(was); } else if (tool && (bag.find((z) => z.x === tool)?.n ?? 0) > 0) { n[i] = tool; sounds.playMove(); if ((bag.find((z) => z.x === tool)?.n ?? 0) === 1) setTool(bag.find((z) => z.n > 0 && z.x !== tool)?.x ?? null); } setB(n); };
  const tint: Record<string, string> = {};
  if (phase === 'judge') target.forEach((x, i) => { if (x || b[i]) tint[sqName(i)] = x === b[i] ? 'rgba(30,138,83,.6)' : 'rgba(199,58,58,.6)'; });
  const start = () => { setB(Array(64).fill(null)); setLeft(secs); setPhase('look'); };
  return (
    <Shell {...p} step={[r + (phase === 'judge' ? 1 : 0), rounds]}>
      <div className="play">
        <div className="boardbox">
          <Board fen={`${boardToFen(phase === 'look' || phase === 'judge' ? target : phase === 'build' ? b : Array(64).fill(null))} w - - 0 1`} silent onSquare={phase === 'build' ? tap : undefined} tint={tint} />
          {phase === 'build' && <div className="mt-2 flex flex-wrap justify-center gap-1.5">{bag.map(({ x, n }) => <button key={x} disabled={!n} aria-label={`Peça ${x}, faltam ${n}`} onClick={() => setTool(x)} className={cx('relative size-14 rounded-lg border-2 bg-[#c9d3ea] bg-[length:90%] bg-center bg-no-repeat disabled:opacity-30', tool === x ? 'border-court' : 'border-transparent')} style={{ backgroundImage: `url("${pieceUrl(set, x)}")` }}>{n > 1 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{n}</span>}</button>)}</div>}
        </div>
        <div className="flex flex-col gap-3">
          <Note tone={phase === 'judge' ? (ok === need.length ? 'ok' : 'bad') : 'wash'}>
            <p className="text-lg font-semibold">{{ ready: `Você vai ver ${need.length} peças por ${secs} segundos`, look: `Decore! ${Math.max(0, left)}`, build: 'Monte a posição de memória', judge: `Você acertou ${ok} de ${need.length}` }[phase]}</p>
            <p className="mt-1 text-sm text-ink2">{{ ready: 'Dica: repare primeiro nos reis e depois em grupos de peças.', look: 'Procure desenhos que as peças formam.', build: 'Escolha a peça e toque na casa. Toque de novo para tirar.', judge: ok === need.length ? 'Memória de campeão.' : 'Em vermelho, o que ficou diferente.' }[phase]}</p>
          </Note>
          {phase === 'ready' && <button className="btn btn-main min-h-12 text-base" onClick={start}><Eye className="size-5" />Ver a posição</button>}
          {phase === 'look' && <button className="btn btn-line" onClick={() => setPhase('build')}>Já decorei</button>}
          {phase === 'build' && <div className="flex gap-2"><button className="btn btn-line" onClick={() => setB(Array(64).fill(null))}><Eraser className="size-4" />Limpar</button><button className="btn btn-main min-h-12 flex-1 text-base" onClick={() => { setPhase('judge'); setPts([...pts, ok / need.length]); (ok === need.length ? sounds.playSuccess() : sounds.playError()); }}>Conferir</button></div>}
          {phase === 'judge' && <button className="btn btn-main min-h-12 text-base" onClick={() => { if (r + 1 < rounds) { setR(r + 1); setPhase('ready'); } else run.finish({ score: (pts.reduce((a, x) => a + x, 0) / rounds) * 100, firstTry: pts.every((x) => x === 1), attempts: 1 }); }}>{r + 1 < rounds ? 'Próxima rodada' : 'Concluir'}<ArrowRight className="size-5" /></button>}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Coordenadas ---------------- */
const rnd = (not?: string): string => { let s = not; while (s === not) s = 'abcdefgh'[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8)); return s!; };
export function CoordsPlayer(p: PlayProps & { onScore?: (n: number) => void }) {
  const d = p.content.data ?? {};
  const secs: number = d.seconds ?? 60;
  const goal: number = d.goal ?? 12;
  const run = useRun(p.assignment);
  const [on, setOn] = useState<'ready' | 'run' | 'end'>('ready');
  const [left, setLeft] = useState(secs);
  const [tg, setTg] = useState(() => rnd());
  const [hit, setHit] = useState(0);
  const [err, setErr] = useState(0);
  const [fl, setFl] = useState<Record<string, string>>({});
  const side: Side = d.side === 'b' ? 'b' : d.side === 'random' ? (hit % 10 > 4 ? 'b' : 'w') : 'w';
  useEffect(() => {
    if (on !== 'run') return;
    const end = Date.now() + secs * 1000;
    const t = setInterval(() => { const l = Math.ceil((end - Date.now()) / 1000); setLeft(Math.max(0, l)); if (l <= 0) setOn('end'); }, 200);
    return () => clearInterval(t);
  }, [on, secs]);
  const done = useRef(false);
  useEffect(() => { if (on === 'end' && !done.current) { done.current = true; p.onScore?.(hit); sounds.playSuccess(); } }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (s: string) => {
    if (s === tg) { setHit(hit + 1); sounds.playMove(); setTg(rnd(tg)); setFl({ [s]: 'rgba(30,138,83,.65)' }); } else { setErr(err + 1); sounds.playError(); setFl({ [s]: 'rgba(199,58,58,.65)' }); }
    setTimeout(() => setFl({}), 220);
  };
  return (
    <Shell {...p}>
      <div className="play">
        <div className="boardbox"><Board fen={d.pieces ? START_FEN : '8/8/8/8/8/8/8/8 w - - 0 1'} orientation={side} tint={fl} onSquare={on === 'run' ? tap : () => undefined} silent /></div>
        <div className="flex flex-col gap-3">
          <div className="grid place-items-center rounded-2xl bg-ink py-7 text-white" aria-live="polite">
            <p className="text-[15px] text-white/75">{on === 'run' ? 'Toque na casa' : on === 'end' ? 'Você achou' : 'Ache o máximo de casas'}</p>
            <p className="text-7xl font-semibold leading-tight tabular-nums">{on === 'run' ? tg : on === 'end' ? hit : <Timer className="my-3 size-14" />}</p>
            <p className="text-[15px] text-white/75">{on === 'run' ? `${left} s, ${plural(hit, 'acerto', 'acertos')}` : on === 'end' ? `casas, com ${plural(err, 'erro', 'erros')}` : `${secs} segundos. Meta: ${goal}`}</p>
          </div>
          {on === 'ready' && <button className="btn btn-main min-h-12 text-base" onClick={() => setOn('run')}>Começar</button>}
          {on === 'end' && <><button className="btn btn-main min-h-12 text-base" onClick={() => run.finish({ score: Math.min(100, ((hit - err * 0.5) / goal) * 100), firstTry: hit >= goal, attempts: 1, sub: { detail: { hit, err } } })}>Concluir</button>
            <button className="btn btn-line" onClick={() => { setHit(0); setErr(0); setLeft(secs); done.current = false; setOn('run'); }}><RotateCcw className="size-4" />Tentar de novo</button></>}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Treino de abertura ---------------- */
export function OpeningPlayer(p: PlayProps) {
  const d = p.content.data ?? {};
  const side: Side = d.side === 'b' ? 'b' : 'w';
  const lines: { name?: string; moves: string[] }[] = useMemo(() => d.lines ?? [], [d]);
  const run = useRun(p.assignment);
  const [queue, setQueue] = useState<number[]>(() => lines.map((_, i) => i));
  const [at, setAt] = useState(0);
  const [errs, setErrs] = useState(0);
  const [hereErr, setHereErr] = useState(0);
  const [show, setShow] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [doneN, setDoneN] = useState(0);
  const [phase, setPhase] = useState<'learn' | 'play' | 'line' | 'end'>(d.learn === false ? 'play' : 'learn');
  const firstErr = useRef(false);
  const learned = useRef(new Set<number>());
  const li = queue[0];
  const line = lines[li];
  const fens = useMemo(() => { const g = mk(d.startFen); const o = [{ fen: g.fen(), m: null as { from: string; to: string; san: string } | null }]; for (const s of line?.moves ?? []) { const m = tryMove(g, s); if (!m) break; o.push({ fen: g.fen(), m: { from: m.from, to: m.to, san: m.san } }); } return o; }, [line, d.startFen]);
  const total = fens.length - 1;
  const cur = fens[Math.min(at, total)];
  const turn = cur.fen.split(' ')[1] as Side;
  useEffect(() => {
    if (phase !== 'play' || !line) return;
    if (at >= total) { setPhase('line'); sounds.playSuccess(); return; }
    if (turn !== side) { const t = setTimeout(() => setAt(at + 1), 480); return () => clearTimeout(t); }
  }, [phase, at, total, turn, side, line]);
  if (!line && phase !== 'end') return <Shell {...p}><p className="p-8 text-center text-mute">Sem linhas cadastradas.</p></Shell>;
  const nextLine = () => {
    const q = queue.slice(1);
    // Linha com erro volta para o fim da fila, até sair limpa.
    if (firstErr.current) q.push(li); else setDoneN(doneN + 1);
    firstErr.current = false;
    setHereErr(0); setShow(false);
    if (!q.length) { run.finish({ score: Math.max(40, 100 - errs * 8), firstTry: !errs, attempts: 1 + errs, sub: { detail: { errs } } }); setPhase('end'); return; }
    setAt(0);
    setQueue(q);
    setPhase(d.learn !== false && !learned.current.has(q[0]) ? 'learn' : 'play');
  };
  return (
    <Shell {...p} step={[doneN, lines.length]}>
      <div className="play">
        <div className="boardbox"><Board fen={flash ?? cur.fen} orientation={side} lastMove={flash ? null : cur.m} movable={phase === 'play' && turn === side && !flash ? side : null}
          arrows={show && fens[at + 1]?.m ? [[fens[at + 1].m!.from, fens[at + 1].m!.to, 'g']] : undefined}
          onMove={(m) => { if (m.san === fens[at + 1]?.m?.san) { setAt(at + 1); setShow(false); setHereErr(0); } else { firstErr.current = true; setErrs(errs + 1); setHereErr(hereErr + 1); sounds.playError(); setFlash(m.fen); setTimeout(() => setFlash(null), 600); if (hereErr >= 1) setShow(true); } }} />
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-lg font-semibold">{line?.name || p.content.title}</p>
          {phase === 'learn' && <><Note><p className="font-semibold">Primeiro, veja a linha</p><p className="mt-1 text-sm text-ink2">Passe os lances com calma. Depois você joga de memória, de {side === 'w' ? 'brancas' : 'pretas'}.</p></Note>
            <div className="flex gap-2"><button className="btn btn-line flex-1" disabled={!at} onClick={() => setAt(at - 1)}>Voltar</button><button className="btn btn-soft flex-1" disabled={at >= total} onClick={() => setAt(at + 1)}>Avançar</button></div>
            <button className="btn btn-main min-h-12 text-base" onClick={() => { learned.current.add(li); setAt(0); setPhase('play'); }}>Agora eu jogo</button></>}
          {phase === 'play' && <Note tone={hereErr ? 'bad' : 'wash'}><p className="text-lg font-semibold">{hereErr ? (show ? 'Veja a seta verde e faça o lance.' : 'Não é esse. Lembre da linha.') : turn === side ? 'Sua vez. Qual é o lance da linha?' : 'O adversário responde…'}</p></Note>}
          {phase === 'line' && <><Note tone="ok"><p className="text-lg font-semibold">{firstErr.current ? 'Linha completa. Ela volta mais uma vez para fixar.' : 'Linha perfeita!'}</p></Note><button className="btn btn-main min-h-12 text-base" onClick={nextLine} autoFocus>Continuar<ArrowRight className="size-5" /></button></>}
          <p className="rounded-xl bg-wash px-4 py-3 text-sm leading-relaxed">{fens.slice(1, at + 1).map((f, i) => <span key={i} className="mr-1.5 inline-block">{i % 2 === 0 && <span className="text-mute">{i / 2 + 1}. </span>}<San san={f.m!.san} /></span>)}{!at && <span className="text-mute">Os lances aparecem aqui.</span>}</p>
        </div>
      </div>
    </Shell>
  );
}
