/** Acesso aos dados. Duas implementações: Supabase (uso real) e local (demonstração). */
export interface Session { role: 'teacher' | 'student'; studentId?: string; token?: string }
export interface Backend {
  demo: boolean;
  /** true quando o banco está com o script de segurança aplicado */
  secure: () => boolean;
  login(name: string, password: string): Promise<Session | null>;
  /** Retoma uma sessão guardada. Devolve false se ela não vale mais. */
  resume(s: Session): Promise<boolean>;
  logout(): Promise<void>;
  rows(table: string, cols?: string, filter?: [string, string]): Promise<any[]>;
  insert(table: string, rows: any[]): Promise<void>;
  update(table: string, id: string, patch: any): Promise<void>;
  remove(table: string, id: string): Promise<void>;
  removeWhere(table: string, col: string, values: string[]): Promise<void>;
  setPassword(studentId: string, password: string): Promise<void>;
  setTeacherPassword?(oldPw: string, newPw: string): Promise<void>;
}

let inst: Promise<Backend> | null = null;
export function backend(): Promise<Backend> {
  return (inst ??= import.meta.env.VITE_DEMO === '1'
    ? import('./db.demo').then((m) => m.demoBackend())
    : import('./db.supabase').then((m) => m.supabaseBackend()));
}
