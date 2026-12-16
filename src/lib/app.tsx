import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Assignment, AvatarData, ClassDoc, ContentItem, GameDoc, GameRecord, PathDoc, SchoolSettings, Side, Student, Submission } from '../types';
import { backend } from './db';
import type { Backend, Session } from './db';
import { ls } from './prefs';
import { nextStreak, normalizeAvatar, rankFor, today } from './progress';
import { toast } from '../ui/toast';
import { sounds } from './audio';

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const json = (v: any) => {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return null; }
};

/* ---------- conversão banco <-> app ---------- */
const toStudent = (s: any): Student => {
  const xp = s.xp ?? 0;
  const r = rankFor(xp);
  return {
    id: s.id, name: s.name, password: s.password ?? undefined, age: s.age ?? undefined, level: s.level ?? 'Iniciante', kidsMode: s.kids_mode ?? true,
    avatar: normalizeAvatar(s.avatar, xp), rating: s.rating ?? 800, streak: s.streak ?? 0, maxStreak: s.max_streak ?? 0, xp,
    levelRank: r.level, rankName: r.name, lastActiveDate: s.last_active_date ?? undefined, enrolledSince: s.enrolled_since ?? undefined,
    notes: s.notes ?? undefined, weaknesses: Array.isArray(s.weaknesses) ? s.weaknesses : [],
  };
};
const toContent = (c: any): ContentItem => ({
  id: c.id, type: c.type, title: c.title ?? '', description: c.description ?? '', difficulty: Number(c.difficulty) || 1, category: c.category ?? undefined,
  tags: c.tags ?? [], xpReward: c.xp_reward ?? 50, author: c.author ?? undefined, data: json(c.data) ?? {}, createdAt: c.created_at ?? undefined,
});
const fromContent = (c: ContentItem) => ({
  id: c.id, type: c.type, title: c.title, description: c.description, difficulty: c.difficulty, category: c.category ?? null, tags: c.tags ?? [],
  xp_reward: c.xpReward, author: c.author ?? null, data: c.data, created_at: c.createdAt,
});
const toSub = (raw: any): Submission => {
  const r = json(raw);
  if (r?.v === 2) return r;
  const comments: Submission['comments'] = {};
  if (r && typeof r === 'object') for (const [k, t] of Object.entries(r)) if (typeof t === 'string') comments[k] = { text: t };
  return { v: 2, ...(Object.keys(comments).length ? { comments } : {}) };
};
const toAssignment = (a: any): Assignment => ({
  id: a.id, studentId: a.student_id, contentId: a.content_id, assignedAt: a.assigned_at ?? a.assigned_date ?? undefined, completedAt: a.completed_at ?? undefined,
  status: a.status === 'completed' || (!a.status && a.completed) ? 'completed' : 'pending', score: a.score ?? undefined, attempts: a.attempts ?? 0,
  timeSpentSeconds: a.time_spent_seconds ?? 0, firstTrySuccess: a.first_try_success ?? undefined, sub: toSub(a.student_comments),
});
const toGame = (g: any): GameRecord => ({
  id: g.id, assignmentId: g.assignment_id ?? undefined, studentId: g.student_id, contentId: g.content_id ?? undefined, level: OLD_BOTS[g.level] ?? g.level ?? undefined,
  playerColor: g.player_color, result: g.result, reason: g.reason ?? undefined, startFen: g.start_fen ?? undefined, moves: Array.isArray(g.moves) ? g.moves : [],
  diagnostics: json(g.diagnostics) ?? undefined, durationSeconds: g.duration_seconds ?? undefined, finishedAt: g.finished_at,
});

