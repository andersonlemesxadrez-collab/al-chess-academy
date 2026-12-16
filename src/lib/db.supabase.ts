import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Backend, Session } from './db';

const URL_ = import.meta.env.VITE_SUPABASE_URL || 'https://wenrstlmfjzijaxevzrr.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_GQ0w4XhwSe37XeLqr1Zrwg_NN0bKQKK';

/*
 * Login antigo do professor. Só é usado enquanto o script supabase/1-seguranca.sql
 * não foi aplicado; depois disso, o nome e a senha são conferidos dentro do banco.
 */
const LEGACY = { name: import.meta.env.VITE_TEACHER_NAME || 'Anderson', pass: import.meta.env.VITE_TEACHER_PASSWORD || '1981' };

export function supabaseBackend(): Backend {
  const make = (token?: string): SupabaseClient =>
    createClient(URL_, KEY, { auth: { persistSession: false }, global: token ? { headers: { 'x-al-token': token } } : {} });
  let sb = make();
  let secure = false;
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };

  return {
    demo: false,
    secure: () => secure,
    async login(name, password) {
      const { data, error } = await sb.rpc('al_login', { p_name: name, p_password: password });
      if (!error) {
        secure = true;
        const r = Array.isArray(data) ? data[0] : data;
        if (!r?.token) return null;
        sb = make(r.token);
        return { role: r.role, studentId: r.student_id ?? undefined, token: r.token };
      }
      const missing = error.code === 'PGRST202' || error.code === '42883' || /could not find the function/i.test(error.message);
      if (!missing) throw new Error(error.message);
      // Banco ainda sem o script de segurança: mantém o funcionamento anterior.
      if (name.trim().toLowerCase() === LEGACY.name.toLowerCase() && password === LEGACY.pass) return { role: 'teacher' };
      const { data: st, error: e2 } = await sb.from('students').select('id,name,password');
      fail(e2);
      const s = (st ?? []).find((x: any) => x.name?.trim().toLowerCase() === name.trim().toLowerCase() && x.password && x.password === password);
      return s ? { role: 'student', studentId: s.id } : null;
    },
    async resume(s: Session) {
      if (s.token) sb = make(s.token);
      const { data, error } = await sb.rpc('al_me');
      if (!error) {
        secure = true;
        return data === s.role;
      }
      // Função inexistente: banco ainda no modo antigo. Outro erro (sem internet): mantém a sessão.
      if (s.token) secure = true;
      return true;
    },
    async logout() {
      if (secure) await sb.rpc('al_logout').then(() => undefined, () => undefined);
      sb = make();
    },
    async rows(table, cols = '*', filter) {
      const out: any[] = [];
      for (let from = 0; ; from += 1000) {
        let q = sb.from(table).select(cols).range(from, from + 999);
        if (filter) q = q.eq(filter[0], filter[1]);
        const { data, error } = await q;
        fail(error);
        out.push(...(data ?? []));
        if (!data || data.length < 1000) return out;
      }
    },
    async insert(table, rows) {
      for (let i = 0; i < rows.length; i += 200) fail((await sb.from(table).insert(rows.slice(i, i + 200))).error);
    },
    async update(table, id, patch) {
      fail((await sb.from(table).update(patch).eq('id', id)).error);
    },
    async remove(table, id) {
      fail((await sb.from(table).delete().eq('id', id)).error);
    },
    async removeWhere(table, col, values) {
      for (let i = 0; i < values.length; i += 100) fail((await sb.from(table).delete().in(col, values.slice(i, i + 100))).error);
    },
    async setPassword(studentId, password) {
      if (secure) fail((await sb.rpc('al_set_password', { p_student: studentId, p_password: password })).error);
      else fail((await sb.from('students').update({ password }).eq('id', studentId)).error);
    },
    async setTeacherPassword(oldPw, newPw) {
      if (!secure) throw new Error('Disponível depois de aplicar o script de segurança.');
      const { data, error } = await sb.rpc('al_set_teacher_password', { p_old: oldPw, p_new: newPw });
      fail(error);
      if (data === false) throw new Error('A senha atual não confere.');
    },
  };
}
