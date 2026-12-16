import type { Backend } from './db';
import { ls } from './prefs';
import { demoData } from '../data/demo';

const KEY = 'al_demo_v2';
/** Banco de mentira, guardado só neste navegador. */
export function demoBackend(): Backend {
  let db: Record<string, any[]>;
  try {
    db = JSON.parse(ls.get(KEY) ?? 'null') ?? demoData();
  } catch {
    db = demoData();
  }
  let t: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    clearTimeout(t);
    t = setTimeout(() => ls.set(KEY, JSON.stringify(db)), 300);
  };
  const key = (table: string) => (table === 'game_pgns' ? 'game_id' : 'id');
  return {
    demo: true,
    secure: () => true,
    async login(name, password) {
      if (name.trim().toLowerCase() === 'professor' && password === 'demo') return { role: 'teacher' };
      const s = db.students.find((x) => x.name.toLowerCase() === name.trim().toLowerCase() && x.password === password);
      return s ? { role: 'student', studentId: s.id } : null;
    },
    resume: async () => true,
    logout: async () => undefined,
    async rows(table, _c, f) {
      const r = structuredClone(db[table] ?? []);
      return f ? r.filter((x: any) => x[f[0]] === f[1]) : r;
    },
    async insert(table, rows) {
      (db[table] ??= []).push(...structuredClone(rows));
      save();
    },
    async update(table, id, patch) {
      db[table] = (db[table] ?? []).map((x) => (x[key(table)] === id ? { ...x, ...structuredClone(patch) } : x));
      save();
    },
    async remove(table, id) {
      db[table] = (db[table] ?? []).filter((x) => x[key(table)] !== id);
      if (table === 'students') db.assignments = db.assignments.filter((a) => a.student_id !== id);
      if (table === 'contents') db.assignments = db.assignments.filter((a) => a.content_id !== id);
      save();
    },
    async removeWhere(table, col, values) {
      db[table] = (db[table] ?? []).filter((x) => !values.includes(x[col]));
      save();
    },
    async setPassword(id, password) {
      db.students = db.students.map((x) => (x.id === id ? { ...x, password } : x));
      save();
    },
  };
}
export const resetDemo = () => ls.del(KEY);
