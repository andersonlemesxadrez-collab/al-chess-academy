/** Dados inventados para a demonstração. Nenhum aluno aqui é real. */
import { STARTER, STARTER_PATHS } from './starter';
import { rankFor } from '../lib/progress';
import GAMES from './demo-games.json';

const day = (n: number, h = 17) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 12 + (Math.abs(n) % 40), 0, 0); return d; };
const iso = (n: number, h?: number) => day(n, h).toISOString();
const ymd = (n: number) => { const d = day(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const st = (id: string, name: string, age: number, level: string, gender: 'm' | 'f', xp: number, streak: number, last: number, look: any, o: any = {}) => ({
  id, name, password: 'demo', age, level, kids_mode: true, xp, level_rank: rankFor(xp).level, rank_name: rankFor(xp).name, streak, max_streak: streak + 4, last_active_date: ymd(last), enrolled_since: ymd(-200), notes: o.notes ?? null, weaknesses: o.weak ?? [],
  avatar: { gender, coins: o.coins ?? xp, color: '#2f5bea', skin: 1, eyes: 0, hairColor: 1, face: 'happy', emotes: [], stats: { botRating: o.r ?? 800, rush: o.rush ?? 0 }, seen: [], ...look, inventory: Object.entries(look.equipped ?? {}).map(([c, i]) => `${c}:${i}`) },
});

export function demoData(): Record<string, any[]> {
  const contents: any[] = STARTER.map((c, i) => ({ id: `d-${c.key}`, type: c.type, title: c.title, description: c.description, category: c.category, difficulty: c.difficulty, tags: [], xp_reward: c.xpReward, author: 'Prof. Anderson Lemes', data: c.data, created_at: iso(-30 - i) }));
  STARTER_PATHS.forEach((p, i) => contents.push({ id: `d-path${i}`, type: '_path', title: p.title, description: p.description, category: null, difficulty: 1, tags: [], xp_reward: 0, data: { items: p.keys.map((k) => `d-${k}`), sequential: true }, created_at: iso(-20) }));
  contents.push({ id: 'd-c1', type: '_class', title: 'Terça, 18h', data: { studentIds: ['a1', 'a2', 'a3'] }, created_at: iso(-40), description: '' }, { id: 'd-c2', type: '_class', title: 'Sábado, 9h', data: { studentIds: ['a4', 'a5', 'a6'] }, created_at: iso(-40), description: '' });
  const students = [
    st('a1', 'Alice Prado', 9, 'Iniciante', 'f', 640, 5, 0, { skin: 2, hairColor: 1, color: '#e0559a', face: 'grin', equipped: {} }, { r: 830, rush: 9, notes: 'Gosta de atacar com a dama. Trabalhar peças sem defesa.', weak: ['Visão Tática / Penduradas', 'Cálculo no Meio-jogo'] }),
    st('a2', 'Bento Siqueira', 11, 'Intermediário', 'm', 1180, 12, 0, { skin: 4, hairColor: 0, color: '#1e8a53', face: 'cool', equipped: { outfit: 'T1', hat: 'C' } }, { coins: 40, r: 1260, rush: 17, weak: ['Cálculo no Meio-jogo'] }),
    st('a3', 'Catarina Wolff', 8, 'Iniciante', 'f', 210, 0, -9, { skin: 0, hairColor: 4, color: '#f5b82e', equipped: {} }, { r: 560 }),
    st('a4', 'Davi Nakamura', 13, 'Avançado', 'm', 2740, 21, -1, { skin: 1, hairColor: 0, color: '#16213f', face: 'focus', equipped: { outfit: 'C', accessory: 'R' } }, { coins: 580, r: 1720, rush: 24, notes: 'Vai jogar o regional em março.', weak: ['Finais'] }),
    st('a5', 'Elisa Moura', 10, 'Intermediário', 'f', 900, 3, -1, { skin: 5, hairColor: 0, color: '#7a4fd0', equipped: { outfit: 'K1' } }, { coins: 240, r: 1040, rush: 12 }),
    st('a6', 'Francisco Reis', 7, 'Iniciante', 'm', 90, 1, -3, { skin: 1, hairColor: 5, color: '#f08a3c', face: 'wow', equipped: {} }, { r: 480 }),
  ];
  const A: any[] = [];
  let k = 0;
  const done = (s: string, c: string, d: number, score: number, secs: number, sub: any = {}) => A.push({ id: `t${k++}`, student_id: s, content_id: `d-${c}`, status: 'completed', assigned_at: iso(d - 3), completed_at: iso(d, 15 + (k % 5)), score, attempts: score > 90 ? 1 : 3, time_spent_seconds: secs, first_try_success: score > 95, student_comments: { v: 2, detail: { paid: true }, ...sub } });
  const open = (s: string, c: string, d: number, sub: any = {}) => A.push({ id: `t${k++}`, student_id: s, content_id: `d-${c}`, status: 'pending', assigned_at: iso(d), attempts: 0, time_spent_seconds: 0, student_comments: { v: 2, ...sub } });
  done('a1', 'coords', -24, 100, 95); done('a1', 'knight', -22, 90, 60); done('a1', 'mate1', -15, 85, 240); done('a1', 'lesson', -9, 100, 310, { pathId: 'd-path1', seq: 0 }); done('a1', 'hang', -5, 78, 280); done('a1', 'vision', -2, 92, 150);
  done('a1', 'reti', -1, 100, 1260, { needsReview: true, comments: { 2: { text: 'As brancas ocupam o centro com dois peões. Eu gosto de jogar assim também.', nag: '!' }, 9: { text: 'Acho perigoso, porque o rei das pretas ainda está no meio e a coluna vai abrir.', nag: '?!', arrows: [['d1', 'd8', 'r']] }, 14: { text: 'O roque grande já coloca a torre na coluna d!', nag: '!' }, 15: { text: 'Eu não tomaria. O rei e o bispo não saíram do lugar.', nag: '??' }, 16: { text: 'Entregou a dama! Não entendi na hora, mas depois vi o xeque duplo.', nag: '!!' } } });
  open('a1', 'opera', -4, { pathId: 'd-path1', seq: 1 }); open('a1', 'italiana', -4, { pathId: 'd-path1', seq: 2 }); open('a1', 'pastor', -4, { pathId: 'd-path1', seq: 3 });
  open('a1', 'fork', -1, { due: ymd(1), note: 'Antes de mover, conte quantas peças o seu cavalo ataca.' }); open('a1', 'level', -1, { due: ymd(4) });
  done('a2', 'mate1', -18, 100, 120); done('a2', 'fork', -12, 94, 190); done('a2', 'opera', -7, 100, 640); done('a2', 'mate2', -3, 86, 420); done('a2', 'quiz', 0, 100, 260, { needsReview: true, answers: { 0: 1, 1: 1, 2: 'exd6', 3: 1, 4: 'Guardar o rei, porque se ele ficar no meio o adversário abre as colunas e dá xeque toda hora.' }, detail: { paid: true, ok: { 0: true, 1: true, 2: true, 3: true } } });
  open('a2', 'immortal', -1, { due: ymd(3) }); open('a2', 'rook', -1, { due: ymd(3) });
  done('a3', 'coords', -16, 70, 120); done('a3', 'knight', -12, 80, 90); done('a3', 'pawns', -9, 100, 200); open('a3', 'mate1', -9, { due: ymd(-2) }); open('a3', 'lesson', -9, { due: ymd(-2) });
  done('a4', 'mate2', -20, 100, 200); done('a4', 'immortal', -14, 88, 900); done('a4', 'italiana', -8, 92, 480); done('a4', 'reti', -6, 100, 1500, { comments: { 14: { text: 'Roque com ganho de tempo na coluna d.', nag: '!' }, 16: { text: 'Sacrifício que força o rei para d8 e prepara o xeque duplo.', nag: '!!' } }, feedback: { text: 'Excelente percepção do sacrifício. Na próxima, escreva também o que as pretas deveriam ter jogado.', stars: 5, byId: { 16: 'Isso mesmo. O nome é xeque duplo.' }, at: iso(-5) }, feedbackSeen: true }); done('a4', 'rook', -1, 95, 380);
  open('a4', 'send', -1, { due: ymd(5), note: 'Mande a partida da última rodada.' });
  done('a5', 'fork', -10, 72, 300); done('a5', 'opera', -6, 80, 700); done('a5', 'hang', -1, 88, 210);
  done('a6', 'coords', -6, 60, 130); done('a6', 'pawns', -3, 85, 220); open('a6', 'knight', -3, { due: ymd(2) }); open('a6', 'mate1', -3, { due: ymd(6) });
  const who = ['a1', 'a1', 'a2', 'a1', 'a5', 'a4'];
  const bots = ['Faísca (700)', 'Tronco (1000)', 'Ventania (1300)', 'Pingo (400)', 'Tronco (1000)', 'Balança (1700)'];
  const ago = [-1, -6, 0, -12, -1, -2];
  const games = (GAMES as any[]).map((g, i) => ({ id: `g${i}`, assignment_id: null, student_id: who[i], content_id: null, level: bots[i], player_color: g.side, result: g.result, reason: 'checkmate', start_fen: null, moves: g.moves, diagnostics: g.rep, duration_seconds: 420 + i * 95, finished_at: iso(ago[i], 19) }));
  return { students, contents, assignments: A, games, game_pgns: games.map((g) => ({ game_id: g.id, pgn: g.moves.map((m: string, i: number) => (i % 2 ? m : `${i / 2 + 1}. ${m}`)).join(' ') })) };
}
