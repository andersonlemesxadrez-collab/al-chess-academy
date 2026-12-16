import { useEffect, useMemo, useState } from 'react';
import { BookCopy, Bot, ClipboardCheck, FlaskConical, GraduationCap, LayoutDashboard, LogOut, Menu, Plus, Route, Settings, Swords, X } from 'lucide-react';
import { useApp } from '../lib/app';
import type { ContentItem, PathDoc } from '../types';
import { cx } from '../ui/kit';
import { toast } from '../ui/toast';
import { Knight } from '../student/StudentApp';
import { EditorPage, NewMaterial, blank } from './Create';
import type { Draft } from './Create';
import { SendBox } from './SendBox';
import { Overview } from './Overview';
import { StudentsPage } from './Students';
import { Library } from './Library';
import { Paths } from './Paths';
import { Inbox, GamesPage } from './Inbox';
import { SettingsPage } from './SettingsPage';
import { Lab } from '../board/Lab';
import { DEFAULT_BOT } from '../lib/bot';

export type Page = 'home' | 'students' | 'library' | 'paths' | 'inbox' | 'games' | 'lab' | 'settings';
export interface Nav {
  go: (p: Page, id?: string) => void;
  create: () => void;
  edit: (d: Draft) => void;
  send: (c: ContentItem[], o?: { path?: PathDoc; preset?: string[] }) => void;
}

export function TeacherApp() {
  const { assignments, contents, logout, demo, secure } = useApp();
  const [page, setPage] = useState<Page>('home');
  const [arg, setArg] = useState<string | undefined>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [make, setMake] = useState(false);
  const [send, setSend] = useState<{ c: ContentItem[]; path?: PathDoc; preset?: string[] } | null>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [page, arg]);
  const review = assignments.filter((a) => a.status === 'completed' && a.sub.needsReview && !a.sub.feedback && contents.some((c) => c.id === a.contentId)).length;
  const nav: Nav = useMemo(() => ({ go: (p, id) => { setPage(p); setArg(id); setMenu(false); }, create: () => setMake(true), edit: setDraft, send: (c, o) => setSend({ c, ...o }) }), []);
  const items: { id: Page; name: string; I: typeof Route; n?: number }[] = [
    { id: 'home', name: 'Hoje', I: LayoutDashboard }, { id: 'students', name: 'Alunos', I: GraduationCap }, { id: 'library', name: 'Atividades', I: BookCopy }, { id: 'paths', name: 'Trilhas', I: Route },
    { id: 'inbox', name: 'Correções', I: ClipboardCheck, n: review }, { id: 'games', name: 'Partidas', I: Swords }, { id: 'lab', name: 'Tabuleiro', I: FlaskConical }, { id: 'settings', name: 'Ajustes', I: Settings },
  ];
  const link = (i: (typeof items)[number], dark = true) => (
    <button key={i.id} aria-current={page === i.id ? 'page' : undefined} onClick={() => nav.go(i.id)} className={cx('flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-medium', page === i.id ? (dark ? 'bg-white text-ink' : 'bg-[#e7edfd] text-court2') : dark ? 'text-white/80 hover:bg-white/10' : 'hover:bg-wash')}><i.I className="size-5 shrink-0" />{i.name}{!!i.n && <span className="ml-auto grid min-w-6 place-items-center rounded-full bg-gold px-1.5 text-[13px] font-semibold text-ink">{i.n}</span>}</button>
  );
  return (
    <div className="min-h-full md:grid md:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="noprint sticky top-0 hidden h-dvh flex-col bg-ink p-3 text-white md:flex">
        <p className="flex items-center gap-2.5 px-2 pb-5 pt-2 text-[15px] font-semibold leading-tight"><Knight size={32} />AL Chess Academy</p>
        <button className="btn btn-gold mb-4 min-h-12 w-full text-[15px]" onClick={() => setMake(true)}><Plus className="size-5" />Novo material</button>
        <nav className="space-y-1" aria-label="Principal">{items.map((i) => link(i))}</nav>
        <button className="mt-auto flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-white/80 hover:bg-white/10" onClick={logout}><LogOut className="size-5" />Sair</button>
      </aside>
      <header className="noprint sticky top-0 z-40 flex h-14 items-center gap-2 bg-ink px-3 text-white md:hidden"><button className="relative grid size-11 place-items-center" aria-label="Menu" onClick={() => setMenu(!menu)}>{menu ? <X className="size-6" /> : <Menu className="size-6" />}{review > 0 && !menu && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-gold" />}</button><b className="flex-1 font-semibold">{items.find((i) => i.id === page)?.name}</b><button className="btn btn-gold btn-sm" onClick={() => setMake(true)}><Plus className="size-4" />Novo</button></header>
      {menu && <div className="fixed inset-x-0 bottom-0 top-14 z-40 overflow-y-auto bg-white p-3 md:hidden"><nav className="space-y-1">{items.map((i) => link(i, false))}<button className="flex min-h-11 w-full items-center gap-3 px-3 font-medium text-mute" onClick={logout}><LogOut className="size-5" />Sair</button></nav></div>}
      <main className="min-w-0 px-4 pb-24 pt-5 sm:px-7 sm:pt-7">
        {!secure && !demo && page === 'home' && <p className="mb-5 rounded-2xl bg-warnbg px-5 py-4 text-sm text-[#5a3800]"><b>As senhas dos alunos ainda estão desprotegidas no banco.</b> Aplique o arquivo <code>supabase/1-seguranca.sql</code>. <button className="font-semibold underline" onClick={() => nav.go('settings')}>Ver como fazer</button></p>}
        {page === 'home' && <Overview nav={nav} />}
        {page === 'students' && <StudentsPage nav={nav} open={arg} />}
        {page === 'library' && <Library nav={nav} forId={arg} />}
        {page === 'paths' && <Paths nav={nav} />}
        {page === 'inbox' && <Inbox open={arg} />}
        {page === 'games' && <GamesPage open={arg} nav={nav} />}
        {page === 'lab' && <><h1 className="mb-4 text-2xl font-semibold">Tabuleiro de análise</h1><Lab actions={(doc, fen) => <div className="rounded-2xl bg-wash p-4"><p className="mb-2 text-sm font-semibold">Transformar em atividade</p><div className="flex flex-wrap gap-2">
          <button className="btn btn-line btn-sm" onClick={() => setDraft({ ...blank('puzzle'), data: { items: [{ fen, solutionMoves: [] }] } })}>Exercício desta posição</button>
          <button className="btn btn-line btn-sm" onClick={() => setDraft({ ...blank('bot_match'), data: { bot: { ...DEFAULT_BOT, startFen: fen, playerColor: fen.split(' ')[1] } } })}><Bot className="size-4" />Robô daqui</button>
          <button className="btn btn-line btn-sm" disabled={!doc.moves.length} onClick={() => setDraft({ ...blank('game'), data: doc })}>Partida comentada</button></div></div>} /></>}
        {page === 'settings' && <SettingsPage />}
      </main>
      {make && <NewMaterial onClose={() => setMake(false)} onDraft={(d) => { setMake(false); setDraft(d); }} onMany={(l) => { setMake(false); nav.go('library'); toast(`${l.length} atividades criadas`, 'ok', { label: 'Enviar', run: () => setSend({ c: l }) }); }} />}
      {draft && <EditorPage key={draft.id ?? 'new'} draft={draft} onClose={() => setDraft(null)} onSend={(c) => setSend({ c: [c] })} />}
      {send && <SendBox contents={send.c} path={send.path} preset={send.preset} onClose={() => setSend(null)} onSent={() => setDraft(null)} />}
    </div>
  );
}
