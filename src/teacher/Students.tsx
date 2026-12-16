import { useEffect, useState } from 'react';
import { ArrowLeft, Crosshair, Eye, ExternalLink, KeyRound, Pencil, Plus, Printer, RotateCcw, Search, Send, Trash2, Users } from 'lucide-react';
import { useApp, uid } from '../lib/app';
import type { Assignment, ClassDoc, GameRecord, Student } from '../types';
import { Face, Live, studentSubject } from '../avatar/Figure';
import { Bar, Empty, Field, Modal, Seg, Switch, confirmBox, cx, fmtDate, fmtDur, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import { typeMeta } from '../activities/registry';
import { dueInfo } from '../student/StudentApp';
import { liveStreak, rankProgress } from '../lib/progress';
import { studentLevel } from '../activities/BotMatch';
import { WEAKNESS_TIP, puzzlesFromGame } from '../lib/analysis';
import { openingName } from '../lib/openings';
import { useStats } from './Overview';
import { blank } from './Create';
import type { Nav } from './TeacherApp';

const LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];
const pw = () => { const a = ['torre', 'bispo', 'cavalo', 'dama', 'peao', 'roque', 'xeque', 'mate']; return a[Math.floor(Math.random() * a.length)] + (10 + Math.floor(Math.random() * 90)); };

