import { useMemo, useState } from 'react';
import { Check, Copy, Pencil, Play, Plus, Route, Search, Send, Trash2, X } from 'lucide-react';
import { useApp, uid } from '../lib/app';
import { TYPES, coverFen, summary, typeMeta } from '../activities/registry';
import { Player } from '../activities/Player';
import { ShellCtx } from '../activities/Shell';
import { RewardOverlay } from '../student/bits';
import { MiniBoard } from '../board/Board';
import { Face } from '../avatar/Figure';
import { Empty, Modal, Stars, confirmBox, cx, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import type { ContentItem } from '../types';
import type { Nav } from './TeacherApp';

export function Library({ nav, forId }: { nav: Nav; forId?: string }) {
  const { students, contents, assignments, saveContent, addContents, deleteContent, savePath } = useApp();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<'new' | 'az' | 'used' | 'diff'>('new');
  const [sel, setSel] = useState<string[]>([]);
  const [test, setTest] = useState<ContentItem | null>(null);
  const [more, setMore] = useState(48);
  const [catBox, setCatBox] = useState<string | null>(null);
  const used = useMemo(() => { const m = new Map<string, Set<string>>(); assignments.forEach((a) => m.set(a.contentId, (m.get(a.contentId) ?? new Set()).add(a.studentId))); return m; }, [assignments]);
  const cats = [...new Set(contents.map((c) => c.category).filter((x): x is string => !!x))].sort();
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const list = useMemo(() => {
    const t = norm(q.trim());
    const l = contents.filter((c) => (!type || c.type === type) && (!cat || c.category === cat) && (!t || norm([c.title, c.description, c.category, ...(c.tags ?? [])].join(' ')).includes(t)));
    if (sort === 'az') l.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
    if (sort === 'diff') l.sort((a, b) => a.difficulty - b.difficulty);
    if (sort === 'used') l.sort((a, b) => (used.get(b.id)?.size ?? 0) - (used.get(a.id)?.size ?? 0));
    return l;
  }, [contents, q, type, cat, sort, used]);
  const chosen = sel.map((id) => contents.find((c) => c.id === id)).filter((x): x is ContentItem => !!x);
  const tog = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const dup = (l: ContentItem[]) => { addContents(l.map((c) => ({ ...structuredClone(c), id: undefined, title: `${c.title} (cópia)`, createdAt: undefined }))); toast(plural(l.length, 'cópia criada', 'cópias criadas')); setSel([]); };
  const starter = async () => {
    const { STARTER, STARTER_PATHS } = await import('../data/starter');
    const made = addContents(STARTER.map((x) => ({ ...x, key: undefined })));
    STARTER_PATHS.forEach((p) => savePath({ id: uid('path'), title: p.title, description: p.description, sequential: true, items: p.keys.map((k) => made[STARTER.findIndex((x) => x.key === k)].id) }));
    toast(`${made.length} atividades e ${STARTER_PATHS.length} trilhas adicionadas`);
  };
  const del = async (l: ContentItem[]) => {
    const open = assignments.filter((a) => l.some((c) => c.id === a.contentId)).length;
    if (await confirmBox(l.length === 1 ? `Excluir “${l[0].title}”?` : `Excluir ${l.length} atividades?`, open ? `${plural(open, 'registro de aluno', 'registros de alunos')} com essa atividade também some, inclusive as notas. Não dá para desfazer.` : 'Não dá para desfazer.', 'Excluir', true)) { deleteContent(l.map((c) => c.id)); setSel([]); toast('Excluído'); }
  };
  const who = students.find((s) => s.id === forId);
  const preset = who ? [who.id] : undefined;
  const has = new Set(assignments.filter((a) => a.studentId === forId).map((a) => a.contentId));
  const types = TYPES.filter((t) => contents.some((c) => c.type === t.id));
  return (
    <div className="mx-auto max-w-[1240px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Atividades <span className="font-normal text-mute">{contents.length}</span></h1><button className="btn btn-main" onClick={nav.create}><Plus className="size-4" />Novo material</button></div>
      {who && <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#e7edfd] p-3"><Face student={who} size={40} /><p className="flex-1 text-sm"><b className="font-semibold">Escolhendo para {who.name}.</b> {who.weaknesses[0] ? `Ponto a trabalhar: ${who.weaknesses[0].toLowerCase()}.` : `Nível ${who.level.toLowerCase()}.`}</p><button className="btn btn-ghost btn-sm" onClick={() => nav.go('library')}>Ver sem filtro</button></div>}
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" /><input className="field !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por título, tema ou etiqueta" aria-label="Buscar atividades" /></label>
        <select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria"><option value="">Todas as categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="field !w-auto" value={sort} onChange={(e) => setSort(e.target.value as 'new')} aria-label="Ordenar"><option value="new">Mais novas</option><option value="az">A a Z</option><option value="diff">Mais fáceis</option><option value="used">Mais usadas</option></select>
      </div>
      <div className="noscroll -mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-1"><button className={cx('btn btn-sm', !type ? 'btn-main' : 'btn-line')} onClick={() => setType('')}>Todas</button>{types.map((t) => <button key={t.id} className={cx('btn btn-sm', type === t.id ? 'btn-main' : 'btn-line')} onClick={() => setType(type === t.id ? '' : t.id)}><t.icon className="size-4" />{t.name}</button>)}</div>
      {!list.length ? <Empty icon={<Search className="size-6" />} title={contents.length ? 'Nada com esses filtros' : 'Sua biblioteca está vazia'} text={contents.length ? 'Tente outra palavra ou limpe os filtros.' : 'Cole um PGN, uma lista de posições ou comece do zero.'}>{contents.length ? <button className="btn btn-line" onClick={() => { setQ(''); setType(''); setCat(''); }}>Limpar filtros</button> : <><button className="btn btn-main" onClick={nav.create}>Criar a primeira</button><button className="btn btn-line" onClick={starter}>Adicionar biblioteca inicial</button></>}</Empty> : (
        <ul className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
          {list.slice(0, more).map((c) => {
            const m = typeMeta(c.type);
            const fen = coverFen(c);
            const on = sel.includes(c.id);
            const n = used.get(c.id)?.size ?? 0;
            return (
              <li key={c.id} className={cx('group relative flex gap-3 border-b border-line py-3', on && 'rounded-xl bg-[#f2f5fe]')}>
                <button className="relative w-20 shrink-0 self-start" role="checkbox" aria-checked={on} aria-label={`Selecionar ${c.title}`} onClick={() => tog(c.id)}>{fen ? <MiniBoard fen={fen} className="!rounded-lg" /> : <span className="grid aspect-square place-items-center rounded-lg" style={{ background: m.bg, color: m.color }}><m.icon className="size-8" /></span>}<span className={cx('absolute left-1 top-1 grid size-6 place-items-center rounded-md border-2', on ? 'border-court bg-court text-white' : cx('border-[#8d97b8] bg-white text-transparent', sel.length ? '' : 'md:opacity-0 md:group-hover:opacity-100'))}><Check className="size-4" /></span></button>
                <div className="min-w-0 flex-1">
                  <button className="block w-full text-left" onClick={() => nav.edit(c as never)}><span className="flex items-center gap-1 text-[13px] font-medium" style={{ color: m.color }}><m.icon className="size-3.5" />{m.name}</span><b className="line-clamp-2 font-semibold leading-snug">{c.title}</b><span className="line-clamp-1 text-[13px] text-mute">{summary(c)}</span></button>
                  <div className="mt-1 flex items-center gap-2 text-[13px] text-mute"><Stars n={c.difficulty} size={12} />{who && has.has(c.id) ? `${who.name.split(' ')[0]} já recebeu` : n ? plural(n, 'aluno', 'alunos') : 'Não enviada'}</div>
                  <div className="mt-1.5 flex gap-1"><button className="btn btn-soft btn-sm" onClick={() => nav.send([c], { preset })}><Send className="size-3.5" />Enviar</button><button className="btn btn-ghost btn-sm !px-2" aria-label="Editar" title="Editar" onClick={() => nav.edit(c as never)}><Pencil className="size-4" /></button><button className="btn btn-ghost btn-sm !px-2" aria-label="Testar como aluno" title="Testar como aluno" onClick={() => setTest(c)}><Play className="size-4" /></button><button className="btn btn-ghost btn-sm !px-2" aria-label="Duplicar" title="Duplicar" onClick={() => dup([c])}><Copy className="size-4" /></button><button className="btn btn-ghost btn-sm !px-2" aria-label="Excluir" title="Excluir" onClick={() => del([c])}><Trash2 className="size-4" /></button></div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > more && <div className="pt-5 text-center"><button className="btn btn-line" onClick={() => setMore(more + 48)}>Mostrar mais {Math.min(48, list.length - more)}</button></div>}
      {sel.length > 0 && (
        <div className="sheet fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-2xl bg-ink p-3 text-white md:left-[240px]">
          <b className="mr-auto pl-2 font-semibold">{plural(sel.length, 'selecionada', 'selecionadas')}</b>
          <button className="btn btn-gold btn-sm" onClick={() => nav.send(chosen, { preset })}><Send className="size-4" />Enviar</button>
          <button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => { savePath({ id: uid('path'), title: 'Nova trilha', description: '', items: sel, sequential: true }); setSel([]); nav.go('paths'); toast('Trilha criada. Dê um nome a ela.'); }}><Route className="size-4" />Virar trilha</button>
          <button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => setCatBox('')}>Categoria</button>
          <button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => dup(chosen)} aria-label="Duplicar"><Copy className="size-4" /></button>
          <button className="btn btn-sm bg-white/12 hover:bg-white/20" onClick={() => del(chosen)} aria-label="Excluir"><Trash2 className="size-4" /></button>
          <button className="btn btn-sm" onClick={() => setSel([])} aria-label="Cancelar seleção"><X className="size-5" /></button>
        </div>
      )}
      {catBox !== null && <Modal title="Mudar categoria" onClose={() => setCatBox(null)} footer={<button className="btn btn-main" disabled={!catBox.trim()} onClick={() => { chosen.forEach((c) => saveContent({ ...c, category: catBox.trim() })); setCatBox(null); setSel([]); toast('Categoria alterada'); }}>Aplicar</button>}><input className="field" list="cats2" value={catBox} onChange={(e) => setCatBox(e.target.value)} placeholder="Escolha ou escreva uma nova" aria-label="Categoria" /><datalist id="cats2">{cats.map((c) => <option key={c} value={c} />)}</datalist></Modal>}
      {test && <div className="fixed inset-0 z-[90] overflow-y-auto bg-white"><p className="bg-gold px-4 py-2 text-center text-sm font-semibold">Testando como aluno. Nada é registrado.</p><ShellCtx.Provider value={{ embedded: true }}><Player content={test} onExit={() => setTest(null)} /></ShellCtx.Provider><RewardOverlay onDone={() => test.type !== 'bot_match' && setTest(null)} /></div>}
    </div>
  );
}
