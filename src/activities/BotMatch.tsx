import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Flag, Lightbulb, Loader2, Play, RotateCcw, Target, Undo2 } from 'lucide-react';
import { Board } from '../board/Board';
import type { BoardMove } from '../board/Board';
import { EvalBar, MoveList, San } from '../board/Study';
import { BotFace, Face, Live, robotSubject } from '../avatar/Figure';
import type { Emote } from '../avatar/figure';
import { BotBrain, GOALS, STYLES, botConfig, botName, goalText, persona } from '../lib/bot';
import { botEngine, coachEngine, isAbort } from '../lib/engine';
import type { Line } from '../lib/engine';
import { isBlunder } from '../lib/analysis';
import type { GameReport } from '../lib/analysis';
import { buildTree, fmtSan, mk, toPgn } from '../lib/pgn';
import { getPrefs, ls } from '../lib/prefs';
import { OPENINGS } from '../lib/openings';
import { useApp } from '../lib/app';
import type { BotConfig, GameDoc, Side } from '../types';
import { cx, plural } from '../ui/kit';
import { sounds } from '../lib/audio';
import { Shell, useRun } from './Shell';
import type { PlayProps } from './Shell';
import { GameReview } from './Review';

export interface Saved { moves: string[]; color: Side; undo: number; hints: number; clock?: { w: number; b: number }; tries: number }
type Outcome = 'win' | 'loss' | 'draw';
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const studentLevel = (s?: { level: string; avatar: { stats?: Record<string, number> } }) => s?.avatar.stats?.botRating ?? ({ Iniciante: 600, 'Intermediário': 1200, 'Avançado': 1700 }[s?.level ?? ''] ?? 800);