export function StudentsPage({ nav, open }: { nav: Nav; open?: string }) {
  const { students, classes, saveClass, deleteContent } = useApp();
  const of = useStats();
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [flt, setFlt] = useState(open?.startsWith('f:') ? open.slice(2) : '');
  const [form, setForm] = useState<Student | 'new' | null>(open === 'new' ? 'new' : null);
  const [kl, setKl] = useState<ClassDoc | null>(null);
  useEffect(() => { if (open?.startsWith('f:')) setFlt(open.slice(2)); }, [open]);
  const s = students.find((x) => x.id === open);
  if (s) return <StudentPage s={s} nav={nav} />;
  const list = students.filter((x) => (!q || x.name.toLowerCase().includes(q.toLowerCase())) && (!cls || classes.find((c) => c.id === cls)?.studentIds.includes(x.id)) && (!flt || (flt === 'late' ? of(x).late.length > 0 : flt === 'idle' ? of(x).idle >= 7 : !of(x).pend.length)));
  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Alunos <span className="font-normal text-mute">{students.length}</span></h1><div className="flex gap-2"><button className="btn btn-line" onClick={() => setKl({ id: uid('class'), title: '', studentIds: [] })}><Users className="size-4" />Nova turma</button><button className="btn btn-main" onClick={() => setForm('new')}><Plus className="size-4" />Novo aluno</button></div></div>
      <div className="mb-5 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" /><input className="field !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar aluno" aria-label="Buscar aluno" /></label>
        <select className="field !w-auto" value={flt} onChange={(e) => setFlt(e.target.value)} aria-label="Situação"><option value="">Todas as situações</option><option value="late">Com atraso</option><option value="idle">Sem treinar há 7 dias</option><option value="free">Sem tarefa em aberto</option></select>
      </div>
      {classes.length > 0 && <div className="mb-5 flex flex-wrap gap-1.5"><button className={cx('btn btn-sm', !cls ? 'btn-main' : 'btn-line')} onClick={() => setCls('')}>Todos</button>{classes.map((c) => <button key={c.id} className={cx('btn btn-sm', cls === c.id ? 'btn-main' : 'btn-line')} onClick={() => setCls(cls === c.id ? '' : c.id)}>{c.title}</button>)}{cls && <button className="btn btn-ghost btn-sm" onClick={() => setKl(classes.find((c) => c.id === cls)!)}><Pencil className="size-4" />Editar turma</button>}</div>}
      {!list.length ? <Empty icon={<Users className="size-6" />} title={students.length ? 'Ninguém com esses filtros' : 'Nenhum aluno ainda'}>{!students.length && <button className="btn btn-main" onClick={() => setForm('new')}>Cadastrar aluno</button>}</Empty> : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map((x) => { const t = of(x); return (
          <li key={x.id} className="flex flex-col rounded-2xl border border-line p-4 hover:border-[#b7c1dd]">
            <button className="flex items-center gap-3 text-left" onClick={() => nav.go('students', x.id)}><Face student={x} size={58} /><span className="min-w-0"><b className="block truncate text-base font-semibold">{x.name}</b><span className="block text-[13px] text-mute">{[x.age && `${x.age} anos`, x.level].filter(Boolean).join(', ')}</span><span className="block text-[13px] text-mute">{x.rankName}</span></span></button>
            <div className="my-3 flex flex-wrap gap-1.5">{t.late.length > 0 && <span className="chip bg-badbg text-bad">{plural(t.late.length, 'atrasada', 'atrasadas')}</span>}<span className="chip bg-wash text-ink2">{t.pend.length ? `${t.pend.length} em aberto` : 'Sem tarefas'}</span>{t.avg !== null && <span className="chip bg-wash text-ink2">Nota {t.avg}</span>}{x.weaknesses[0] && <span className="chip bg-warnbg text-warn">{x.weaknesses[0]}</span>}</div>
            <div className="mt-auto flex gap-1.5"><button className="btn btn-soft btn-sm flex-1" onClick={() => nav.go('library', x.id)}>Escolher atividade</button><button className="btn btn-line btn-sm" onClick={() => nav.go('students', x.id)}>Abrir</button></div>
          </li>); })}</ul>
      )}
      {form && <StudentForm s={form === 'new' ? null : form} onClose={() => setForm(null)} />}
      {kl && <Modal title={classes.some((c) => c.id === kl.id) ? 'Editar turma' : 'Nova turma'} onClose={() => setKl(null)} footer={<>{classes.some((c) => c.id === kl.id) && <button className="btn btn-ghost mr-auto text-bad" onClick={async () => { if (await confirmBox('Excluir a turma?', 'Os alunos continuam cadastrados.', 'Excluir', true)) { deleteContent([kl.id]); setKl(null); setCls(''); } }}><Trash2 className="size-4" />Excluir</button>}<button className="btn btn-main" disabled={!kl.title.trim()} onClick={() => { saveClass({ ...kl, title: kl.title.trim() }); setKl(null); toast('Turma salva'); }}>Salvar turma</button></>}>
        <Field label="Nome"><input className="field" value={kl.title} onChange={(e) => setKl({ ...kl, title: e.target.value })} placeholder="Ex.: Terça, 18h" /></Field>
        <p className="label mt-4">Alunos</p><div className="space-y-1">{students.map((x) => <label key={x.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-wash"><input type="checkbox" className="size-5 accent-court" checked={kl.studentIds.includes(x.id)} onChange={(e) => setKl({ ...kl, studentIds: e.target.checked ? [...kl.studentIds, x.id] : kl.studentIds.filter((y) => y !== x.id) })} /><Face student={x} size={32} /><span className="text-sm font-medium">{x.name}</span></label>)}</div></Modal>}
    </div>
  );
}

function StudentForm({ s, onClose }: { s: Student | null; onClose: () => void }) {
  const { addStudent, updateStudent, setPassword, students } = useApp();
  const [f, setF] = useState({ name: s?.name ?? '', password: s ? '' : pw(), age: s?.age ?? 8, level: s?.level ?? 'Iniciante', kidsMode: s?.kidsMode ?? true, gender: s?.avatar.gender ?? ('m' as 'm' | 'f'), notes: s?.notes ?? '' });
  const [busy, setBusy] = useState(false);
  const dup = students.some((x) => x.id !== s?.id && x.name.trim().toLowerCase() === f.name.trim().toLowerCase());
  const save = async () => {
    setBusy(true);
    try {
      if (s) {
        updateStudent(s.id, { name: f.name.trim(), age: Number(f.age) || undefined, level: f.level, kidsMode: f.kidsMode, notes: f.notes, avatar: { ...s.avatar, gender: f.gender } });
        if (f.password.trim()) await setPassword(s.id, f.password.trim());
        toast('Dados salvos');
      } else {
        await addStudent({ ...f, age: Number(f.age) || undefined, password: f.password.trim() });
        toast(`${f.name.trim()} cadastrado. Senha: ${f.password.trim()}`, 'ok', { label: 'Ok', run: () => undefined });
      }
      onClose();
    } catch (e) { toast(`Não foi possível salvar: ${(e as Error).message}`, 'error'); }
    setBusy(false);
  };
  return (
    <Modal title={s ? 'Editar aluno' : 'Novo aluno'} onClose={onClose} footer={<button className="btn btn-main" disabled={busy || !f.name.trim() || dup || (!s && f.password.trim().length < 3)} onClick={save}>{s ? 'Salvar' : 'Cadastrar'}</button>}>
      <div className="space-y-4">
        <Field label="Nome" hint={dup ? 'Já existe um aluno com esse nome. O nome é usado para entrar, então precisa ser diferente.' : 'É com ele que o aluno entra no app.'}><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" /></Field>
        <Field label={s ? 'Nova senha' : 'Senha'} hint={s ? 'Deixe vazio para manter a atual.' : undefined}><span className="flex gap-2"><input className="field" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="off" /><button type="button" className="btn btn-line" onClick={() => setF({ ...f, password: pw() })}><KeyRound className="size-4" />Sortear</button></span></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Idade"><input type="number" min={4} max={99} className="field" value={f.age} onChange={(e) => setF({ ...f, age: Number(e.target.value) })} /></Field><Field label="Nível"><select className="field" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field></div>
        <div><p className="label">Boneco inicial</p><Seg label="Boneco" value={f.gender} onChange={(gender) => setF({ ...f, gender })} options={[{ id: 'm', label: 'Menino' }, { id: 'f', label: 'Menina' }]} /></div>
        <Switch on={f.kidsMode} onChange={(kidsMode) => setF({ ...f, kidsMode })} label="Modo lúdico" hint="Confete e comemorações" />
        <Field label="Suas anotações" hint="Não aparecem para o aluno no app."><textarea className="field" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function StudentPage({ s, nav }: { s: Student; nav: Nav }) {
  const { contents, setPreview, deleteStudent, unassign, reopen, addContents, assign } = useApp();
  const of = useStats();
  const t = of(s);
  const [tab, setTab] = useState<'tasks' | 'report' | 'games'>('tasks');
  const [form, setForm] = useState(false);
  const p = rankProgress(s.xp);
  const get = (a: Assignment) => contents.find((c) => c.id === a.contentId);
  const errs = t.g.filter((g) => g.diagnostics?.v === 2).slice(0, 10).flatMap((g) => puzzlesFromGame(g.moves, g.startFen, g.diagnostics, g.playerColor)).slice(0, 10);
  const fromErrors = () => {
    const [c] = addContents([{ ...blank('puzzle'), title: `Corrigindo os erros de ${s.name.split(' ')[0]}`, description: 'Estas posições vieram das suas partidas. Ache o lance que faltou.', category: 'Personalizadas', tags: [s.name], data: { items: errs } }]);
    assign([c.id], [s.id]);
    toast('Série criada e enviada', 'ok', { label: 'Conferir', run: () => nav.edit(c as never) });
  };
  const row = (a: Assignment) => { const c = get(a)!; const m = typeMeta(c.type); const d = dueInfo(a.sub.due); const done = a.status === 'completed'; return (
    <li key={a.id} className="flex items-center gap-3 border-b border-line py-2.5"><span className="grid size-10 shrink-0 place-items-center rounded-lg" style={{ background: m.bg, color: m.color }}><m.icon className="size-5" /></span><div className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{c.title}</b><span className="block truncate text-[13px] text-mute">{done ? `Feita em ${fmtDate(a.completedAt)}, ${fmtDur(a.timeSpentSeconds)}${a.firstTrySuccess && c.type === 'puzzle' ? ', de primeira' : ''}` : a.sub.progress ? 'Começou e ainda não terminou' : `Enviada em ${fmtDate(a.assignedAt)}`}</span></div>
      {d && !done && <span className={cx('chip hidden sm:inline-flex', d.tone)}>{d.text}</span>}{done && <b className="w-9 text-right text-lg font-semibold tabular-nums">{a.score ?? '–'}</b>}
      {done ? (['analysis', 'quiz', 'send_game', 'game'].includes(c.type) && <button className="btn btn-ghost btn-sm !px-2" aria-label="Ver respostas" title="Ver respostas" onClick={() => nav.go('inbox', a.id)}><Eye className="size-4" /></button>) : null}
      {done ? <button className="btn btn-ghost btn-sm !px-2" aria-label="Pedir para refazer" title="Pedir para refazer" onClick={async () => { if (await confirmBox('Pedir para refazer?', 'A atividade volta para a lista do aluno, sem novo prêmio.', 'Reabrir')) { reopen(a.id); toast('Atividade reaberta'); } }}><RotateCcw className="size-4" /></button> : <button className="btn btn-ghost btn-sm !px-2" aria-label="Retirar tarefa" title="Retirar tarefa" onClick={async () => { if (await confirmBox('Retirar esta tarefa?', `“${c.title}” sai da lista de ${s.name}.`, 'Retirar')) unassign(a.id); }}><Trash2 className="size-4" /></button>}
    </li>); };
  return (
    <div className="mx-auto max-w-[1080px]">
      <button className="noprint btn btn-ghost -ml-3 mb-2" onClick={() => nav.go('students')}><ArrowLeft className="size-4" />Alunos</button>
      <div className="relative mb-6 grid overflow-hidden rounded-3xl bg-ink text-white sm:grid-cols-[220px_1fr]">
        <div className="floor noprint" aria-hidden="true" />
        <div className="noprint relative h-52 sm:h-60"><Live subject={studentSubject(s.avatar)} className="absolute inset-0" label={`Boneco de ${s.name}`} /></div>
        <div className="relative flex flex-col justify-center gap-3 p-5">
          <div><h1 className="text-3xl font-semibold leading-tight">{s.name}</h1><p className="text-white/75">{[s.age && `${s.age} anos`, s.level, p.rank.name].filter(Boolean).join(', ')}</p>{s.notes && <p className="mt-1 max-w-xl text-sm text-white/75">{s.notes}</p>}</div>
          <dl className="flex flex-wrap gap-x-7 gap-y-2">{([['Concluídas', t.done.length], ['Nota média', t.avg ?? '–'], ['Precisão', t.acc !== null ? `${t.acc}%` : '–'], ['Força', studentLevel(s)], ['Dias seguidos', liveStreak(s)]] as const).map(([k, v]) => <div key={k}><dd className="text-2xl font-semibold tabular-nums">{v}</dd><dt className="text-[13px] text-white/70">{k}</dt></div>)}</dl>
          <div className="noprint flex flex-wrap gap-2"><button className="btn btn-gold btn-sm" onClick={() => nav.go('library', s.id)}><Send className="size-4" />Enviar atividade</button><button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => setPreview(s.id)}><ExternalLink className="size-4" />Ver como aluno</button><button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => setForm(true)}><Pencil className="size-4" />Editar</button><button className="btn btn-sm bg-white/12 hover:bg-white/20" aria-label="Excluir aluno" onClick={async () => { if (await confirmBox(`Excluir ${s.name}?`, 'O cadastro, as tarefas e o histórico dele serão apagados. Não dá para desfazer.', 'Excluir aluno', true)) { deleteStudent(s.id); nav.go('students'); } }}><Trash2 className="size-4" /></button></div>
        </div>
      </div>
      {errs.length >= 2 && <div className="noprint mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-[#fde7a8] p-4"><Crosshair className="size-7 shrink-0" /><p className="min-w-[200px] flex-1"><b className="block font-semibold">{errs.length} erros recentes viram exercícios</b><span className="text-sm">O app pega as posições em que {s.name.split(' ')[0]} errou nas partidas e monta uma série só para ele.</span></p><button className="btn btn-main" onClick={fromErrors}>Criar e enviar</button></div>}
      <div className="noprint mb-4 flex items-center justify-between gap-3"><Seg label="Mostrar" value={tab} onChange={setTab} options={[{ id: 'tasks', label: 'Tarefas' }, { id: 'report', label: 'Evolução' }, { id: 'games', label: `Partidas (${t.g.length})` }]} />{tab === 'report' && <button className="btn btn-line btn-sm" onClick={() => window.print()}><Printer className="size-4" />Imprimir</button>}</div>
      {tab === 'tasks' && <div className="grid gap-8 lg:grid-cols-2"><section><h2 className="mb-1 font-semibold">Em aberto ({t.pend.length})</h2>{t.pend.length ? <ul>{t.pend.map(row)}</ul> : <p className="rounded-xl bg-wash p-5 text-sm text-mute">Nenhuma tarefa em aberto.</p>}</section><section><h2 className="mb-1 font-semibold">Concluídas ({t.done.length})</h2>{t.done.length ? <ul className="slim max-h-[560px] overflow-y-auto">{[...t.done].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')).map(row)}</ul> : <p className="rounded-xl bg-wash p-5 text-sm text-mute">Ainda não concluiu nada.</p>}</section></div>}
      {tab === 'report' && <Report s={s} done={t.done} games={t.g} />}
      {tab === 'games' && <GameRows games={t.g} onOpen={(g) => nav.go('games', g.id)} />}
      {form && <StudentForm s={s} onClose={() => setForm(false)} />}
    </div>
  );
}

function Report({ s, done, games }: { s: Student; done: Assignment[]; games: GameRecord[] }) {
  const { contents } = useApp();
  const weeks = Array.from({ length: 8 }, (_, i) => { const e = new Date(); e.setDate(e.getDate() - (7 - i) * 7); const b = new Date(e); b.setDate(b.getDate() - 6); b.setHours(0, 0, 0, 0); e.setHours(23, 59, 59); const l = done.filter((a) => a.completedAt && new Date(a.completedAt) >= b && new Date(a.completedAt) <= e); return { label: fmtDate(b.toISOString(), { day: '2-digit', month: '2-digit' }), n: l.length }; });
  const mx = Math.max(1, ...weeks.map((w) => w.n));
  const by = new Map<string, number[]>();
  done.forEach((a) => { const c = contents.find((x) => x.id === a.contentId); if (c && a.score !== undefined) by.set(c.category ?? 'Geral', [...(by.get(c.category ?? 'Geral') ?? []), a.score]); });
  const cats = [...by].map(([k, v]) => ({ k, n: v.length, m: Math.round(v.reduce((a, b) => a + b, 0) / v.length) })).sort((a, b) => b.n - a.n);
  const acc = games.filter((g) => g.diagnostics?.accuracy).slice(0, 12).reverse().map((g) => ({ a: g.diagnostics.accuracy[g.playerColor] as number, r: g.result }));
  const time = done.reduce((x, a) => x + a.timeSpentSeconds, 0) + games.filter((g) => !g.assignmentId).reduce((x, g) => x + (g.durationSeconds ?? 0), 0);
  const w = { win: games.filter((g) => g.result === 'win').length, draw: games.filter((g) => g.result === 'draw').length, loss: games.filter((g) => g.result === 'loss').length };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section><h2 className="mb-3 font-semibold">Atividades por semana</h2><div className="flex h-40 items-end gap-2">{weeks.map((x, i) => <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-[12px] text-mute"><span className="font-semibold text-ink">{x.n || ''}</span><div className="w-full rounded-t-md" style={{ height: `${Math.max(2, (x.n / mx) * 100)}%`, background: i === 7 ? '#2f5bea' : '#b9c9f5' }} />{x.label}</div>)}</div><p className="mt-3 text-sm text-mute">Tempo total de estudo: {fmtDur(time)}</p></section>
      <section><h2 className="mb-3 font-semibold">Nota média por assunto</h2>{cats.length ? <div className="space-y-3">{cats.map((c) => <div key={c.k}><div className="flex justify-between text-sm"><span>{c.k} <span className="text-mute">({c.n})</span></span><b className="font-semibold tabular-nums">{c.m}</b></div><Bar pct={c.m} color={c.m >= 75 ? '#1e8a53' : c.m >= 55 ? '#d99a12' : '#c73a3a'} /></div>)}</div> : <p className="text-sm text-mute">Sem notas ainda.</p>}</section>
      <section><h2 className="mb-3 font-semibold">Precisão nas últimas partidas</h2>{acc.length ? <><div className="flex h-36 items-end gap-2">{acc.map((x, i) => <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-[12px]"><span className="tabular-nums">{x.a}</span><div className="w-full max-w-10 rounded-t-md" style={{ height: `${x.a}%`, background: x.r === 'win' ? '#1e8a53' : x.r === 'draw' ? '#8d97b8' : '#e08a7c' }} /></div>)}</div><p className="mt-2 text-[13px] text-mute">Verde: vitória. Cinza: empate. Vermelho: derrota. No total: {w.win} vitórias, {w.draw} empates, {w.loss} derrotas.</p></> : <p className="text-sm text-mute">Nenhuma partida analisada.</p>}</section>
      <section><h2 className="mb-3 font-semibold">O que trabalhar agora</h2>{s.weaknesses.length ? <ul className="space-y-3">{s.weaknesses.map((x, i) => <li key={x} className="rounded-xl bg-warnbg px-4 py-3"><b className="block text-sm font-semibold">{i + 1}. {x}</b><span className="text-sm">{WEAKNESS_TIP[x]}</span></li>)}</ul> : <p className="text-sm text-mute">Aparece depois das primeiras partidas contra o robô.</p>}</section>
    </div>
  );
}
const RES = { win: ['Vitória', 'bg-okbg text-ok'], loss: ['Derrota', 'bg-badbg text-bad'], draw: ['Empate', 'bg-wash text-mute'] } as const;
export function GameRows({ games, onOpen, names }: { games: GameRecord[]; onOpen: (g: GameRecord) => void; names?: (id: string) => string }) {
  if (!games.length) return <p className="rounded-xl bg-wash p-6 text-center text-sm text-mute">Nenhuma partida registrada.</p>;
  return <ul>{games.map((g) => <li key={g.id}><button onClick={() => onOpen(g)} className="flex w-full items-center gap-3 border-b border-line py-3 text-left hover:bg-wash"><span className={cx('chip w-[74px] justify-center', RES[g.result][1])}>{RES[g.result][0]}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{names ? `${names(g.studentId)} x ` : 'Contra '}{g.level?.replace(/ \(.*/, '') || 'Robô'}</b><span className="block truncate text-[13px] text-mute">{fmtDate(g.finishedAt)}, {g.playerColor === 'w' ? 'brancas' : 'pretas'}, {Math.ceil(g.moves.length / 2)} lances{!g.startFen && openingName(g.moves) ? `, ${openingName(g.moves)}` : g.startFen ? ', posição montada' : ''}</span></span>{g.diagnostics?.accuracy ? <span className="text-sm tabular-nums">{g.diagnostics.accuracy[g.playerColor]}%</span> : <span className="text-[13px] text-mute">Sem análise</span>}</button></li>)}</ul>;
}
