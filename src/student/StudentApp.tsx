import { useEffect, useMemo, useState } from 'react';
import { Award, Bot, Brain, CalendarDays, ChevronRight, Crosshair, Dumbbell, Eye, FlagTriangleRight, Flame, FlaskConical, Grid3X3, History as HistoryIcon, Home, Layers, Lock, LogOut, MessageSquareQuote, Mountain, Play, Settings2, Shirt, Swords, Target, Timer, X, Zap } from 'lucide-react';
import { useApp } from '../lib/app';
import { ACHIEVEMENTS, daysBetween, liveStreak, rankProgress } from '../lib/progress';
import type { Assignment, BotConfig, ContentItem, PuzzleItem } from '../types';
import { coverFen, summary, typeMeta } from '../activities/registry';
import { Player } from '../activities/Player';
import { MiniBoard, Board } from '../board/Board';
import { Lab } from '../board/Lab';
import { Face, Live, BotFace, studentSubject } from '../avatar/Figure';
import type { Emote } from '../avatar/figure';
import { EMOTES } from '../avatar/catalog';
import { Bar, Empty, Modal, Seg, cx, fmtDate, plural } from '../ui/kit';
import { PrefsPanel } from '../ui/Prefs';
import { Coin, RewardOverlay, Streak } from './bits';
import { Studio } from './Studio';
import { BotPlayer, freeKey, studentLevel } from '../activities/BotMatch';
import type { Saved } from '../activities/BotMatch';
import { toast } from '../ui/toast';
import { DEFAULT_BOT, PERSONAS, botName, persona } from '../lib/bot';
import { PRESETS } from '../lib/positions';
import { BANK, THEMES } from '../data/puzzles';
import { PuzzlePlayer, usePuzzle } from '../activities/Puzzle';
import { CoordsPlayer, MemoryPlayer, VisionPlayer } from '../activities/Mini';
import { GameReview } from '../activities/Review';
import { puzzlesFromGame } from '../lib/analysis';
import { openingName } from '../lib/openings';
import { ls } from '../lib/prefs';
import { ShellCtx } from '../activities/Shell';

type Tab = 'home' | 'train' | 'history' | 'me';
const NAV: { id: Tab; name: string; I: typeof Home }[] = [{ id: 'home', name: 'Início', I: Home }, { id: 'train', name: 'Treinar', I: Dumbbell }, { id: 'history', name: 'Histórico', I: HistoryIcon }, { id: 'me', name: 'Meu boneco', I: Shirt }];
type Open = { content: ContentItem; a?: Assignment } | null;
const fake = (type: string, title: string, data: any, description = ''): ContentItem => ({ id: `free-${type}`, type, title, description, difficulty: 1, xpReward: 0, data });

