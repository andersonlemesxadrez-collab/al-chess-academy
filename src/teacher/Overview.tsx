import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Clock, Layers, Moon, Plus, Send } from 'lucide-react';
import { useApp } from '../lib/app';
import { daysBetween, liveStreak } from '../lib/progress';
import { Face } from '../avatar/Figure';
import { Bar, Empty, cx, fmtDate, plural } from '../ui/kit';
import { typeMeta } from '../activities/registry';
import { Streak } from '../student/bits';
import type { Student } from '../types';
import type { Nav } from './TeacherApp';

export function useStats() {
  const { assignments, games, contents } = useApp();
  return useMemo(() => {
    const ok = new Set(contents.map((c) => c.id));
    const of = (s: Student) => {
      const a = assignments.filter((x) => x.studentId === s.id && ok.has(x.contentId));
      const done = a.filter((x) => x.status === 'completed');
      const pend = a.filter((x) => x.status === 'pending');
      const late = pend.filter((x) => x.sub.due && daysBetween(x.sub.due) > 0);
      const sc = done.filter((x) => x.score !== undefined).slice(-12);
      const g = games.filter((x) => x.studentId === s.id);
      const acc = g.map((x) => x.diagnostics?.accuracy?.[x.playerColor]).filter((x): x is number => typeof x === 'number').slice(0, 8);
      const dates = [...done.map((x) => x.completedAt), ...g.map((x) => x.finishedAt)].filter(Boolean).sort();
      const lastAt = dates[dates.length - 1];
      return { a, done, pend, late, g, avg: sc.length ? Math.round(sc.reduce((t, x) => t + (x.score ?? 0), 0) / sc.length) : null, acc: acc.length ? Math.round(acc.reduce((t, x) => t + x, 0) / acc.length) : null, last: lastAt, idle: lastAt ? daysBetween(new Date(lastAt).toLocaleDateString('sv')) : Infinity };
    };
    return of;
  }, [assignments, games, contents]);
}

