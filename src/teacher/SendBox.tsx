import { useMemo, useState } from 'react';
import { Check, Send } from 'lucide-react';
import type { ContentItem, PathDoc } from '../types';
import { useApp } from '../lib/app';
import { Face } from '../avatar/Figure';
import { Field, Modal, cx, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import { today } from '../lib/progress';
import { typeMeta } from '../activities/registry';

/** Envia atividades (ou uma trilha) para alunos e turmas. */
export function SendBox({ contents, path, preset = [], onClose, onSent }: { contents: ContentItem[]; path?: PathDoc; preset?: string[]; onClose: () => void; onSent?: () => void }) {
  const { students, classes, assignments, assign } = useApp();
  const [sel, setSel] = useState<string[]>(preset);
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const ids = contents.map((c) => c.id);
  const has = useMemo(() => { const m = new Map<string, { p: number; d: number }>(); for (const s of students) { const a = assignments.filter((x) => x.studentId === s.id && ids.includes(x.contentId)); m.set(s.id, { p: new Set(a.filter((x) => x.status === 'pending').map((x) => x.contentId)).size, d: new Set(a.filter((x) => x.status === 'completed').map((x) => x.contentId)).size }); } return m; }, [students, assignments]); // eslint-disable-line react-hooks/exhaustive-deps
  const tog = (l: string[]) => setSel((s) => (l.every((x) => s.includes(x)) ? s.filter((x) => !l.includes(x)) : [...new Set([...s, ...l])]));
  const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return today(d); };
  const send = () => {
    const n = assign(ids, sel, { due: due || undefined, note: note.trim() || undefined, path });
    toast(n ? `${plural(n, 'tarefa enviada', 'tarefas enviadas')}` : 'Todos já estavam com essas atividades em aberto');
    onSent?.();
    onClose();
  };
  return (
    <Modal wide title={path ? `Enviar trilha: ${path.title}` : contents.length === 1 ? `Enviar: ${contents[0].title}` : `Enviar ${contents.length} atividades`} onClose={onClose}
      footer={<button className="btn btn-main min-h-12 w-full text-base sm:w-auto" disabled={!sel.length || !ids.length} onClick={send}><Send className="size-4" />{sel.length ? `Enviar para ${plural(sel.length, 'aluno', 'alunos')}` : 'Escolha os alunos'}</button>}>
      {contents.length > 1 && <div className="mb-4 flex flex-wrap gap-1.5">{contents.map((c, i) => { const m = typeMeta(c.type); return <span key={c.id} className="chip" style={{ background: m.bg, color: m.color }}>{path && `${i + 1}. `}{c.title}</span>; })}</div>}
      <div className="mb-3 flex flex-wrap gap-2"><button className={cx('btn btn-sm', sel.length === students.length && students.length ? 'btn-main' : 'btn-line')} onClick={() => tog(students.map((s) => s.id))}>Todos</button>{classes.map((c) => { const l = c.studentIds.filter((x) => students.some((s) => s.id === x)); const on = l.length > 0 && l.every((x) => sel.includes(x)); return <button key={c.id} disabled={!l.length} className={cx('btn btn-sm', on ? 'btn-main' : 'btn-line')} onClick={() => tog(l)}>{c.title} ({l.length})</button>; })}</div>
      <div className="grid gap-1.5 sm:grid-cols-2">{students.map((s) => { const on = sel.includes(s.id); const h = has.get(s.id)!; return <button key={s.id} type="button" role="checkbox" aria-checked={on} onClick={() => tog([s.id])} className={cx('flex items-center gap-3 rounded-xl border-2 p-2 pr-3 text-left', on ? 'border-court bg-[#f2f5fe]' : 'border-line hover:border-[#b7c1dd]')}><Face student={s} size={38} /><span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{s.name}</b><span className="block truncate text-[13px] text-mute">{h.p ? (ids.length === 1 ? 'Já está em aberto' : `${h.p} já em aberto`) : h.d ? (ids.length === 1 ? 'Já fez; vai refazer' : `${h.d} já feitas`) : s.level}</span></span><span className={cx('grid size-6 place-items-center rounded-md border-2', on ? 'border-court bg-court text-white' : 'border-[#c3cadd] text-transparent')}><Check className="size-4" /></span></button>; })}</div>
      {!students.length && <p className="rounded-xl bg-wash p-5 text-center text-mute">Cadastre um aluno primeiro.</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><p className="label">Prazo (opcional)</p><input type="date" className="field" min={today()} value={due} onChange={(e) => setDue(e.target.value)} aria-label="Prazo" /><div className="mt-2 flex gap-1.5">{([[1, 'Amanhã'], [3, '3 dias'], [7, '1 semana']] as const).map(([n, l]) => <button key={n} type="button" className={cx('btn btn-sm', due === plus(n) ? 'btn-main' : 'btn-line')} onClick={() => setDue(due === plus(n) ? '' : plus(n))}>{l}</button>)}</div></div>
        <Field label="Recado (opcional)"><textarea className="field" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Aparece no começo da atividade" /></Field>
      </div>
    </Modal>
  );
}