export function StudentApp() {
  const { me, assignments, contents, settings, logout, isTeacher, reward, patchSub } = useApp();
  const [tab, setTab] = useState<Tab>('home');
  const [open, setOpen] = useState<Open>(null);
  const [prefs, setPrefs] = useState(false);
  const [auto, setAuto] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, open]);
  if (!me) return null;
  const mine = assignments.filter((a) => a.studentId === me.id);
  const start = (a: Assignment) => {
    const content = contents.find((c) => c.id === a.contentId);
    if (!content) return;
    if (a.sub.feedback && !a.sub.feedbackSeen) patchSub(a.id, { feedbackSeen: true });
    setOpen({ content, a });
  };
  const live = open?.a ? assignments.find((x) => x.id === open.a!.id) ?? open.a : undefined;
  const body = open ? (
    <><Player key={open.a?.id ?? open.content.id} content={open.content} assignment={live} onExit={() => setOpen(null)} />
      <RewardOverlay onDone={() => open.content.type !== 'bot_match' && setOpen(null)} /></>
  ) : (
    <>
      {tab === 'home' && <HomeTab mine={mine} onStart={start} onTab={setTab} />}
      {tab === 'train' && <Train auto={auto} onAuto={() => setAuto(false)} />}
      {tab === 'history' && <HistoryTab mine={mine} onOpen={start} onResume={() => { setAuto(true); setTab('train'); }} />}
      {tab === 'me' && <MeTab mine={mine} />}
      {reward && <RewardOverlay onDone={() => undefined} />}
    </>
  );
  void settings;
  return (
    <div className="min-h-full pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-40 bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-2 px-3 sm:px-5">
          <button className="flex items-center gap-2 font-semibold" onClick={() => { setOpen(null); setTab('home'); }}><Knight /><span className="hidden sm:inline">AL Chess Academy</span></button>
          <nav className="mx-auto hidden gap-1 md:flex" aria-label="Principal">{NAV.map((n) => <button key={n.id} aria-current={!open && tab === n.id ? 'page' : undefined} onClick={() => { setOpen(null); setTab(n.id); }} className={cx('flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold', !open && tab === n.id ? 'bg-white text-ink' : 'text-white/80 hover:bg-white/10')}><n.I className="size-4" />{n.name}</button>)}</nav>
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <Streak n={liveStreak(me)} /><span className="flex items-center gap-1.5 font-semibold"><Coin />{me.avatar.coins.toLocaleString('pt-BR')}</span>
            <button className="btn-icon grid size-10 place-items-center rounded-lg hover:bg-white/10" aria-label="Ajustes do tabuleiro" onClick={() => setPrefs(true)}><Settings2 className="size-5" /></button>
            {!isTeacher && <button className="grid size-10 place-items-center rounded-lg hover:bg-white/10" aria-label="Sair da conta" onClick={logout}><LogOut className="size-5" /></button>}
          </div>
        </div>
      </header>
      <main>{body}</main>
      {!open && <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Principal">{NAV.map((n) => <button key={n.id} aria-current={tab === n.id ? 'page' : undefined} onClick={() => setTab(n.id)} className={cx('flex min-h-16 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold', tab === n.id ? 'text-court' : 'text-mute')}><n.I className="size-[22px]" strokeWidth={tab === n.id ? 2.5 : 2} />{n.name}</button>)}</nav>}
      {prefs && <Modal wide title="Tabuleiro e sons" onClose={() => setPrefs(false)}><PrefsPanel /></Modal>}
    </div>
  );
}
export const Knight = ({ size = 26 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#f5b82e" /><path d="M9 26h15c0-9-2-16-9-18l-1-3-2 3c-3 2-5 6-6 9l2 2 3-1.500c1.500 0 3-.5 3.500-1.500 0 4-5 5-5.500 10z" fill="#16213f" /></svg>;

/* ------------------------------------------------------------------ */
/* Início                                                               */
/* ------------------------------------------------------------------ */
export function dueInfo(due?: string): { text: string; tone: string } | null {
  if (!due) return null;
  const d = -daysBetween(due);
  return d < 0 ? { text: `Atrasada ${plural(-d, 'dia', 'dias')}`, tone: 'bg-badbg text-bad' } : d === 0 ? { text: 'Para hoje', tone: 'bg-warnbg text-warn' } : d === 1 ? { text: 'Para amanhã', tone: 'bg-warnbg text-warn' } : { text: `Até ${fmtDate(due)}`, tone: 'bg-wash text-mute' };
}
function HomeTab({ mine, onStart, onTab }: { mine: Assignment[]; onStart: (a: Assignment) => void; onTab: (t: Tab) => void }) {
  const { me, contents, paths, settings } = useApp();
  const [cue, setCue] = useState<{ e: Emote; n: number } | null>(null);
  const s = me!;
  const get = (a: Assignment) => contents.find((c) => c.id === a.contentId);
  const pend = mine.filter((a) => a.status === 'pending' && get(a));
  const news = mine.filter((a) => a.sub.feedback && !a.sub.feedbackSeen && get(a));
  const prog = rankProgress(s.xp);
  // Dentro de uma trilha em sequência, só a primeira pendente fica aberta.
  const locked = new Set<string>();
  const byPath = new Map<string, Assignment[]>();
  mine.filter((a) => a.sub.pathId).forEach((a) => byPath.set(a.sub.pathId!, [...(byPath.get(a.sub.pathId!) ?? []), a]));
  byPath.forEach((l, id) => {
    l.sort((a, b) => (a.sub.seq ?? 0) - (b.sub.seq ?? 0));
    if (paths.find((p) => p.id === id)?.sequential !== false) { const f = l.findIndex((a) => a.status === 'pending'); l.forEach((a, i) => { if (f >= 0 && i > f && a.status === 'pending') locked.add(a.id); }); }
  });
  const loose = pend.filter((a) => !a.sub.pathId).sort((a, b) => (a.sub.due ?? '9').localeCompare(b.sub.due ?? '9') || (a.assignedAt ?? '').localeCompare(b.assignedAt ?? ''));
  const next = loose[0] ?? pend.find((a) => !locked.has(a.id));
  const nc = next && get(next);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const doneOn = (d: Date) => mine.some((a) => a.completedAt && new Date(a.completedAt).toDateString() === d.toDateString());
  const gestures = EMOTES.filter((e) => !e.cost || s.avatar.emotes.includes(e.id));
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="floor" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1120px] px-4 sm:px-5 md:min-h-[430px] md:grid-cols-[1.1fr_1fr] md:items-center">
          <div className="order-2 pb-7 md:order-1 md:py-10">
            <h1 className="text-3xl font-semibold leading-tight md:text-[44px]">Oi, {s.name.split(' ')[0]}!</h1>
            <p className="mt-1 text-white/80">{prog.rank.name}{prog.next && `. Faltam ${prog.left} XP para ${prog.next.name}.`}</p>
            <Bar pct={prog.pct} color="#f5b82e" className="mt-3 max-w-sm !bg-white/15" />
            <div className="mt-5 flex gap-1.5" aria-label="Seus últimos 7 dias">{days.map((d, i) => { const ok = doneOn(d); return <span key={i} className="flex w-9 flex-col items-center gap-1 text-[12px] text-white/70"><span className={cx('grid size-8 place-items-center rounded-full', ok ? 'bg-gold text-ink' : i === 6 ? 'outline-2 outline-dashed -outline-offset-2 outline-white/50' : 'bg-white/10')}>{ok && <Flame className="size-4 fill-ink" />}</span>{'DSTQQSS'[d.getDay()]}</span>; })}</div>
            {next && nc ? (
              <button className="mt-6 flex w-full max-w-md items-center gap-4 rounded-2xl bg-court p-4 text-left transition-colors hover:bg-court2" onClick={() => onStart(next)}>
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-court"><Play className="ml-0.5 size-6 fill-current" /></span>
                <span className="min-w-0"><span className="block text-sm text-white/80">{next.sub.progress ? 'Continue de onde parou' : 'Próxima atividade'}</span><span className="block truncate text-lg font-semibold">{nc.title}</span></span>
              </button>
            ) : <button className="btn btn-gold mt-6 min-h-12" onClick={() => onTab('train')}><Dumbbell className="size-5" />Tudo feito! Que tal treinar?</button>}
          </div>
          <div className="relative order-1 h-[270px] md:order-2 md:h-[430px]">
            <Live subject={studentSubject(s.avatar)} cue={cue} className="absolute inset-0" label="Seu boneco" />
            <button className="absolute bottom-3 right-0 btn btn-sm bg-white/12 text-white hover:bg-white/20" onClick={() => { const g = gestures[Math.floor(Math.random() * gestures.length)]; setCue({ e: g.id as Emote, n: Date.now() }); }}>Fazer um gesto</button>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-[1120px] space-y-9 px-4 py-7 sm:px-5">
        {news.length > 0 && <section className="space-y-2">{news.map((a) => <button key={a.id} onClick={() => onStart(a)} className="flex w-full items-center gap-3 rounded-2xl bg-okbg p-4 text-left"><MessageSquareQuote className="size-6 shrink-0 text-ok" /><span className="min-w-0 flex-1"><b className="block">O professor respondeu</b><span className="block truncate text-sm">{get(a)!.title}</span></span><ChevronRight className="size-5" /></button>)}</section>}
        {loose.length > 0 && <section><h2 className="mb-3 text-xl font-semibold">Para fazer</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{loose.map((a) => <TaskCard key={a.id} a={a} c={get(a)!} onClick={() => onStart(a)} />)}</div></section>}
        {[...byPath].filter(([, l]) => l.some((a) => a.status === 'pending')).map(([id, l]) => {
          const p = paths.find((x) => x.id === id);
          const dn = l.filter((a) => a.status === 'completed').length;
          return (
            <section key={id}>
              <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">{p?.title ?? 'Trilha'}</h2>{p?.description && <p className="text-sm text-mute">{p.description}</p>}</div><span className="shrink-0 text-sm font-medium text-mute">{dn} de {l.length}</span></div>
              <ol className="relative space-y-2 before:absolute before:bottom-6 before:left-[23px] before:top-6 before:w-1 before:rounded before:bg-line">
                {l.map((a) => { const c = get(a); if (!c) return null; const m = typeMeta(c.type); const ok = a.status === 'completed'; const lk = locked.has(a.id); return (
                  <li key={a.id} className="relative"><button disabled={lk} onClick={() => onStart(a)} className={cx('flex w-full items-center gap-4 rounded-2xl py-2 pr-4 text-left', !ok && !lk && 'bg-[#eef2fe]')}>
                    <span className="relative grid size-12 shrink-0 place-items-center rounded-full border-4 border-white" style={{ background: ok ? '#1e8a53' : lk ? '#dfe3ee' : m.color, color: lk ? '#5d6785' : '#fff' }}>{lk ? <Lock className="size-4" /> : <m.icon className="size-5" />}</span>
                    <span className="min-w-0 flex-1"><b className={cx('block truncate font-semibold', lk && 'text-mute')}>{c.title}</b><span className="block truncate text-sm text-mute">{ok ? `Feita, nota ${a.score ?? 100}` : lk ? 'Termine a anterior para liberar' : m.kid}</span></span>{!lk && !ok && <span className="btn btn-main btn-sm">Começar</span>}
                  </button></li>); })}
              </ol>
            </section>
          );
        })}
        {!pend.length && <Empty icon={<Award className="size-7" />} title="Nenhuma atividade pendente" text="Quando o professor mandar algo novo, aparece aqui." >{settings.freeTraining && <button className="btn btn-main" onClick={() => onTab('train')}>Ir treinar</button>}</Empty>}
      </div>
    </>
  );
}
export function TaskCard({ a, c, onClick }: { a: Assignment; c: ContentItem; onClick: () => void }) {
  const m = typeMeta(c.type);
  const fen = coverFen(c);
  const due = dueInfo(a.sub.due);
  return (
    <button onClick={onClick} className="group flex gap-4 rounded-2xl border border-line p-3 text-left transition-colors hover:border-court">
      <span className="relative w-[92px] shrink-0 self-start">{fen ? <MiniBoard fen={fen} className="!rounded-xl" /> : <span className="grid aspect-square w-full place-items-center rounded-xl" style={{ background: m.bg, color: m.color }}><m.icon className="size-9" /></span>}{fen && <span className="absolute -bottom-1.5 -right-1.5 grid size-9 place-items-center rounded-full border-[3px] border-white text-white" style={{ background: m.color }}><m.icon className="size-4" /></span>}</span>
      <span className="flex min-w-0 flex-1 flex-col"><span className="text-[13px] font-medium" style={{ color: m.color }}>{m.kid}</span><b className="line-clamp-2 font-semibold leading-snug">{c.title}</b><span className="mt-0.5 line-clamp-1 text-[13px] text-mute">{summary(c)}</span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">{due && <span className={cx('chip', due.tone)}><CalendarDays className="size-3.5" />{due.text}</span>}{a.sub.progress && <span className="chip bg-warnbg text-warn">Em andamento</span>}<span className="chip bg-wash text-ink2"><Coin size={14} />{c.xpReward}</span></span></span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Treinar                                                              */
/* ------------------------------------------------------------------ */
type Mode = null | 'bot' | 'rush' | 'tactics' | 'coords' | 'memory' | 'vision' | 'mistakes' | 'lab';
function Train({ auto, onAuto }: { auto: boolean; onAuto: () => void }) {
  const { me, games, settings, practice, clearReward } = useApp();
  const [mode, setMode] = useState<Mode>(null);
  const [bot, setBot] = useState<BotConfig | null>(null);
  const [resume, setResume] = useState<Saved | undefined>();
  const [setup, setSetup] = useState(false);
  const [theme, setTheme] = useState<string | null>(null);
  const s = me!;
  const mistakes = useMemo<PuzzleItem[]>(() => games.filter((g) => g.studentId === s.id && g.diagnostics?.v === 2).slice(0, 12).flatMap((g) => puzzlesFromGame(g.moves, g.startFen, g.diagnostics, g.playerColor)).slice(0, 12), [games, s.id]);
  const saved = useMemo(() => { try { return JSON.parse(ls.get(freeKey(s.id)) ?? 'null') as { cfg: BotConfig; saved: Saved } | null; } catch { return null; } }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto && saved) { setBot(saved.cfg); setResume(saved.saved); setMode('bot'); } onAuto(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const exit = () => { if (mode === 'bot' && ls.get(freeKey(s.id))) toast('Partida pausada. Continue em Treinar ou no Histórico.'); clearReward(); setMode(null); setBot(null); setResume(undefined); setTheme(null); };
  const st = s.avatar.stats ?? {};
  if (mode === 'bot' && bot) return <BotPlayer content={fake('bot_match', 'Partida livre', {})} free={bot} resume={resume} onExit={exit} />;
  if (mode === 'rush') return <Rush onExit={exit} />;
  if (mode === 'coords') return <><CoordsPlayer content={fake('coords', 'Caça às casas', { seconds: 60, goal: 15, side: 'random' })} onExit={exit} onScore={(n) => practice('coords', n, Math.min(15, n))} /><RewardOverlay onDone={exit} /></>;
  if (mode === 'memory') return <><MemoryPlayer content={fake('memory', 'Memória', { rounds: 3, pieces: 4 + Math.min(6, s.levelRank), seconds: 8 })} onExit={exit} /><RewardOverlay onDone={exit} /></>;
  if (mode === 'vision') return <><VisionPlayer content={fake('vision', 'Olho de águia', { mode: 'captures', items: [...BANK].filter((b) => b[3] >= 2).sort(() => Math.random() - 0.5).slice(0, 5).map((b) => ({ fen: b[0] })) })} onExit={exit} /><RewardOverlay onDone={exit} /></>;
  if (mode === 'lab') return <div className="mx-auto max-w-[1120px] px-3 py-4 sm:px-5"><button className="btn btn-ghost mb-2" onClick={exit}><X className="size-4" />Fechar</button><Lab onPlay={settings.freeBot ? (fen) => { setBot({ ...DEFAULT_BOT, startFen: fen, playerColor: fen.split(' ')[1] as 'w', undo: -1, hints: -1 }); setMode('bot'); } : undefined} /></div>;
  if (mode === 'mistakes') return <><PuzzlePlayer content={fake('puzzle', 'Meus erros', { items: mistakes }, 'Estas posições vieram das suas partidas. Ache o lance que faltou.')} onExit={exit} /><RewardOverlay onDone={exit} /></>;
  if (mode === 'tactics' && theme) return <><PuzzlePlayer key={theme} content={fake('puzzle', theme, { items: [...BANK].filter((b) => b[2] === theme).sort(() => Math.random() - 0.5).slice(0, 8).map((b) => ({ fen: b[0], solutionMoves: b[1].split(' ') })) })} onExit={exit} /><RewardOverlay onDone={exit} /></>;
  const Tile = ({ I, t, d, on, best, color }: { I: typeof Bot; t: string; d: string; on: () => void; best?: string; color: string }) => <button onClick={on} className="flex items-center gap-4 rounded-2xl border border-line p-4 text-left hover:border-court"><span className="grid size-14 shrink-0 place-items-center rounded-2xl text-white" style={{ background: color }}><I className="size-7" /></span><span className="min-w-0"><b className="block font-semibold">{t}</b><span className="block text-sm leading-snug text-mute">{d}</span>{best && <span className="mt-0.5 block text-[13px] font-semibold text-court2">{best}</span>}</span></button>;
  return (
    <div className="mx-auto max-w-[1120px] space-y-9 px-4 py-7 sm:px-5">
      {settings.freeBot && (
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-2xl font-semibold">Jogue contra um robô</h1><p className="text-sm text-mute">Sua força estimada: {studentLevel(s)}</p></div>{saved && <button className="btn btn-gold" onClick={() => { setBot(saved.cfg); setResume(saved.saved); setMode('bot'); }}><Play className="size-4 fill-current" />Continuar contra {botName(saved.cfg)}</button>}</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {PERSONAS.map((p) => { const off = p.elo > settings.maxFreeElo; return <button key={p.id} disabled={off} onClick={() => { setBot({ ...DEFAULT_BOT, persona: p.id, elo: p.elo, style: p.style, undo: p.elo < 1300 ? -1 : 0, hints: 3 }); setSetup(true); }} className="flex flex-col items-center rounded-2xl p-2 text-center hover:bg-wash disabled:opacity-40"><BotFace persona={p} size={76} /><b className="mt-1.5 text-sm font-semibold leading-tight">{p.name}</b><span className="text-[13px] text-mute">{off ? 'Bloqueado' : p.elo}</span></button>; })}
          </div>
        </section>
      )}
      {settings.freeTraining && (
        <section><h2 className="mb-3 text-2xl font-semibold">Treinos</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Tile I={Timer} t="Corrida de táticas" d="Três minutos, três vidas. Até onde você vai?" best={st.rush ? `Recorde: ${st.rush}` : undefined} color="#c73a3a" on={() => setMode('rush')} />
            <Tile I={Crosshair} t="Meus erros" d={mistakes.length ? `${plural(mistakes.length, 'posição', 'posições')} das suas partidas para acertar agora` : 'Jogue e analise uma partida para encher esta lista'} color="#9c2f6f" on={() => mistakes.length && setMode('mistakes')} />
            <Tile I={Grid3X3} t="Caça às casas" d="Ache as casas pelo nome em um minuto." best={st.coords ? `Recorde: ${st.coords}` : undefined} color="#47506e" on={() => setMode('coords')} />
            <Tile I={Brain} t="Memória" d="Decore a posição e monte de novo." color="#4b3fb8" on={() => setMode('memory')} />
            <Tile I={Eye} t="Olho de águia" d="Encontre todas as capturas." color="#0b7285" on={() => setMode('vision')} />
            <Tile I={FlaskConical} t="Tabuleiro de análise" d="Teste ideias com a ajuda do Stockfish." color="#1e7a4b" on={() => setMode('lab')} />
          </div>
          <h3 className="mb-2 mt-6 font-semibold">Táticas por tema</h3>
          <div className="flex flex-wrap gap-2">{THEMES.map((t) => <button key={t} className="btn btn-line" onClick={() => { setTheme(t); setMode('tactics'); }}><Target className="size-4 text-court" />{t}</button>)}</div>
        </section>
      )}
      {!settings.freeBot && !settings.freeTraining && <Empty icon={<Lock className="size-6" />} title="Treino livre desligado" text="O professor deixou só as atividades da tela inicial por enquanto." />}
      {setup && bot && (
        <Modal title={`Jogar contra ${persona(bot.persona).name}`} onClose={() => setSetup(false)} footer={<button className="btn btn-main min-h-12 w-full text-base" onClick={() => { setSetup(false); setMode('bot'); }}>Jogar</button>}>
          <div className="space-y-4">
            <div className="flex items-center gap-4"><BotFace persona={persona(bot.persona)} size={84} /><p>{persona(bot.persona).bio}</p></div>
            <div><p className="label">Sua cor</p><Seg className="w-full" label="Cor" value={bot.playerColor} onChange={(playerColor) => setBot({ ...bot, playerColor })} options={[{ id: 'w', label: 'Brancas' }, { id: 'random', label: 'Sortear' }, { id: 'b', label: 'Pretas' }]} /></div>
            <div><p className="label">Tempo</p><Seg className="w-full" label="Tempo" value={bot.clock ? `${bot.clock.min}+${bot.clock.inc}` : '0'} onChange={(v) => { const [m, i] = v.split('+').map(Number); setBot({ ...bot, clock: m ? { min: m, inc: i ?? 0 } : null }); }} options={[{ id: '0', label: 'Livre' }, { id: '5+3', label: '5+3' }, { id: '10+5', label: '10+5' }, { id: '15+10', label: '15+10' }]} /></div>
            <label className="block"><span className="label">Começar de</span><select className="field" value={bot.startFen ?? ''} onChange={(e) => setBot({ ...bot, startFen: e.target.value || undefined, playerColor: e.target.value ? (e.target.value.split(' ')[1] as 'w') : bot.playerColor })}><option value="">Posição inicial</option>{[...new Set(PRESETS.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{PRESETS.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.fen}>{x.name}</option>)}</optgroup>)}</select></label>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Rush({ onExit }: { onExit: () => void }) {
  const { practice, me } = useApp();
  const pool = useMemo(() => { const g = [1, 2, 3, 4].map((d) => BANK.filter((b) => b[3] === d).sort(() => Math.random() - 0.5)); return [...g[0].slice(0, 10), ...g[1].slice(0, 22), ...g[2].slice(0, 25), ...g[3]]; }, []);
  const [i, setI] = useState(0);
  const [on, setOn] = useState<'ready' | 'run' | 'end'>('ready');
  const [pts, setPts] = useState(0);
  const [life, setLife] = useState(3);
  const [left, setLeft] = useState(180);
  const item = useMemo<PuzzleItem>(() => ({ fen: pool[i % pool.length][0], solutionMoves: pool[i % pool.length][1].split(' ') }), [pool, i]);
  const z = usePuzzle(item, () => { if (on === 'run') { setPts((p) => p + 1); setTimeout(() => setI((x) => x + 1), 260); } }, () => { setLife((l) => { if (l <= 1) setOn('end'); return l - 1; }); setTimeout(() => setI((x) => x + 1), 620); });
  const [best] = useState(me?.avatar.stats?.rush ?? 0);
  useEffect(() => {
    if (on !== 'run') return;
    const end = Date.now() + left * 1000;
    const t = setInterval(() => { const l = Math.ceil((end - Date.now()) / 1000); setLeft(Math.max(0, l)); if (l <= 0) setOn('end'); }, 250);
    return () => clearInterval(t);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const [won, setWon] = useState(0);
  useEffect(() => { if (on === 'end') setWon(practice('rush', pts, pts)); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ShellCtx.Provider value={{ embedded: true }}>
      <div className="mx-auto max-w-[1120px] px-3 pb-20 pt-3 sm:px-5">
        <div className="mb-3 flex items-center gap-2"><button className="btn btn-ghost btn-icon" onClick={onExit} aria-label="Sair"><X className="size-5" /></button><h1 className="flex-1 text-lg font-semibold">Corrida de táticas</h1></div>
        <div className="play">
          <div className="boardbox">{on === 'ready' ? <Board fen={item.fen} /> : <Board fen={z.fen} orientation={z.side} movable={on === 'run' && z.state === 'play' ? z.side : null} onMove={z.play} lastMove={z.last} />}</div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-around rounded-2xl bg-ink px-4 py-5 text-white">
              <span className="text-center"><b className="block text-4xl font-semibold tabular-nums">{pts}</b><span className="text-sm text-white/70">pontos</span></span>
              <span className="text-center"><b className="block text-4xl font-semibold tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><span className="text-sm text-white/70">tempo</span></span>
              <span className="text-center"><span className="flex h-10 items-center gap-1" aria-label={`${life} vidas`}>{[1, 2, 3].map((x) => <Zap key={x} className={cx('size-7', x <= life ? 'fill-gold text-gold' : 'text-white/25')} />)}</span><span className="text-sm text-white/70">vidas</span></span>
            </div>
            {on === 'ready' && <><p className="text-ink2">Resolva o máximo que conseguir. Errar custa uma vida, e os exercícios vão ficando mais difíceis.</p><button className="btn btn-main min-h-14 text-lg" onClick={() => setOn('run')}>Largar!</button></>}
            {on === 'run' && <p className="flex items-center gap-2 text-lg font-semibold"><span className={cx('size-5 rounded-full border-2 border-ink', z.side === 'w' ? 'bg-white' : 'bg-ink')} />{z.side === 'w' ? 'Brancas' : 'Pretas'} jogam</p>}
            {on === 'end' && <><p className="text-xl font-semibold">{pts > best ? 'Novo recorde!' : 'Fim da corrida'}</p><p className="text-mute">{won ? `Você ganhou ${plural(won, 'moeda', 'moedas')}.` : pts ? 'Você já ganhou todas as moedas de treino de hoje.' : 'Sem moedas desta vez.'} Seu recorde é {Math.max(best, pts)}.</p><button className="btn btn-main min-h-12" onClick={onExit}>Voltar aos treinos</button></>}
          </div>
        </div>
      </div>
    </ShellCtx.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Histórico                                                            */
/* ------------------------------------------------------------------ */
const RES = { win: ['Vitória', 'bg-okbg text-ok'], loss: ['Derrota', 'bg-badbg text-bad'], draw: ['Empate', 'bg-wash text-mute'] } as const;
function HistoryTab({ mine, onOpen, onResume }: { mine: Assignment[]; onOpen: (a: Assignment) => void; onResume: () => void }) {
  const { games, contents, me, updateGame } = useApp();
  const [v, setV] = useState<'tasks' | 'games'>('tasks');
  const [g, setG] = useState<string | null>(null);
  const paused = useMemo(() => { try { return JSON.parse(ls.get(freeKey(me!.id)) ?? 'null') as { cfg: BotConfig; saved: Saved } | null; } catch { return null; } }, [me]);
  const done = mine.filter((a) => a.status === 'completed').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const my = games.filter((x) => x.studentId === me!.id);
  const game = my.find((x) => x.id === g);
  if (game) { const bot = game.level?.replace(/ \(.*/, '') || 'Robô'; return <div className="mx-auto max-w-[1120px] px-3 py-4 sm:px-5"><button className="btn btn-ghost mb-2" onClick={() => setG(null)}><X className="size-4" />Fechar</button><GameReview moves={game.moves} startFen={game.startFen} side={game.playerColor} report={game.diagnostics} onReport={(r) => updateGame(game.id, { diagnostics: r })} names={{ w: game.playerColor === 'w' ? me!.name : bot, b: game.playerColor === 'w' ? bot : me!.name }} start="start" /></div>; }
  return (
    <div className="mx-auto max-w-[820px] px-4 py-7 sm:px-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Histórico</h1><Seg label="Mostrar" value={v} onChange={setV} options={[{ id: 'tasks', label: `Atividades (${done.length})` }, { id: 'games', label: `Partidas (${my.length})` }]} /></div>
      {paused && <button onClick={onResume} className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-warnbg p-4 text-left"><Play className="size-6 shrink-0 fill-current text-[#a87300]" /><span className="min-w-0 flex-1"><b className="block font-semibold">Partida em andamento contra {botName(paused.cfg)}</b><span className="block text-sm text-mute">Termine ou desista para ela entrar no histórico.</span></span><span className="font-semibold text-court2">Continuar</span></button>}
      {v === 'tasks' ? (done.length ? <ul className="divide-y divide-line">{done.map((a) => { const c = contents.find((x) => x.id === a.contentId); if (!c) return null; const m = typeMeta(c.type); return <li key={a.id}><button onClick={() => onOpen(a)} className="flex w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-wash"><span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: m.bg, color: m.color }}><m.icon className="size-5" /></span><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{c.title}</b><span className="block text-[13px] text-mute">{m.kid}, {fmtDate(a.completedAt)}</span></span>{a.sub.feedback && <MessageSquareQuote className="size-5 shrink-0 text-ok" aria-label="Com resposta do professor" />}<span className="w-10 shrink-0 text-right text-lg font-semibold tabular-nums">{a.score ?? '–'}</span></button></li>; })}</ul> : <Empty icon={<Layers className="size-6" />} title="Nada por aqui ainda" text="As atividades que você terminar aparecem nesta lista." />)
        : my.length ? <ul className="divide-y divide-line">{my.map((x) => <li key={x.id}><button onClick={() => setG(x.id)} className="flex w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-wash"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e7edfd] text-court2"><Swords className="size-5" /></span><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{x.level || 'Partida'}</b><span className="block truncate text-[13px] text-mute">{fmtDate(x.finishedAt)}, {Math.ceil(x.moves.length / 2)} lances{!x.startFen && openingName(x.moves) ? `, ${openingName(x.moves)}` : ''}</span></span>{x.diagnostics?.accuracy && <span className="hidden text-sm tabular-nums text-mute sm:block">{x.diagnostics.accuracy[x.playerColor]}%</span>}<span className={cx('chip', RES[x.result][1])}>{RES[x.result][0]}</span></button></li>)}</ul> : <Empty icon={<Swords className="size-6" />} title="Nenhuma partida ainda" text="Jogue contra um robô para ver a análise aqui." />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Meu boneco                                                           */
/* ------------------------------------------------------------------ */
const AI: Record<string, typeof Award> = { flag: FlagTriangleRight, layers: Layers, mountain: Mountain, zap: Zap, flame: Flame, calendar: CalendarDays, bot: Bot, swords: Swords, target: Target, message: MessageSquareQuote, timer: Timer, shirt: Shirt };
function MeTab({ mine }: { mine: Assignment[] }) {
  const { me, games, contents } = useApp();
  const [v, setV] = useState<'studio' | 'wins'>('studio');
  const ctx = { student: me!, done: mine.filter((a) => a.status === 'completed'), games: games.filter((g) => g.studentId === me!.id), type: (id: string) => contents.find((c) => c.id === id)?.type };
  return (
    <div className="mx-auto max-w-[1120px] md:px-5 md:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-0"><span className="flex items-center gap-3"><Face student={me!} size={48} /><span><b className="block font-semibold leading-tight">{me!.name}</b><span className="text-sm text-mute">{me!.rankName}, {me!.xp} XP</span></span></span><Seg label="Mostrar" value={v} onChange={setV} options={[{ id: 'studio', label: 'Vestiário' }, { id: 'wins', label: 'Conquistas' }]} /></div>
      {v === 'studio' ? <Studio /> : (
        <div className="grid grid-cols-2 gap-3 px-4 pb-8 sm:grid-cols-3 md:px-0 lg:grid-cols-4">{ACHIEVEMENTS.map((x) => { const h = x.have(ctx); const ok = h >= x.need; const I = AI[x.icon] ?? Award; return <div key={x.id} className={cx('flex flex-col items-center rounded-2xl p-4 text-center', ok ? 'bg-[#fff6dd]' : 'bg-wash')}><span className={cx('grid size-16 place-items-center rounded-full', ok ? 'bg-gold text-ink' : 'bg-[#dfe3ee] text-mute')}><I className="size-7" /></span><b className="mt-2 font-semibold leading-tight">{x.title}</b><span className="text-[13px] text-mute">{x.about}</span>{!ok && <><Bar pct={(h / x.need) * 100} className="mt-2 w-full" /><span className="mt-1 text-[13px] tabular-nums text-mute">{Math.min(h, x.need)} de {x.need}</span></>}</div>; })}</div>
      )}
    </div>
  );
}