/** Partida livre interrompida, guardada neste aparelho para cada aluno. */
export const freeKey = (id: string) => `al_free_bot:${id}`;
export function BotPlayer(p: PlayProps & { free?: BotConfig; resume?: Saved }) {
  const { me, saveGame, updateGame, updateStudent, isTeacher, games } = useApp();
  const cfg = useMemo(() => p.free ?? botConfig(p.content.data), [p.free, p.content]);
  const who = persona(cfg.persona);
  const name = botName(cfg);
  const run = useRun(p.assignment);
  const stored = useRef<Saved | undefined>(p.assignment?.status === 'pending' ? p.assignment.sub.progress : p.resume);
  const past = p.assignment ? games.find((g) => g.assignmentId === p.assignment!.id) : undefined;
  const finishedBefore = p.assignment?.status === 'completed';

  const [phase, setPhase] = useState<'intro' | 'play' | 'over' | 'review'>(finishedBefore && past ? 'review' : 'intro');
  const [color, setColor] = useState<Side>(stored.current?.color ?? (cfg.playerColor === 'b' ? 'b' : 'w'));
  const [moves, setMoves] = useState<string[]>([]);
  const [fen, setFen] = useState(() => mk(cfg.startFen).fen());
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [tries, setTries] = useState(stored.current?.tries ?? 0);
  const [undo, setUndo] = useState(0);
  const [hints, setHints] = useState(0);
  const [think, setThink] = useState(false);
  const [say, setSay] = useState(who.says.start);
  const [cue, setCue] = useState<{ e: Emote; n: number; secs?: number } | null>(null);
  const [ev, setEv] = useState<Line | null>(null);
  const [hint, setHint] = useState<[string, string] | null>(null);
  const [guard, setGuard] = useState<{ m: BoardMove; reply?: string; checking: boolean } | null>(null);
  const [off, setOff] = useState<{ m: BoardMove; want: string[] } | null>(null);
  const [res, setRes] = useState<{ out: Outcome; text: string; goal: boolean; reason: string } | null>(null);
  const [times, setTimes] = useState<{ w: number; b: number } | null>(null);
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');
  const [retry, setRetry] = useState(0);
  const [gameId, setGameId] = useState<string | null>(null);
  const usedHelp = useRef(false);
  const t0 = useRef(Date.now());
  const brain = useRef<BotBrain | null>(null);
  const cueN = useRef(0);
  const desktop = useMemo(() => matchMedia('(min-width: 900px)').matches, []);
  const react = useCallback((e: Emote, text?: string, secs?: number) => { setCue({ e, n: ++cueN.current, secs }); if (text) setSay(text); }, []);
  const turn = fen.split(' ')[1] as Side;
  const S = useRef({ moves, undo, hints, times, tries });
  S.current = { moves, undo, hints, times, tries };

  useEffect(() => { botEngine().init().catch(() => setErr('O motor de xadrez não carregou. Confira a internet e recarregue a página.')); }, []);

  const persist = (mv: string[], c = color) => run.save({ progress: { moves: mv, color: c, undo: S.current.undo, hints: S.current.hints, clock: S.current.times ?? undefined, tries: S.current.tries } satisfies Saved });

  const begin = (resume?: Saved) => {
    const c: Side = resume?.color ?? (cfg.playerColor === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.playerColor);
    const g = mk(cfg.startFen);
    const done: string[] = [];
    let l: { from: string; to: string } | null = null;
    for (const s of resume?.moves ?? []) { try { const m = g.move(s); done.push(m.san); l = m; } catch { break; } }
    brain.current = new BotBrain(cfg, c === 'w' ? 'b' : 'w', studentLevel(me));
    botEngine().newGame();
    setColor(c); setFen(g.fen()); setMoves(done); setLast(l); setUndo(resume?.undo ?? 0); setHints(resume?.hints ?? 0);
    setRes(null); setGuard(null); setOff(null); setHint(null); setEv(null); setSure(false); setGameId(null);
    const ms = cfg.clock ? cfg.clock.min * 60000 : 0;
    setTimes(cfg.clock ? (resume?.clock ?? { w: ms, b: ms }) : null);
    usedHelp.current = !!(resume?.undo || resume?.hints);
    t0.current = Date.now();
    react('wave', who.says.start);
    setPhase('play');
  };

  const end = (out: Outcome, reason: string, text: string, mv = moves, goalMet?: boolean) => {
    if (res) return;
    const goal = goalMet ?? (cfg.goal === 'play' ? true : cfg.goal === 'win' ? out === 'win' : cfg.goal === 'draw' ? out !== 'loss' : cfg.goal === 'survive' ? out !== 'loss' : cfg.goal === 'mate_in' ? false : false);
    const n = tries + 1;
    setTries(n);
    setRes({ out, text, goal, reason });
    setPhase('over');
    setGuard(null); setHint(null);
    if (goal && out !== 'loss') { sounds.playSuccess(); react('sad', who.says.lose, 4); } else if (out === 'loss') { sounds.playError(); react('cheer', who.says.win, 4); } else react('bow', undefined, 4);
    const secs = Math.round((Date.now() - t0.current) / 1000);
    if (me && !isTeacher && mv.length >= 2) {
      const whiteWon = (out === 'win') === (color === 'w');
      const doc: GameDoc = { startFen: cfg.startFen, white: color === 'w' ? me.name : name, black: color === 'w' ? name : me.name, date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), result: out === 'draw' ? '1/2-1/2' : whiteWon ? '1-0' : '0-1', moves: mv.map((san) => ({ san })) };
      setGameId(saveGame({ assignmentId: p.assignment?.id, studentId: me.id, contentId: p.assignment ? p.content.id : undefined, level: `${name} (${brain.current?.effectiveElo() ?? cfg.elo})`, playerColor: color, result: out, reason, startFen: cfg.startFen, moves: mv, durationSeconds: secs, pgn: toPgn(doc) }));
      if (!usedHelp.current && !cfg.startFen && mv.length >= 12) {
        const r = studentLevel(me);
        const exp = 1 / (1 + 10 ** (((cfg.adaptive === 'student' ? r + 50 : cfg.elo) - r) / 400));
        const nr = Math.round(r + 32 * ((out === 'win' ? 1 : out === 'draw' ? 0.5 : 0) - exp));
        updateStudent(me.id, { avatar: { ...me.avatar, stats: { ...me.avatar.stats, botRating: nr } } });
      }
    }
    if (p.free) me && ls.del(freeKey(me.id));
    const more = cfg.goal !== 'play' && !goal && (cfg.attempts === 0 || n < cfg.attempts);
    if (p.assignment?.status === 'pending') {
      if (more) run.save({ progress: { moves: [], color, undo: 0, hints: 0, tries: n } satisfies Saved }, 50);
      else run.finish({ score: goal ? (cfg.goal === 'play' ? (out === 'win' ? 100 : out === 'draw' ? 85 : 70) : 100 - Math.min(30, (n - 1) * 5)) : 50, firstTry: goal && n === 1, attempts: 1, sub: { detail: { goal, out, tries: n } } });
    }
  };

  /** Aplica um lance já decidido (do aluno ou do robô) e confere o fim e o objetivo. */
  const commit = (m: { san: string; from: string; to: string; fen: string; captured?: string; promotion?: string }, byMe: boolean) => {
    const mv = [...S.current.moves, m.san];
    setMoves(mv); setFen(m.fen); setLast({ from: m.from, to: m.to }); setHint(null); setGuard(null); setOff(null);
    if (cfg.clock) setTimes((t) => t && { ...t, [byMe ? color : color === 'w' ? 'b' : 'w']: t[byMe ? color : color === 'w' ? 'b' : 'w'] + cfg.clock!.inc * 1000 });
    const replay = mk(cfg.startFen);
    mv.forEach((s) => replay.move(s));
    const mine = mv.filter((_, i) => ((mk(cfg.startFen).turn() === color) === (i % 2 === 0))).length;
    if (replay.isCheckmate()) {
      if (byMe) return end('win', 'checkmate', 'Xeque-mate! Você venceu.', mv, cfg.goal === 'mate_in' ? mine <= cfg.goalN : cfg.goal === 'promote' ? true : undefined);
      return end('loss', 'checkmate', 'Xeque-mate. Desta vez não deu.', mv);
    }
    if (replay.isGameOver()) return end('draw', 'draw', replay.isStalemate() ? 'Empate por afogamento: o rei não tinha lances.' : replay.isInsufficientMaterial() ? 'Empate: não há peças para dar mate.' : replay.isThreefoldRepetition() ? 'Empate por repetição.' : 'Empate.', mv);
    if (byMe && cfg.goal === 'promote' && m.promotion) return end('win', 'goal', 'Você promoveu o peão!', mv, true);
    if (cfg.goal === 'mate_in' && byMe && mine >= cfg.goalN) return end('draw', 'goal', `Passaram ${plural(cfg.goalN, 'lance', 'lances')} sem mate.`, mv, false);
    if (cfg.goal === 'survive' && mine >= cfg.goalN && !byMe) return end('draw', 'goal', `Você resistiu por ${cfg.goalN} lances!`, mv, true);
    if (p.assignment) persist(mv);
    else if (p.free && me) ls.set(freeKey(me.id), JSON.stringify({ cfg, saved: { moves: mv, color, undo: S.current.undo, hints: S.current.hints, tries: 0 } }));
    if (!byMe) {
      if (replay.inCheck()) react('wave', who.says.check, 1.6);
      else if (m.captured && m.captured !== 'p') react('flex', who.says.capture, 1.8);
    }
  };

  // Vez do robô
  useEffect(() => {
    if (phase !== 'play' || turn === color || !brain.current) return;
    const c = new AbortController();
    const started = Date.now();
    setThink(true);
    setErr('');
    brain.current.choose(fen, S.current.moves, c.signal).then(async (m) => {
      const ply = S.current.moves.length;
      const wait = (m?.book ? 450 : ply < 8 ? 600 : 750) + Math.random() * 350 - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (c.signal.aborted || !m) return;
      const g = mk(fen);
      const r = g.move({ from: m.from, to: m.to, promotion: m.promotion });
      setThink(false);
      commit({ san: r.san, from: r.from, to: r.to, fen: g.fen(), captured: r.captured, promotion: r.promotion }, false);
    }).catch((e) => { if (!isAbort(e)) { setThink(false); setErr('O robô travou por um instante.'); } });
    return () => { c.abort(); setThink(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, phase, color, retry]);

  // Barra de avaliação
  useEffect(() => {
    if (!cfg.evalBar || phase !== 'play') return;
    const c = new AbortController();
    coachEngine().search(fen, { depth: 20, movetime: 1000, signal: c.signal }).then((r) => r.lines[0] && setEv(r.lines[0])).catch(() => undefined);
    return () => c.abort();
  }, [fen, phase, cfg.evalBar]);

  // Relógio
  useEffect(() => {
    if (!cfg.clock || phase !== 'play') return;
    let prev = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const d = now - prev;
      prev = now;
      setTimes((x) => x && { ...x, [turn]: x[turn] - d });
    }, 100);
    return () => clearInterval(t);
  }, [cfg.clock, phase, turn]);
  useEffect(() => {
    if (!times || phase !== 'play') return;
    if (times[color] <= 0) end('loss', 'time', 'Seu tempo acabou.');
    else if (times[color === 'w' ? 'b' : 'w'] <= 0) end('win', 'time', 'O tempo do robô acabou. Você venceu!');
  }); // confere a cada atualização

  const onMove = (m: BoardMove): boolean => {
    if (phase !== 'play' || turn !== color || guard || off) return false;
    const bk = brain.current?.bookMoves(fen) ?? [];
    if (cfg.strict && bk.length && !bk.includes(m.san)) { setOff({ m, want: bk }); sounds.playError(); return true; }
    if (cfg.blunderGuard && !(cfg.strict && bk.includes(m.san)) && !/#/.test(m.san)) {
      setGuard({ m, checking: true });
      isBlunder(fen, m.fen).then((r) => (r.bad ? setGuard({ m, reply: r.reply, checking: false }) : commit(m, true))).catch(() => commit(m, true));
      return true;
    }
    commit(m, true);
    return true;
  };
  const doUndo = () => {
    const back = turn === color ? 2 : 1;
    const mv = moves.slice(0, Math.max(0, moves.length - back));
    const g = mk(cfg.startFen);
    let l: { from: string; to: string } | null = null;
    mv.forEach((s) => (l = g.move(s)));
    usedHelp.current = true;
    S.current.undo = undo + 1;
    setUndo(undo + 1); setMoves(mv); setFen(g.fen()); setLast(l); setHint(null);
    persist(mv);
  };
  const doHint = async () => {
    usedHelp.current = true;
    S.current.hints = hints + 1;
    setHints(hints + 1);
    const bk = cfg.strict ? brain.current?.bookMoves(fen)[0] : undefined; // armadilhas também têm lances ruins no livro
    if (bk) { const m = mk(fen).move(bk); return setHint([m.from, m.to]); }
    const f = fen;
    const r = await coachEngine().search(fen, { depth: 20, movetime: 1200 }).catch(() => null);
    if (r?.best && f === fen) setHint([r.best.slice(0, 2), r.best.slice(2, 4)]);
  };

  const doc = useMemo<GameDoc>(() => ({ startFen: cfg.startFen, moves: moves.map((san) => ({ san })) }), [moves, cfg.startFen]);
  const tree = useMemo(() => buildTree(doc), [doc]);
  const shown = guard ? guard.m.fen : off ? off.m.fen : fen;
  const shownLast = guard?.m ?? off?.m ?? last;
  const undoLeft = cfg.undo < 0 ? Infinity : cfg.undo - undo;
  const hintLeft = cfg.hints < 0 ? Infinity : cfg.hints - hints;

  if (phase === 'review') {
    const mv = past && finishedBefore && !moves.length ? past.moves : moves;
    const c = past && finishedBefore && !moves.length ? past.playerColor : color;
    const id = gameId ?? past?.id;
    const saveRep = (r: GameReport) => {
      if (id) updateGame(id, { diagnostics: r });
      if (me && !isTeacher) {
        // Pontos fracos: contam as 8 partidas mais recentes, para acompanhar a evolução.
        const t = new Map<string, number>();
        [r, ...games.filter((g) => g.id !== id).slice(0, 7).map((g) => g.diagnostics)].forEach((x) => x?.blunders?.forEach((b: { category: string }) => t.set(b.category, (t.get(b.category) ?? 0) + 1)));
        updateStudent(me.id, { weaknesses: [...t].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k) });
      }
    };
    return (
      <Shell {...p}>
        <GameReview moves={mv} startFen={cfg.startFen ?? past?.startFen} side={c} report={id ? (games.find((g) => g.id === id)?.diagnostics as GameReport) : null} onReport={saveRep} names={{ w: c === 'w' ? (me?.name ?? 'Você') : name, b: c === 'w' ? name : (me?.name ?? 'Você') }} />
      </Shell>
    );
  }

  if (phase === 'intro') {
    const ops = OPENINGS.filter((o) => cfg.openings.includes(o.id)).map((o) => o.name);
    const helps = [cfg.undo && (cfg.undo < 0 ? 'Voltar lances à vontade' : `Voltar ${plural(cfg.undo, 'lance', 'lances')}`), cfg.hints && (cfg.hints < 0 ? 'Dicas à vontade' : plural(cfg.hints, 'dica', 'dicas')), cfg.blunderGuard && 'Aviso antes de um erro grave', cfg.evalBar && 'Barra de avaliação'].filter(Boolean) as string[];
    return (
      <Shell {...p}>
        <div className="relative grid overflow-hidden rounded-3xl bg-ink text-white md:grid-cols-2">
          <div className="floor" aria-hidden="true" />
          <div className="relative h-[300px] md:h-[480px]"><Live subject={robotSubject(who)} cue={cue} className="absolute inset-y-0 left-[36%] right-0" label={`Robô ${name}`} /></div>
          <div className="relative flex flex-col justify-center gap-4 p-6 md:p-9">
            <div><p className="text-white/70">Seu adversário</p><h2 className="text-4xl font-semibold leading-tight">{name}</h2><p className="mt-1 text-white/85">{who.bio}</p></div>
            {p.content.description && <p className="text-white/85">{p.content.description}</p>}
            <ul className="space-y-2 text-[15px]">
              <li className="flex gap-2.5"><Target className="mt-0.5 size-5 shrink-0 text-gold" /><b className="font-semibold">{goalText(cfg)}</b></li>
              <li className="flex gap-2.5"><span className={cx('mt-0.5 size-5 shrink-0 rounded-full border-2 border-gold', cfg.playerColor === 'w' ? 'bg-white' : cfg.playerColor === 'b' ? 'bg-ink' : 'bg-gradient-to-r from-white from-50% to-ink to-50%')} />{cfg.playerColor === 'random' ? 'Cor sorteada' : `Você joga de ${cfg.playerColor === 'w' ? 'brancas' : 'pretas'}`}{cfg.clock && `, ${cfg.clock.min} min${cfg.clock.inc ? ` + ${cfg.clock.inc} s` : ''}`}</li>
              {ops.length > 0 && <li className="flex gap-2.5"><BookOpen className="mt-0.5 size-5 shrink-0 text-gold" />Aberturas: {ops.join(', ')}</li>}
              {helps.length > 0 && <li className="flex gap-2.5"><Lightbulb className="mt-0.5 size-5 shrink-0 text-gold" />{helps.join('. ')}</li>}
            </ul>
            {cfg.goal !== 'play' && <p className="text-sm text-white/70">{cfg.attempts === 0 ? 'Pode tentar quantas vezes precisar.' : `${plural(cfg.attempts - tries, 'tentativa', 'tentativas')}.`}</p>}
            {err && <p className="rounded-xl bg-bad px-4 py-2 text-sm">{err}</p>}
            <button className="btn btn-gold min-h-14 text-lg" onClick={() => { sounds.unlock(); begin(stored.current?.moves.length ? stored.current : undefined); stored.current = undefined; }}><Play className="size-5 fill-current" />{stored.current?.moves.length ? 'Continuar partida' : 'Começar'}</button>
          </div>
        </div>
      </Shell>
    );
  }

  const goalNow = cfg.goal !== 'play' && <span className="chip bg-[#e7edfd] text-court2"><Target className="size-3.5" />{goalText(cfg)}</span>;
  const strip = (mine: boolean) => {
    const c = mine ? color : color === 'w' ? 'b' : 'w';
    return (
      <div className="flex min-h-12 items-center gap-2.5 py-1">
        {mine ? (me ? <Face student={me} size={38} /> : <span className="grid size-[38px] place-items-center rounded-full bg-court font-semibold text-white">P</span>) : <BotFace persona={who} size={38} />}
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-tight">{mine ? (me?.name ?? 'Professor') : name}</p>
          {!mine && <p className="truncate text-[13px] leading-tight text-mute">{think ? 'Pensando…' : say}</p>}{mine && <Captures fen={fen} start={cfg.startFen} side={c} />}</div>
        {times && <span className={cx('rounded-lg px-3 py-1 text-lg font-semibold tabular-nums', phase === 'play' && turn === c ? (times[c] < 20000 ? 'bg-bad text-white' : 'bg-ink text-white') : 'bg-wash text-mute')}>{clock(times[c])}</span>}
      </div>
    );
  };
  return (
    <Shell {...p} right={<span className="hidden sm:block">{goalNow}</span>}>
      <div className="play">
        <div className="boardbox">
          {strip(false)}
          {cfg.evalBar && <div className="mb-1.5"><EvalBar cp={ev?.cp ?? 0} mate={ev?.mate ?? null} flip={color === 'b'} /></div>}
          <Board fen={shown} orientation={color} movable={phase === 'play' && !guard && !off ? color : null} premove={phase === 'play'} onMove={onMove} lastMove={shownLast} arrows={hint ? [[hint[0], hint[1], 'g']] : undefined} />
          {strip(true)}
        </div>
        <div className="flex flex-col gap-3">
          {desktop && <div className="relative h-56 overflow-hidden rounded-2xl bg-ink"><div className="floor" aria-hidden="true" /><Live subject={robotSubject(who)} emote={think && moves.length > 10 ? 'think' : 'idle'} cue={cue} className="absolute inset-y-0 left-[36%] right-0" label={`Robô ${name}`} /><p key={say} className="pop absolute left-4 top-4 max-w-[42%] rounded-2xl rounded-bl-sm bg-white px-3.5 py-2 text-sm font-medium">{say}</p></div>}
          {cfg.goal !== 'play' && <div className="sm:hidden">{goalNow}</div>}
          {phase === 'over' && res && (
            <div className={cx('rounded-2xl p-5', res.goal && res.out !== 'loss' ? 'bg-okbg' : 'bg-wash')} aria-live="polite">
              <p className="text-xl font-semibold leading-snug">{res.text}</p>
              {cfg.goal !== 'play' && <p className="mt-1">{res.goal ? 'Objetivo cumprido.' : `O objetivo era: ${goalText(cfg).toLowerCase()}.`}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {moves.length >= 4 && <button className="btn btn-main" onClick={() => setPhase('review')}>Ver análise</button>}
                {(p.free || !p.assignment || (cfg.goal !== 'play' && !res.goal && (cfg.attempts === 0 || tries < cfg.attempts))) && <button className="btn btn-line" onClick={() => begin()}><RotateCcw className="size-4" />Jogar de novo</button>}
                <button className="btn btn-ghost" onClick={p.onExit}>Sair</button>
              </div>
            </div>
          )}
          {guard && (guard.checking ? <p className="flex items-center gap-2 rounded-2xl bg-wash p-4 text-sm font-medium"><Loader2 className="size-4 animate-spin" />Conferindo o seu lance…</p> : (
            <div className="rounded-2xl bg-warnbg p-5" role="alert"><p className="flex items-center gap-2 text-lg font-semibold"><AlertTriangle className="size-5 text-warn" />Tem certeza de <San san={guard.m.san} />?</p><p className="mt-1 text-sm">Olhe de novo: o que o adversário pode fazer depois desse lance?</p>
              <div className="mt-3 flex gap-2"><button className="btn btn-main" onClick={() => setGuard(null)}>Vou pensar melhor</button><button className="btn btn-ghost" onClick={() => commit(guard.m, true)}>Jogar assim mesmo</button></div></div>
          ))}
          {off && <div className="rounded-2xl bg-warnbg p-5" role="alert"><p className="text-lg font-semibold">Este lance sai da linha que estamos treinando</p><p className="mt-1 text-sm">A linha segue com {off.want.length > 1 ? 'um destes' : 'este lance'}: {[...new Set(off.want)].map((w) => fmtSan(w, getPrefs().notation)).join(' ou ')}.</p><div className="mt-3 flex gap-2"><button className="btn btn-main" onClick={() => setOff(null)}>Voltar o lance</button><button className="btn btn-ghost" onClick={() => commit(off.m, true)}>Continuar assim</button></div></div>}
          {err && <div className="flex items-center justify-between gap-3 rounded-2xl bg-badbg p-4 text-sm">{err}<button className="btn btn-line btn-sm" onClick={() => setRetry(retry + 1)}>Tentar de novo</button></div>}
          <MoveList doc={doc} tree={tree} cur={tree.main[tree.main.length - 1] ?? ''} onGo={() => undefined} className="panel max-h-40 min-h-16 p-2 md:max-h-52" />
          {phase === 'play' && (
            <div className="flex flex-wrap gap-2">
              {cfg.undo !== 0 && <button className="btn btn-line flex-1" onClick={doUndo} disabled={!moves.length || undoLeft <= 0 || (turn !== color && moves.length < 1) || (turn === color && moves.length < 2)}><Undo2 className="size-4" />Voltar{Number.isFinite(undoLeft) && ` (${undoLeft})`}</button>}
              {cfg.hints !== 0 && <button className="btn btn-line flex-1" onClick={doHint} disabled={turn !== color || hintLeft <= 0 || !!hint}><Lightbulb className="size-4" />Dica{Number.isFinite(hintLeft) && ` (${hintLeft})`}</button>}
              {sure ? <span className="flex flex-1 gap-2"><button className="btn btn-bad flex-1" onClick={() => end('loss', 'resign', 'Você desistiu desta partida.')}>Desistir</button><button className="btn btn-ghost" onClick={() => setSure(false)}>Não</button></span> : <button className="btn btn-ghost flex-1" onClick={() => setSure(true)}><Flag className="size-4" />Desistir</button>}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

/** Vantagem de material, em pontos. */
function Captures({ fen, side }: { fen: string; start?: string; side: Side }) {
  const v: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  let d = 0;
  for (const ch of fen.split(' ')[0]) if (v[ch.toLowerCase()]) d += (ch === ch.toUpperCase()) === (side === 'w') ? v[ch.toLowerCase()] : -v[ch.toLowerCase()];
  return <p className="text-[13px] leading-tight text-mute">{d > 0 ? `Vantagem de ${d} no material` : d < 0 ? `${-d} atrás no material` : 'Material igual'}</p>;
}
export { GOALS, STYLES };
