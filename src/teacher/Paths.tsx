import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Route, Search, Send, Trash2 } from 'lucide-react';
import { useApp, uid } from '../lib/app';
import type { PathDoc } from '../types';
import { typeMeta } from '../activities/registry';
import { Empty, Field, Modal, Switch, confirmBox, cx, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import type { Nav } from './TeacherApp';

export function Paths({ nav }: { nav: Nav }) {
  const { paths, contents, savePath, deleteContent, assignments, students } = useApp();
  const [ed, setEd] = useState<PathDoc | null>(null);
  const [q, setQ] = useState('');
  const get = (id: string) => contents.find((c) => c.id === id);
  const valid = (p: PathDoc) => p.items.map(get).filter((x): x is NonNullable<typeof x> => !!x);
  const mv = (i: number, d: number) => { const l = [...ed!.items]; [l[i], l[i + d]] = [l[i + d], l[i]]; setEd({ ...ed!, items: l }); };
  return (
    <div className="mx-auto max-w-[1000px]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Trilhas</h1><button className="btn btn-main" onClick={() => setEd({ id: uid('path'), title: '', description: '', items: [], sequential: true })}><Plus className="size-4" />Nova trilha</button></div>
      <p className="mb-6 max-w-2xl text-mute">Uma trilha é um conjunto de atividades em ordem. Monte uma vez e envie para quantos alunos quiser, agora ou no próximo semestre.</p>
      {!paths.length && <Empty icon={<Route className="size-6" />} title="Nenhuma trilha ainda" text="Exemplo: “Primeiros passos”, com coordenadas, movimentos das peças e mates em um." />}
      <ul className="space-y-6">{paths.map((p) => { const l = valid(p); const who = new Set(assignments.filter((a) => a.sub.pathId === p.id && students.some((s) => s.id === a.studentId)).map((a) => a.studentId)).size; return (
        <li key={p.id} className="border-b border-line pb-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{p.title}</h2><p className="text-sm text-mute">{p.description || plural(l.length, 'atividade', 'atividades')}{who ? `. Enviada para ${plural(who, 'aluno', 'alunos')}` : ''}</p></div><div className="flex gap-2"><button className="btn btn-line btn-sm" onClick={() => setEd(p)}>Editar</button><button className="btn btn-main btn-sm" disabled={!l.length} onClick={() => nav.send(l, { path: p })}><Send className="size-4" />Enviar</button></div></div>
          <ol className="noscroll mt-3 flex items-center overflow-x-auto pb-1">{l.map((c, i) => { const m = typeMeta(c.type); return <li key={i} className="flex shrink-0 items-center">{i > 0 && <span className="h-1 w-6 bg-line" />}<span className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-medium" style={{ background: m.bg, color: m.color }}><span className="grid size-8 place-items-center rounded-full bg-white"><m.icon className="size-4" /></span><span className="max-w-[180px] truncate">{c.title}</span></span></li>; })}</ol></li>); })}</ul>
      {ed && (
        <Modal wide="xl" title={paths.some((p) => p.id === ed.id) ? 'Editar trilha' : 'Nova trilha'} onClose={() => setEd(null)} footer={<>{paths.some((p) => p.id === ed.id) && <button className="btn btn-ghost mr-auto text-bad" onClick={async () => { if (await confirmBox('Excluir a trilha?', 'As atividades continuam na biblioteca e os alunos mantêm o que já receberam.', 'Excluir', true)) { deleteContent([ed.id]); setEd(null); } }}><Trash2 className="size-4" />Excluir</button>}<button className="btn btn-main" disabled={!ed.title.trim() || !ed.items.length} onClick={() => { savePath({ ...ed, title: ed.title.trim() }); setEd(null); toast('Trilha salva'); }}>Salvar trilha</button></>}>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4"><Field label="Nome"><input className="field" value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} placeholder="Ex.: Primeiros passos" /></Field><Field label="Descrição"><input className="field" value={ed.description} onChange={(e) => setEd({ ...ed, description: e.target.value })} /></Field><Switch on={ed.sequential} onChange={(sequential) => setEd({ ...ed, sequential })} label="Liberar uma de cada vez" hint="A próxima abre quando o aluno termina a anterior" />
              <div><p className="label">Na trilha ({ed.items.length})</p>{!ed.items.length && <p className="rounded-xl bg-wash p-4 text-sm text-mute">Toque nas atividades ao lado para adicionar, na ordem.</p>}<ol className="space-y-1">{ed.items.map((id, i) => { const c = get(id); const m = typeMeta(c?.type ?? ''); return <li key={id + i} className="flex items-center gap-2 rounded-lg bg-wash py-1 pl-3"><b className="w-5 text-sm tabular-nums text-mute">{i + 1}</b><m.icon className="size-4 shrink-0" style={{ color: m.color }} /><span className="min-w-0 flex-1 truncate text-sm font-medium">{c?.title ?? 'Atividade excluída'}</span><button className="btn btn-ghost btn-sm !px-2" aria-label="Subir" disabled={!i} onClick={() => mv(i, -1)}><ArrowUp className="size-4" /></button><button className="btn btn-ghost btn-sm !px-2" aria-label="Descer" disabled={i === ed.items.length - 1} onClick={() => mv(i, 1)}><ArrowDown className="size-4" /></button><button className="btn btn-ghost btn-sm !px-2" aria-label="Tirar da trilha" onClick={() => setEd({ ...ed, items: ed.items.filter((_, k) => k !== i) })}><Trash2 className="size-4" /></button></li>; })}</ol></div></div>
            <div><label className="relative mb-2 block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" /><input className="field !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar atividade" aria-label="Buscar atividade" /></label>
              <ul className="slim max-h-[420px] space-y-0.5 overflow-y-auto">{contents.filter((c) => c.title.toLowerCase().includes(q.toLowerCase())).map((c) => { const m = typeMeta(c.type); const on = ed.items.includes(c.id); return <li key={c.id}><button disabled={on} onClick={() => setEd({ ...ed, items: [...ed.items, c.id] })} className={cx('flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-wash', on && 'opacity-40')}><m.icon className="size-4 shrink-0" style={{ color: m.color }} /><span className="min-w-0 flex-1 truncate text-sm">{c.title}</span><Plus className="size-4 text-mute" /></button></li>; })}</ul></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