export function Overview({ nav }: { nav: Nav }) {
  const { students, assignments, contents, games } = useApp();
  const of = useStats();
  const rows = students.map((s) => ({ s, t: of(s) }));
  const review = assignments.filter((a) => a.status === 'completed' && a.sub.needsReview && !a.sub.feedback && contents.some((c) => c.id === a.contentId) && students.some((s) => s.id === a.studentId));
  const late = rows.filter((r) => r.t.late.length);
  const idle = rows.filter((r) => r.t.idle >= 7);
  const free = rows.filter((r) => !r.t.pend.length);
  const feed = [
    ...assignments.filter((a) => a.completedAt).map((a) => ({ at: a.completedAt!, sid: a.studentId, text: contents.find((c) => c.id === a.contentId)?.title, score: a.score, type: contents.find((c) => c.id === a.contentId)?.type ?? '', aid: a.id })),
    ...games.filter((g) => !g.assignmentId).map((g) => ({ at: g.finishedAt, sid: g.studentId, text: `Partida livre contra ${g.level?.replace(/ \(.*/, '') ?? 'o robô'}`, score: undefined, type: 'bot_match', aid: '' })),
  ].filter((x) => x.text && students.some((s) => s.id === x.sid)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 9);
  const h = new Date().getHours();
  const Todo = ({ I, n, t, d, on, tone }: { I: typeof Clock; n: number; t: string; d: string; on: () => void; tone: string }) => <button onClick={on} className="flex items-center gap-4 rounded-2xl p-4 text-left transition-transform active:scale-[.99]" style={{ background: tone }}><span className="text-4xl font-semibold tabular-nums">{n}</span><span className="min-w-0 flex-1"><b className="block font-semibold leading-tight">{t}</b><span className="block truncate text-[13px]">{d}</span></span><I className="size-6 shrink-0 opacity-60" /></button>;
  const names = (l: typeof rows) => l.slice(0, 3).map((r) => r.s.name.split(' ')[0]).join(', ') + (l.length > 3 ? ` e mais ${l.length - 3}` : '');
  if (!students.length && !contents.length) return <Empty icon={<Layers className="size-7" />} title="Vamos montar a sua escola" text="Cadastre os alunos e crie a primeira atividade. Dá para começar colando um PGN."><button className="btn btn-main" onClick={() => nav.go('students', 'new')}>Cadastrar aluno</button><button className="btn btn-line" onClick={nav.create}>Criar atividade</button></Empty>;
  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold leading-tight">{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, professor</h1><p className="text-mute">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Todo I={ArrowRight} n={review.length} t="Para corrigir" d={review.length ? 'Comentários e respostas esperando' : 'Tudo em dia'} on={() => nav.go('inbox')} tone={review.length ? '#fde7a8' : '#f3f5fb'} />
        <Todo I={Clock} n={late.length} t={late.length === 1 ? 'Aluno com atraso' : 'Alunos com atraso'} d={late.length ? names(late) : 'Ninguém atrasado'} on={() => nav.go('students', 'f:late')} tone={late.length ? '#fbdcd7' : '#f3f5fb'} />
        <Todo I={Moon} n={idle.length} t="Sem treinar há 7 dias" d={idle.length ? names(idle) : 'Todos ativos'} on={() => nav.go('students', 'f:idle')} tone={idle.length ? '#e3e6f6' : '#f3f5fb'} />
        <Todo I={Send} n={free.length} t="Sem tarefa em aberto" d={free.length ? names(free) : 'Todos têm o que fazer'} on={() => nav.go('students', 'f:free')} tone={free.length ? '#dcebfb' : '#f3f5fb'} />
      </div>
      <div className="grid gap-8 xl:grid-cols-[1.6fr_1fr]">
        <section className="min-w-0">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-xl font-semibold">Turma</h2><button className="btn btn-ghost btn-sm" onClick={() => nav.go('students')}>Ver todos</button></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b border-line text-left text-[13px] text-mute"><th className="py-2 font-medium">Aluno</th><th className="font-medium">Tarefas</th><th className="text-right font-medium">Nota média</th><th className="text-right font-medium">Precisão</th><th className="pr-1 text-right font-medium">Último treino</th></tr></thead>
            <tbody>{rows.map(({ s, t }) => <tr key={s.id} className="cursor-pointer border-b border-line hover:bg-wash" onClick={() => nav.go('students', s.id)}><td className="py-2"><button className="flex items-center gap-3 text-left font-semibold"><Face student={s} size={38} />{s.name}</button></td><td className="w-44 pr-6"><div className="flex items-center gap-2"><Bar className="flex-1" pct={t.a.length ? (t.done.length / t.a.length) * 100 : 0} color={t.late.length ? 'var(--color-bad)' : 'var(--color-ok)'} /><span className="w-11 text-right tabular-nums text-mute">{t.done.length}/{t.a.length}</span></div></td><td className="text-right font-medium tabular-nums">{t.avg ?? '–'}</td><td className="text-right tabular-nums">{t.acc !== null ? `${t.acc}%` : '–'}</td><td className={cx('pr-1 text-right', t.idle >= 7 && 'text-bad')}>{t.last ? (t.idle <= 0 ? 'Hoje' : t.idle === 1 ? 'Ontem' : `${t.idle} dias`) : 'Nunca'}</td></tr>)}</tbody></table></div>
          {!students.length && <button className="btn btn-main mt-4" onClick={() => nav.go('students', 'new')}><Plus className="size-4" />Cadastrar aluno</button>}
        </section>
        <section><h2 className="mb-2 text-xl font-semibold">Últimas atividades</h2>
          {feed.length ? <ul className="divide-y divide-line">{feed.map((f, i) => { const s = students.find((x) => x.id === f.sid)!; const m = typeMeta(f.type); return <li key={i} className="flex items-center gap-3 py-2.5"><Face student={s} size={34} /><span className="min-w-0 flex-1 text-sm"><b className="font-semibold">{s.name.split(' ')[0]}</b> <span className="text-mute">terminou</span> <span className="block truncate">{f.text}</span></span><span className="shrink-0 text-right text-[13px] text-mute">{f.score !== undefined && <b className="block font-semibold" style={{ color: m.color }}>{f.score}</b>}{fmtDate(f.at)}</span></li>; })}</ul> : <p className="rounded-2xl bg-wash p-6 text-center text-sm text-mute">Quando os alunos treinarem, aparece aqui.</p>}
        </section>
      </div>
    </div>
  );
}
export { Streak, CheckCircle2, liveStreak, plural };
