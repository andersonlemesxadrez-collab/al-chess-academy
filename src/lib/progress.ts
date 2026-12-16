import type { Assignment, AvatarData, Category, GameRecord, Student } from '../types';

export const RANKS = [
  { level: 1, name: 'Peão Curioso', xp: 0, piece: 'P' },
  { level: 2, name: 'Cavalo Esperto', xp: 100, piece: 'N' },
  { level: 3, name: 'Bispo Estratégico', xp: 300, piece: 'B' },
  { level: 4, name: 'Torre Poderosa', xp: 600, piece: 'R' },
  { level: 5, name: 'Dama Brilhante', xp: 1000, piece: 'Q' },
  { level: 6, name: 'Rei Mestre', xp: 1500, piece: 'K' },
  { level: 7, name: 'Grão-Mestre', xp: 2500, piece: 'K' },
  { level: 8, name: 'Lenda do Tabuleiro', xp: 5000, piece: 'K' },
];
export const rankFor = (xp: number) => [...RANKS].reverse().find((r) => xp >= r.xp) ?? RANKS[0];
export function rankProgress(xp: number) {
  const r = rankFor(xp);
  const next = RANKS.find((x) => x.level === r.level + 1);
  return { rank: r, next, pct: next ? Math.round(((xp - r.xp) / (next.xp - r.xp)) * 100) : 100, left: next ? next.xp - xp : 0 };
}

/** Data local (não UTC): evita que o dia vire às 21h no Brasil. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysBetween = (a?: string, b = today()) => (a ? Math.round((Date.parse(b + 'T12:00') - Date.parse(a.slice(0, 10) + 'T12:00')) / 864e5) : Infinity);
export function nextStreak(s: Student) {
  const d = daysBetween(s.lastActiveDate);
  return d <= 0 ? Math.max(1, s.streak) : d === 1 ? s.streak + 1 : 1;
}
/** Sequência que ainda vale hoje. */
export const liveStreak = (s: Student) => (daysBetween(s.lastActiveDate) <= 1 ? s.streak : 0);

const CATS: Category[] = ['outfit', 'shoes', 'hair', 'hat', 'accessory', 'neck', 'item', 'companion', 'back', 'aura', 'stage'];
const LEGACY: Partial<Record<Category, string>> = { outfit: 'A', shoes: 'N', hat: 'W', accessory: 'S', item: 'K', companion: 'R' };
/** Converte qualquer avatar antigo (2D) para o novo formato 3D, sem perder o que o aluno já tinha. */
export function normalizeAvatar(raw: any, xp: number): AvatarData {
  let a = raw;
  if (typeof a === 'string') {
    try { a = JSON.parse(a); } catch { a = {}; }
  }
  a = a && typeof a === 'object' ? a : {};
  const equipped: AvatarData['equipped'] = {};
  for (const c of CATS) {
    const v = a.equipped?.[c];
    if (v === true && LEGACY[c]) equipped[c] = LEGACY[c];
    else if (typeof v === 'string' && v) equipped[c] = v;
  }
  const owned = Object.entries(equipped).map(([c, id]) => `${c}:${id}`);
  return {
    gender: a.gender === 'f' ? 'f' : 'm',
    color: typeof a.color === 'string' ? a.color : '#2f5bea',
    skin: a.skin ?? 1, eyes: a.eyes ?? 0, hairColor: a.hairColor ?? 1, face: a.face ?? 'happy',
    equipped,
    inventory: [...new Set([...(Array.isArray(a.inventory) ? a.inventory : []), ...owned])],
    // Na versão antiga o XP era gasto na loja; agora o XP só sobe e as moedas é que são gastas.
    coins: typeof a.coins === 'number' ? a.coins : xp,
    emotes: Array.isArray(a.emotes) ? a.emotes : [],
    stats: a.stats ?? {}, seen: a.seen ?? [],
  };
}

export interface Achievement { id: string; title: string; about: string; icon: string; need: number; have: (c: Ctx) => number }
interface Ctx { student: Student; done: Assignment[]; games: GameRecord[]; type: (id: string) => string | undefined }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', title: 'Primeiro passo', about: 'Conclua uma atividade', icon: 'flag', need: 1, have: (c) => c.done.length },
  { id: 'ten', title: 'Pegou o ritmo', about: 'Conclua 10 atividades', icon: 'layers', need: 10, have: (c) => c.done.length },
  { id: 'fifty', title: 'Incansável', about: 'Conclua 50 atividades', icon: 'mountain', need: 50, have: (c) => c.done.length },
  { id: 'clean', title: 'Cérebro afiado', about: 'Acerte 10 exercícios de primeira', icon: 'zap', need: 10, have: (c) => c.done.filter((a) => a.firstTrySuccess && c.type(a.contentId) === 'puzzle').length },
  { id: 'streak7', title: 'Fogo sagrado', about: 'Sete dias seguidos', icon: 'flame', need: 7, have: (c) => c.student.maxStreak },
  { id: 'streak30', title: 'Mês perfeito', about: 'Trinta dias seguidos', icon: 'calendar', need: 30, have: (c) => c.student.maxStreak },
  { id: 'win1', title: 'Caça-robôs', about: 'Vença um robô', icon: 'bot', need: 1, have: (c) => c.games.filter((g) => g.result === 'win').length },
  { id: 'win10', title: 'Terror dos robôs', about: 'Vença 10 partidas', icon: 'swords', need: 10, have: (c) => c.games.filter((g) => g.result === 'win').length },
  { id: 'acc90', title: 'Precisão de mestre', about: 'Jogue uma partida com 90% de precisão', icon: 'target', need: 90, have: (c) => Math.max(0, ...c.games.filter((g) => g.moves.length >= 30).map((g) => g.diagnostics?.accuracy?.[g.playerColor] ?? 0)) },
  { id: 'comment', title: 'Comentarista', about: 'Comente 3 partidas', icon: 'message', need: 3, have: (c) => c.done.filter((a) => ['analysis', 'send_game'].includes(c.type(a.contentId) ?? '')).length },
  { id: 'rush', title: 'Relâmpago', about: 'Faça 15 pontos na corrida de táticas', icon: 'timer', need: 15, have: (c) => c.student.avatar.stats?.rush ?? 0 },
  { id: 'style', title: 'Estiloso', about: 'Conquiste 5 itens para o boneco', icon: 'shirt', need: 5, have: (c) => c.student.avatar.inventory.length },
];