/* Nomes que a versão antiga gravava no campo "level". */
const OLD_BOTS: Record<string, string> = { beginner: 'Robô Aprendiz (1000)', intermediate: 'Robô Esperto (1600)', advanced: 'Robô avançado (2200)', master: 'Robô mestre (2600)', superhuman: 'Stockfish (3200)' };
const oldBotId = (level?: string | null) => {
  const n = Number(level?.match(/\((\d+)\)/)?.[1] ?? 1000);
  return n < 1300 ? 'beginner' : n < 1900 ? 'intermediate' : n < 2400 ? 'advanced' : n < 3000 ? 'master' : 'superhuman';
};

/* Partidas que ainda não chegaram ao banco. Ficam no aparelho até o envio dar certo. */
interface Unsent { row: any; pgn: string }
const QKEY = 'al_partidas_a_enviar';
const queue = {
  get: (): Unsent[] => { try { return JSON.parse(ls.get(QKEY) ?? '[]'); } catch { return []; } },
  set: (l: Unsent[]) => (l.length ? ls.set(QKEY, JSON.stringify(l.slice(-40))) : ls.del(QKEY)),
  add: (u: Unsent) => queue.set([...queue.get().filter((x) => x.row.id !== u.row.id), u]),
  drop: (id: string) => queue.set(queue.get().filter((x) => x.row.id !== id)),
  patch: (id: string, p: any) => queue.set(queue.get().map((x) => (x.row.id === id ? { ...x, row: { ...x.row, ...p } } : x))),
};
const offline = (e: unknown) => /fetch|network|load failed|timeout|timed out/i.test((e as Error)?.message ?? '') || !navigator.onLine;
async function sendGame(b: Backend, u: Unsent) {
  try {
    await b.insert('games', [u.row]);
  } catch (e) {
    const m = (e as Error).message;
    if (/one_per_assignment/i.test(m)) await b.insert('games', [{ ...u.row, assignment_id: null }]); // banco antigo: só uma partida por tarefa
    else if (/duplicate key/i.test(m)) { /* já tinha chegado */ }
    // Banco antigo que só aceita os valores da primeira versão.
    else if (/check constraint|enum/i.test(m)) await b.insert('games', [{ ...u.row, level: oldBotId(u.row.level), reason: ['checkmate', 'resign', 'draw'].includes(u.row.reason) ? u.row.reason : 'draw' }]);
    else throw e;
  }
  await b.insert('game_pgns', [{ game_id: u.row.id, pgn: u.pgn }]).catch((e) => console.warn('pgn', e));
  queue.drop(u.row.id);
}

export interface FinishInput { score: number; firstTry: boolean; attempts: number; seconds: number; sub?: Partial<Submission> }
export interface Reward { xp: number; coins: number; rankUp?: string; score: number }
export interface AssignOpts { due?: string; note?: string; path?: PathDoc }

interface AppState {
  ready: boolean;
  loading: boolean;
  demo: boolean;
  secure: boolean;
  session: Session | null;
  preview: string | null;
  isTeacher: boolean;
  me?: Student;
  students: Student[];
  contents: ContentItem[];
  paths: PathDoc[];
  classes: ClassDoc[];
  settings: SchoolSettings;
  assignments: Assignment[];
  games: GameRecord[];
  reward: Reward | null;
  clearReward: () => void;
  login: (n: string, p: string) => Promise<boolean>;
  logout: () => void;
  setPreview: (id: string | null) => void;
  refresh: () => Promise<void>;
  addStudent: (s: { name: string; password: string; age?: number; level: string; kidsMode: boolean; gender: 'm' | 'f'; notes?: string }) => Promise<void>;
  updateStudent: (id: string, p: Partial<Student>) => void;
  setPassword: (id: string, pw: string) => Promise<void>;
  setTeacherPassword: (o: string, n: string) => Promise<void>;
  deleteStudent: (id: string) => void;
  saveAvatar: (a: AvatarData) => void;
  saveContent: (c: Partial<ContentItem> & { type: string; title: string; data: any }) => ContentItem;
  addContents: (c: (Partial<ContentItem> & { type: string; title: string; data: any })[]) => ContentItem[];
  deleteContent: (ids: string[]) => void;
  savePath: (p: PathDoc) => void;
  saveClass: (c: ClassDoc) => void;
  saveSettings: (s: Partial<SchoolSettings>) => void;
  assign: (contentIds: string[], studentIds: string[], o?: AssignOpts) => number;
  unassign: (id: string) => void;
  reopen: (id: string) => void;
  patchSub: (id: string, p: Partial<Submission>) => void;
  finish: (id: string, f: FinishInput) => void;
  /** devolve quantas moedas o treino rendeu */
  practice: (stat: string, value: number, coins: number) => number;
  resetShop: (ids: string[], keepCoins: boolean) => void;
  saveGame: (g: Omit<GameRecord, 'id' | 'finishedAt'> & { pgn: string }) => string | null;
  updateGame: (id: string, p: { diagnostics: any }) => void;
  fetchPgn: (id: string) => Promise<string | null>;
}
const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fora do AppProvider');
  return c;
};

/** Máximo de moedas por dia nos treinos livres. */
export const PRACTICE_CAP = 20;
const SETTINGS: SchoolSettings = { freeBot: true, freeTraining: true, maxFreeElo: 2300, shop: 'hard' };
const SKEY = 'al_session';

export function AppProvider({ children }: { children: ReactNode }) {
  const be = useRef<Backend | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [docs, setDocs] = useState<ContentItem[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [games, setGames] = useState<GameRecord[]>([]);
  const [reward, setReward] = useState<Reward | null>(null);
  const pending = useRef(0);
  const finishing = useRef(new Set<string>());
  const sending = useRef(false);
  const S = useRef({ students, docs, assignments, games });
  S.current = { students, docs, assignments, games };

  /** Grava em segundo plano, tentando de novo se a internet falhar. */
  const write = useCallback((label: string, fn: (b: Backend) => Promise<void>) => {
    pending.current++;
    (async () => {
      for (let i = 0; ; i++) {
        try {
          await fn(be.current!);
          break;
        } catch (e) {
          // Sem internet vale insistir; quando o banco recusa, repetir não adianta.
          if (i >= 3 || !offline(e)) {
            console.error(label, e);
            toast(offline(e) ? `Não foi possível salvar: ${label}. Confira a internet e tente de novo.` : `O banco recusou salvar: ${label}. Motivo: ${(e as Error).message}`, 'error');
            break;
          }
          await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
        }
      }
      pending.current--;
    })();
  }, []);

  const load = useCallback(async (s: Session, quiet = false) => {
    const b = be.current!;
    if (!quiet) setLoading(true);
    const mine: [string, string] | undefined = s.role === 'student' ? ['student_id', s.studentId!] : undefined;
    const [st, co, as, ga] = await Promise.all([
      b.rows('students', '*', s.role === 'student' ? ['id', s.studentId!] : undefined),
      b.rows('contents'),
      b.rows('assignments', '*', mine),
      b.rows('games', 'id, assignment_id, student_id, content_id, level, player_color, result, reason, start_fen, moves, diagnostics, duration_seconds, finished_at', mine).catch(() => []),
    ]);
    if (quiet && pending.current > 0) return;
    setStudents(st.map(toStudent).sort((a, b2) => a.name.localeCompare(b2.name, 'pt-BR')));
    setDocs(co.map(toContent));
    setAssignments(as.map(toAssignment));
    const wait = s.role === 'student' ? queue.get().filter((u) => u.row.student_id === s.studentId) : [];
    const here = new Set(ga.map((g: any) => g.id));
    wait.filter((u) => here.has(u.row.id)).forEach((u) => queue.drop(u.row.id));
    const late = wait.filter((u) => !here.has(u.row.id));
    setGames([...ga, ...late.map((u) => u.row)].map(toGame).sort((a, b2) => b2.finishedAt.localeCompare(a.finishedAt)));
    if (late.length && !sending.current) {
      sending.current = true;
      (async () => { for (const u of late) await sendGame(b, u).catch((e) => console.warn('partida pendente', e)); sending.current = false; })();
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let off = false;
    backend().then(async (b) => {
      be.current = b;
      const raw = ls.get(SKEY);
      if (raw) {
        try {
          const s = JSON.parse(raw) as Session;
          if (!(await b.resume(s))) throw new Error('sessão vencida');
          await load(s);
          if (!off) setSession(s);
        } catch {
          ls.del(SKEY);
          setLoading(false);
        }
      }
      if (!off) setReady(true);
    });
    return () => { off = true; };
  }, [load]);

  const refresh = useCallback(async () => {
    if (session && pending.current === 0) await load(session, true).catch(() => undefined);
  }, [session, load]);
  useEffect(() => {
    if (!session || be.current?.demo) return;
    const f = () => document.visibilityState === 'visible' && refresh();
    const t = setInterval(f, 45000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [session, refresh]);

  const isTeacher = session?.role === 'teacher';
  const myId = session?.role === 'student' ? session.studentId : preview;
  const me = students.find((s) => s.id === myId);
  /** Professor espiando o app do aluno: nada é gravado. */
  const ghost = isTeacher && !!preview;

  const contents = useMemo(() => docs.filter((d) => !d.type.startsWith('_')).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')), [docs]);
  const paths = useMemo<PathDoc[]>(() => docs.filter((d) => d.type === '_path').map((d) => ({ id: d.id, title: d.title, description: d.description, items: d.data.items ?? [], sequential: d.data.sequential ?? true })), [docs]);
  const classes = useMemo<ClassDoc[]>(() => docs.filter((d) => d.type === '_class').map((d) => ({ id: d.id, title: d.title, studentIds: d.data.studentIds ?? [], color: d.data.color })), [docs]);
  const settings = useMemo<SchoolSettings>(() => ({ ...SETTINGS, ...(docs.find((d) => d.type === '_settings')?.data ?? {}) }), [docs]);

  const api = useMemo(() => {
    const upsertDoc = (c: ContentItem) => {
      const exists = S.current.docs.some((d) => d.id === c.id);
      setDocs((p) => (exists ? p.map((d) => (d.id === c.id ? c : d)) : [c, ...p]));
      const row = fromContent(c);
      if (exists) {
        const { id, created_at, ...patch } = row;
        void created_at;
        write(c.title, (b) => b.update('contents', id, patch));
      } else write(c.title, (b) => b.insert('contents', [row]));
      return c;
    };
    const full = (c: Partial<ContentItem> & { type: string; title: string; data: any }, i = 0): ContentItem => ({
      id: c.id ?? uid('at'), type: c.type, title: c.title, description: c.description ?? '', difficulty: c.difficulty ?? 2, category: c.category ?? 'Geral', tags: c.tags ?? [],
      xpReward: c.xpReward ?? 50, author: c.author ?? 'Prof. Anderson Lemes', data: c.data, createdAt: c.createdAt ?? new Date(Date.now() - i).toISOString(),
    });
    const patchStudent = (id: string, p: Partial<Student>) => {
      setStudents((l) => l.map((s) => (s.id === id ? { ...s, ...p } : s)));
      const d: any = {};
      const map: Record<string, string> = { name: 'name', age: 'age', level: 'level', kidsMode: 'kids_mode', avatar: 'avatar', xp: 'xp', levelRank: 'level_rank', rankName: 'rank_name', streak: 'streak', maxStreak: 'max_streak', weaknesses: 'weaknesses', lastActiveDate: 'last_active_date', notes: 'notes' };
      for (const [k, v] of Object.entries(p)) if (map[k]) d[map[k]] = v;
      if (Object.keys(d).length) write('dados do aluno', (b) => b.update('students', id, d));
    };
    const newAssign = (studentId: string, contentId: string, sub: Submission): Assignment => ({ id: uid('task'), studentId, contentId, status: 'pending', assignedAt: new Date().toISOString(), attempts: 0, timeSpentSeconds: 0, sub });
    const earn = (s: Student, xp: number, coins: number, extra?: Partial<AvatarData>): Reward => {
      const nx = s.xp + xp;
      const a = rankFor(s.xp);
      const b = rankFor(nx);
      const streak = nextStreak(s);
      patchStudent(s.id, { xp: nx, levelRank: b.level, rankName: b.name, streak, maxStreak: Math.max(streak, s.maxStreak), lastActiveDate: today(), avatar: { ...s.avatar, coins: s.avatar.coins + coins, ...extra } });
      return { xp, coins, rankUp: b.level > a.level ? b.name : undefined, score: 0 };
    };
    return {
      async login(n: string, p: string) {
        const s = await be.current!.login(n, p);
        if (!s) return false;
        await load(s);
        ls.set(SKEY, JSON.stringify(s));
        setSession(s);
        return true;
      },
      logout() {
        be.current?.logout();
        ls.del(SKEY);
        setSession(null);
        setPreview(null);
        setStudents([]); setDocs([]); setAssignments([]); setGames([]);
      },
      async addStudent(d: any) {
        const id = uid('student');
        const row: any = {
          id, name: d.name.trim(), password: be.current!.secure() && !be.current!.demo ? null : d.password, age: d.age ?? null, level: d.level, kids_mode: d.kidsMode,
          avatar: normalizeAvatar({ gender: d.gender }, 0), xp: 0, level_rank: 1, rank_name: RANK1, streak: 0, max_streak: 0, enrolled_since: today(), notes: d.notes ?? null,
        };
        await be.current!.insert('students', [row]);
        if (be.current!.secure()) await be.current!.setPassword(id, d.password);
        setStudents((l) => [...l, toStudent(row)].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
      },
      updateStudent: patchStudent,
      /** Esvazia o armário. A aparência (rosto, pele, cor), o XP e os recordes ficam. */
      resetShop(ids: string[], keepCoins: boolean) {
        S.current.students.filter((s) => ids.includes(s.id)).forEach((s) => patchStudent(s.id, { avatar: { ...s.avatar, equipped: {}, inventory: [], emotes: [], coins: keepCoins ? s.avatar.coins : 0 } }));
      },
      async setPassword(id: string, pw: string) {
        await be.current!.setPassword(id, pw);
        setStudents((l) => l.map((s) => (s.id === id ? { ...s, password: be.current!.secure() ? undefined : pw } : s)));
      },
      async setTeacherPassword(o: string, n: string) {
        if (!be.current!.setTeacherPassword) throw new Error('Na demonstração a senha não muda.');
        await be.current!.setTeacherPassword(o, n);
      },
      deleteStudent(id: string) {
        setStudents((l) => l.filter((s) => s.id !== id));
        setAssignments((l) => l.filter((a) => a.studentId !== id));
        const gs = S.current.games.filter((g) => g.studentId === id).map((g) => g.id);
        setGames((l) => l.filter((g) => g.studentId !== id));
        write('exclusão do aluno', async (b) => {
          await b.removeWhere('game_pgns', 'game_id', gs).catch(() => undefined);
          await b.removeWhere('games', 'student_id', [id]).catch(() => undefined);
          await b.removeWhere('assignments', 'student_id', [id]);
          await b.remove('students', id);
        });
      },
      saveContent: (c: any) => upsertDoc(full(c)),
      addContents(list: any[]) {
        const items = list.map((c, i) => full(c, i));
        setDocs((p) => [...items, ...p]);
        write('novas atividades', (b) => b.insert('contents', items.map(fromContent)));
        return items;
      },
      deleteContent(ids: string[]) {
        setDocs((p) => p.filter((d) => !ids.includes(d.id)));
        setAssignments((p) => p.filter((a) => !ids.includes(a.contentId)));
        write('exclusão', async (b) => {
          await b.removeWhere('assignments', 'content_id', ids).catch(() => undefined);
          await b.removeWhere('contents', 'id', ids);
        });
      },
      savePath: (p: PathDoc) => void upsertDoc(full({ id: p.id, type: '_path', title: p.title, description: p.description, data: { items: p.items, sequential: p.sequential } })),
      saveClass: (c: ClassDoc) => void upsertDoc(full({ id: c.id, type: '_class', title: c.title, data: { studentIds: c.studentIds, color: c.color } })),
      saveSettings(s: Partial<SchoolSettings>) {
        const cur = S.current.docs.find((d) => d.type === '_settings');
        upsertDoc(full({ id: cur?.id ?? 'al-settings', type: '_settings', title: 'Configurações', createdAt: cur?.createdAt, data: { ...SETTINGS, ...(cur?.data ?? {}), ...s } }));
      },
      assign(contentIds: string[], studentIds: string[], o: AssignOpts = {}) {
        const out: Assignment[] = [];
        for (const sid of studentIds)
          contentIds.forEach((cid, i) => {
            if (S.current.assignments.some((a) => a.studentId === sid && a.contentId === cid && a.status === 'pending')) return;
            out.push(newAssign(sid, cid, { v: 2, ...(o.due ? { due: o.due } : {}), ...(o.note ? { note: o.note } : {}), ...(o.path ? { pathId: o.path.id, seq: i } : {}) }));
          });
        if (!out.length) return 0;
        setAssignments((p) => [...p, ...out]);
        write('envio das tarefas', (b) => b.insert('assignments', out.map((a) => ({ id: a.id, student_id: a.studentId, content_id: a.contentId, status: 'pending', assigned_at: a.assignedAt, attempts: 0, time_spent_seconds: 0, student_comments: a.sub }))));
        return out.length;
      },
      unassign(id: string) {
        setAssignments((p) => p.filter((a) => a.id !== id));
        write('remoção da tarefa', (b) => b.remove('assignments', id));
      },
      reopen(id: string) {
        const a = S.current.assignments.find((x) => x.id === id);
        if (!a) return;
        finishing.current.delete(id);
        const sub = { ...a.sub, needsReview: false };
        setAssignments((p) => p.map((x) => (x.id === id ? { ...x, status: 'pending', completedAt: undefined, sub } : x)));
        write('reabertura', (b) => b.update('assignments', id, { status: 'pending', completed_at: null, student_comments: sub }));
      },
      clearReward: () => setReward(null),
      async fetchPgn(id: string) {
        const r = await be.current!.rows('game_pgns', 'pgn', ['game_id', id]).catch(() => []);
        return r[0]?.pgn ?? null;
      },
      earn,
      patchStudent,
    };
  }, [load, write]);

  const patchSub = useCallback((id: string, p: Partial<Submission>) => {
    if (ghost) return;
    const a = S.current.assignments.find((x) => x.id === id);
    if (!a) return;
    const sub = { ...a.sub, ...p };
    S.current.assignments = S.current.assignments.map((x) => (x.id === id ? { ...x, sub } : x));
    setAssignments(S.current.assignments);
    write('progresso da tarefa', (b) => b.update('assignments', id, { student_comments: sub }));
  }, [ghost, write]);

  const finish = useCallback((id: string, f: FinishInput) => {
    const a = S.current.assignments.find((x) => x.id === id);
    const c = a && S.current.docs.find((d) => d.id === a.contentId);
    const score = Math.round(Math.max(0, Math.min(100, f.score)));
    sounds.playSuccess();
    if (ghost || !a) {
      setReward({ xp: c?.xpReward ?? 0, coins: 0, score });
      return;
    }
    if (a.status === 'completed' || finishing.current.has(id)) return;
    finishing.current.add(id);
    const sub: Submission = { ...a.sub, ...f.sub, progress: undefined };
    const n: Assignment = { ...a, status: 'completed', completedAt: new Date().toISOString(), score, attempts: a.attempts + f.attempts, timeSpentSeconds: a.timeSpentSeconds + Math.round(f.seconds), firstTrySuccess: f.firstTry, sub };
    setAssignments((p) => p.map((x) => (x.id === id ? n : x)));
    write('conclusão da tarefa', (b) => b.update('assignments', id, { status: 'completed', completed_at: n.completedAt, score, attempts: n.attempts, time_spent_seconds: n.timeSpentSeconds, first_try_success: n.firstTrySuccess, student_comments: sub }));
    const s = S.current.students.find((x) => x.id === a.studentId);
    // Refazer uma tarefa reaberta não dá prêmio de novo.
    if (s && !a.sub.detail?.paid) {
      const xp = Math.max(5, Math.round(((c?.xpReward ?? 50) * Math.max(0.4, score / 100)) / 5) * 5);
      const r = api.earn(s, xp, xp);
      setReward({ ...r, score });
      patchSubSilent(id, { detail: { ...(sub.detail ?? {}), paid: true } }, n);
    } else setReward({ xp: 0, coins: 0, score });
    function patchSubSilent(i: string, p: Partial<Submission>, base: Assignment) {
      const sb = { ...base.sub, ...p };
      setAssignments((l) => l.map((x) => (x.id === i ? { ...x, sub: sb } : x)));
      write('tarefa', (b) => b.update('assignments', i, { student_comments: sb }));
    }
  }, [ghost, write, api]);

  const practice = useCallback((stat: string, value: number, coins: number) => {
    if (!me || ghost) return 0;
    const st = me.avatar.stats ?? {};
    const best = Math.max(st[stat] ?? 0, value);
    // Treino livre rende poucas moedas por dia: quem enche o cofre são as atividades do professor.
    const day = Number(today().replaceAll('-', ''));
    const got = st.coinDay === day ? (st.coinGot ?? 0) : 0;
    const give = Math.max(0, Math.min(coins, PRACTICE_CAP - got));
    api.earn(me, 0, give, { stats: { ...st, [stat]: best, coinDay: day, coinGot: got + give } });
    return give;
  }, [me, ghost, api]);

  const saveGame = useCallback((g: Omit<GameRecord, 'id' | 'finishedAt'> & { pgn: string }) => {
    if (ghost) return null;
    const id = uid('game');
    const finishedAt = new Date().toISOString();
    const { pgn, ...r } = g;
    const rec: GameRecord = { ...r, id, finishedAt };
    setGames((p) => [rec, ...p]);
    const row = { id, assignment_id: g.assignmentId ?? null, student_id: g.studentId, content_id: g.contentId ?? null, level: g.level ?? null, player_color: g.playerColor, result: g.result, reason: g.reason ?? null, start_fen: g.startFen ?? null, moves: g.moves, duration_seconds: Math.round(g.durationSeconds ?? 0), finished_at: finishedAt };
    queue.add({ row, pgn });
    write('partida', (b) => sendGame(b, { row, pgn }));
    return id;
  }, [ghost, write]);

  const updateGame = useCallback((id: string, p: { diagnostics: any }) => {
    setGames((l) => l.map((g) => (g.id === id ? { ...g, ...p } : g)));
    if (ghost) return;
    if (queue.get().some((u) => u.row.id === id)) queue.patch(id, p);
    write('análise da partida', async (b) => {
      // A gravação da partida pode ainda estar a caminho.
      await new Promise((r) => setTimeout(r, 400));
      await b.update('games', id, p);
    });
  }, [ghost, write]);

  const value: AppState = {
    ready, loading, demo: be.current?.demo ?? false, secure: be.current?.secure() ?? true, session, preview, isTeacher, me, students, contents, paths, classes, settings, assignments, games, reward,
    ...api, setPreview, refresh, patchSub, finish, practice, saveGame, updateGame,
    saveAvatar: (a) => me && !ghost && api.patchStudent(me.id, { avatar: a }),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
const RANK1 = 'Peão Curioso';
export { uid };
export type { GameDoc, Side };
