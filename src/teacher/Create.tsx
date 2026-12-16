import { useMemo, useState } from 'react';
import { ArrowLeft, FileUp, Link2, Loader2, Play, Save, Send } from 'lucide-react';
import type { ContentItem, GameDoc } from '../types';
import { GROUPS, TYPES, typeMeta } from '../activities/registry';
import { Player } from '../activities/Player';
import { ShellCtx } from '../activities/Shell';
import { RewardOverlay } from '../student/bits';
import { MiniBoard } from '../board/Board';
import { Field, Modal, StarPick, cx, confirmBox, plural } from '../ui/kit';
import { toast } from '../ui/toast';
import { useApp } from '../lib/app';
import { detect, fromLink, linesOfDoc } from '../lib/import';
import { playableError } from '../lib/pgn';
import { DEFAULT_BOT } from '../lib/bot';
import { BANK, THEMES } from '../data/puzzles';
import { START_FEN, buildTree } from '../lib/pgn';
import { TypeEditor, problems, readFile } from './Editors';

export type Draft = Partial<ContentItem> & { type: string; title: string; data: any };
export const CATEGORIES = ['Tática', 'Aberturas', 'Finais', 'Estratégia', 'Fundamentos', 'Análise', 'Mates', 'Partidas', 'Geral'];
export const blank = (type: string): Draft => {
  const m = typeMeta(type);
  const data: Record<string, any> = {
    puzzle: { items: [{ fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', solutionMoves: [] }] }, bot_match: { bot: DEFAULT_BOT }, lesson: { sections: [{ title: '', text: '' }] },
    quiz: { questions: [{ kind: 'choice', text: '', options: ['', '', ''], answer: 0 }] }, vision: { mode: 'checks', items: [{ fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4' }] },
    opening: { side: 'w', lines: [], learn: true }, piece_capture: { fen: '8/8/8/8/8/8/8/1N6 w - - 0 1', stars: [], maxMoves: 0 }, pawn_battle: { fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1', side: 'w', level: 1 },
    memory: { rounds: 3, pieces: 5, seconds: 8 }, coords: { seconds: 60, goal: 12, side: 'w' }, game: { moves: [] }, analysis: { moves: [], minComments: 3 }, guess: { moves: [], side: 'w' }, send_game: {},
  };
  return { type, title: '', description: '', difficulty: 2, xpReward: m.xp, category: m.category, data: structuredClone(data[type] ?? {}) };
};
const gameTitle = (d: GameDoc, i = 0) => (d.white && d.black ? `${d.white} x ${d.black}${d.date ? `, ${d.date.slice(0, 4)}` : ''}` : d.event || `Partida ${i + 1}`);

/* ------------------------------------------------------------------ */
/* Novo material                                                        */
/* ------------------------------------------------------------------ */
export function NewMaterial({ onClose, onDraft, onMany }: { onClose: () => void; onDraft: (d: Draft) => void; onMany: (items: ContentItem[]) => void }) {
  const { addContents } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');
  const [theme, setTheme] = useState(THEMES[0]);
  const [qty, setQty] = useState(8);
  const found = useMemo(() => { try { return /^https?:\/\/\S+$/.test(text.trim()) ? null : detect(text); } catch { return null; } }, [text]);
  const isLink = /^https?:\/\/\S+$/.test(text.trim());
  const np = found?.positions.length ?? 0;
  const ng = found?.games.length ?? 0;
  const files = async (l: FileList | null) => { if (!l?.length) return; const t = await Promise.all([...l].map(readFile)); setText((x) => [x, ...t].filter(Boolean).join('\n\n')); };
  const link = async () => { setBusy(true); setErr(''); try { setText(await fromLink(text)); } catch (e) { setErr(e instanceof TypeError ? 'Não consegui acessar o link daqui. Confira a internet ou cole o PGN.' : (e as Error).message); } setBusy(false); };
  const pos = found?.positions ?? [];
  const games = found?.games ?? [];
  const many = (l: Draft[]) => (l.length === 1 ? onDraft(l[0]) : onMany(addContents(l)));
  const chunk = (n: number) => { const out: Draft[] = []; for (let i = 0; i < pos.length; i += n) out.push({ ...blank('puzzle'), title: `Exercícios ${i / n + 1}`, data: { items: pos.slice(i, i + n) } }); return out; };
  const as = (type: string) => many(games.map((g, i) => {
    const b = blank(type);
    if (type === 'opening') return { ...b, title: gameTitle(g.doc, i), data: { side: 'w', learn: true, lines: linesOfDoc(g.doc).map((moves) => ({ moves })) } };
    if (type === 'bot_match') return { ...b, title: `Robô: ${gameTitle(g.doc, i)}`, data: { bot: { ...DEFAULT_BOT, startFen: g.doc.startFen, lines: linesOfDoc(g.doc) } } };
    if (type === 'analysis') return { ...b, title: `Comente: ${gameTitle(g.doc, i)}`, data: { ...g.doc, moves: g.doc.moves.map((m) => ({ san: m.san })), intro: undefined, minComments: 3 } };
    return { ...b, title: gameTitle(g.doc, i), data: { ...g.doc, side: g.doc.result === '0-1' ? 'b' : 'w' } };
  }));
  const Act = ({ t, d, on }: { t: string; d: string; on: () => void }) => <button type="button" className="rounded-xl border border-[#c9d0e2] bg-white px-4 py-2.5 text-left hover:border-court" onClick={on}><b className="block text-sm font-semibold">{t}</b><span className="block text-[13px] text-mute">{d}</span></button>;
  return (
    <Modal wide="xl" title="Novo material" onClose={onClose}>
      <div className="grid gap-7 lg:grid-cols-[1fr_1.15fr]">
        <section>
          <h3 className="mb-1 font-semibold">Já tenho o material</h3>
          <p className="mb-3 text-sm text-mute">Cole ou solte aqui e o app descobre o que é: PGN com uma ou várias partidas, lista de posições (FEN), exercícios do Lichess ou um link do Lichess.</p>
          <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); files(e.dataTransfer.files); }} className={cx('rounded-2xl border-2 border-dashed p-2', over ? 'border-court bg-[#eef2fe]' : 'border-[#b7c1dd]')}>
            <textarea className="w-full resize-y rounded-xl bg-transparent p-2 font-mono text-[13px] outline-none" rows={np || ng ? 5 : 9} value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder={'1. e4 e5 2. Nf3 …\n\nou uma posição por linha:\n6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1 ; Rd8#'} aria-label="Cole o material" />
            <div className="flex flex-wrap items-center gap-2 p-1"><label className="btn btn-line btn-sm"><FileUp className="size-4" />Escolher arquivos<input type="file" multiple accept=".pgn,.txt,.csv,.fen,.epd" className="sr-only" onChange={(e) => files(e.target.files)} /></label>{text && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setText('')}>Limpar</button>}{isLink && <button type="button" className="btn btn-main btn-sm" disabled={busy} onClick={link}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}Buscar do link</button>}</div>
          </div>
          {err && <p className="mt-2 text-sm text-bad">{err}</p>}
          {found?.warn && <p className="mt-2 text-sm text-warn">{found.warn}</p>}
          {text.trim() && !isLink && !np && !ng && <p className="mt-3 text-sm text-mute">Ainda não reconheci nada nesse texto.</p>}
          {np > 0 && (
            <div className="mt-4 rounded-2xl bg-okbg p-4"><p className="font-semibold">{plural(np, 'posição encontrada', 'posições encontradas')}{pos.some((p) => !p.solutionMoves.length) && <span className="font-normal text-mute"> ({pos.filter((p) => !p.solutionMoves.length).length} sem solução; o Stockfish resolve no editor)</span>}</p>
              <div className="my-3 flex gap-2 overflow-hidden">{pos.slice(0, 6).map((p, i) => <div key={i} className="w-16 shrink-0"><MiniBoard fen={p.fen} /></div>)}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Act t="Uma série de exercícios" d={`Uma atividade com ${np === 1 ? 'a posição' : `as ${np} posições`}`} on={() => onDraft({ ...blank('puzzle'), data: { items: pos } })} />
                {np > 10 && <Act t="Séries de 10" d={`${Math.ceil(np / 10)} atividades prontas`} on={() => many(chunk(10))} />}
                <Act t="Jogar contra o robô" d={np === 1 ? 'Partida a partir desta posição' : `${np} partidas, uma por posição`} on={() => { const l = pos.filter((p) => !playableError(p.fen)); many(l.map((p, i) => ({ ...blank('bot_match'), title: l.length > 1 ? `Jogue a posição ${i + 1}` : 'Jogue a posição', data: { bot: { ...DEFAULT_BOT, startFen: p.fen, playerColor: p.fen.split(' ')[1] as 'w', goal: 'win', attempts: 0 } } }))); }} />
                <Act t="Treino de visão" d="Xeques, capturas ou peças sem defesa" on={() => onDraft({ ...blank('vision'), data: { mode: 'captures', items: pos.map((p) => ({ fen: p.fen })) } })} />
              </div></div>
          )}
          {ng > 0 && (
            <div className="mt-4 rounded-2xl bg-okbg p-4"><p className="font-semibold">{plural(ng, 'partida encontrada', 'partidas encontradas')}</p>
              <ul className="my-2 max-h-24 overflow-y-auto text-sm text-ink2">{games.slice(0, 30).map((g, i) => <li key={i} className="truncate">{gameTitle(g.doc, i)}, {Math.ceil(g.doc.moves.length / 2)} lances{Object.keys(buildTree(g.doc).nodes).length > g.doc.moves.length ? ', com variantes' : ''}</li>)}</ul>
              <div className="grid gap-2 sm:grid-cols-2">
                <Act t="Partida comentada" d="Mantém seus comentários e setas" on={() => as('game')} /><Act t="Para o aluno comentar" d="Tira os comentários; ele escreve" on={() => as('analysis')} />
                <Act t="Adivinhe o lance" d="O aluno joga pelo vencedor" on={() => as('guess')} /><Act t="Treino de abertura" d="Cada variante vira uma linha" on={() => as('opening')} />
                <Act t="O robô segue estes lances" d="Vira o repertório do adversário" on={() => as('bot_match')} />
              </div></div>
          )}
          <div className="mt-5 rounded-2xl border border-line p-4">
            <h3 className="font-semibold">Série pronta do banco</h3>
            <p className="mb-3 text-sm text-mute">{BANK.length} posições conferidas com o Stockfish.</p>
            <div className="flex flex-wrap gap-2"><select className="field !w-auto flex-1" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Tema">{THEMES.map((t) => <option key={t}>{t}</option>)}</select><select className="field !w-auto" value={qty} onChange={(e) => setQty(Number(e.target.value))} aria-label="Quantidade">{[4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} posições</option>)}</select>
              <button type="button" className="btn btn-soft" onClick={() => { const l = BANK.filter((b) => b[2] === theme).sort(() => Math.random() - 0.5).slice(0, qty); onDraft({ ...blank('puzzle'), title: theme, difficulty: Math.max(...l.map((x) => x[3])), category: theme.startsWith('Mate') ? 'Mates' : 'Tática', data: { items: l.map((b) => ({ fen: b[0], solutionMoves: b[1].split(' ') })) } }); }}>Montar</button></div>
          </div>
        </section>
        <section>
          <h3 className="mb-3 font-semibold">Criar do zero</h3>
          {GROUPS.map((g) => <div key={g} className="mb-4"><p className="mb-1.5 text-[13px] font-semibold text-mute">{g}</p><div className="grid gap-1.5 sm:grid-cols-2">{TYPES.filter((t) => t.group === g).map((t) => <button key={t.id} type="button" onClick={() => onDraft(blank(t.id))} className="flex items-start gap-3 rounded-xl p-2.5 text-left hover:bg-wash"><span className="grid size-10 shrink-0 place-items-center rounded-lg" style={{ background: t.bg, color: t.color }}><t.icon className="size-5" /></span><span><b className="block text-sm font-semibold">{t.name}</b><span className="block text-[13px] leading-snug text-mute">{t.about}</span></span></button>)}</div></div>)}
        </section>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Editor de atividade (tela cheia)                                     */
/* ------------------------------------------------------------------ */
export function EditorPage({ draft, onClose, onSend }: { draft: Draft; onClose: () => void; onSend: (c: ContentItem) => void }) {
  const { saveContent, contents, assignments } = useApp();
  const [d, setD] = useState<Draft>(draft);
  const [dirty, setDirty] = useState(!draft.id);
  const [test, setTest] = useState(false);
  const m = typeMeta(d.type);
  const upd = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setDirty(true); };
  const cats = [...new Set([...CATEGORIES, ...contents.map((c) => c.category).filter((x): x is string => !!x)])];
  const bad = problems(d.type, d.data);
  const auto = () => {
    if (d.title.trim()) return d.title.trim();
    const x = d.data ?? {};
    if (x.white && x.black) return `${x.white} x ${x.black}`;
    if (d.type === 'lesson' && x.sections?.[0]?.title) return x.sections[0].title;
    const n = contents.filter((c) => c.type === d.type).length + 1;
    return `${m.name} ${n}`;
  };
  const save = (): ContentItem | null => {
    if (bad) { toast(bad, 'error'); return null; }
    const c = saveContent({ ...d, title: auto() });
    setD(c);
    setDirty(false);
    toast('Atividade salva');
    return c;
  };
  const leave = async () => { if (!dirty || !(d.title || JSON.stringify(d.data) !== JSON.stringify(draft.data)) || (await confirmBox('Sair sem salvar?', 'As mudanças desta atividade serão perdidas.', 'Sair sem salvar', true))) onClose(); };
  const open = draft.id ? assignments.filter((a) => a.contentId === draft.id && a.status === 'pending').length : 0;
  if (test) return <div className="fixed inset-0 z-[90] overflow-y-auto bg-white"><p className="bg-gold px-4 py-2 text-center text-sm font-semibold">Testando como aluno. Nada é registrado.</p><ShellCtx.Provider value={{ embedded: true }}><Player content={{ id: 'teste', difficulty: 1, xpReward: 0, description: '', ...d, title: auto() } as ContentItem} onExit={() => setTest(false)} /></ShellCtx.Provider><RewardOverlay onDone={() => d.type !== 'bot_match' && setTest(false)} /></div>;
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-white">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-5">
        <button className="btn btn-ghost btn-icon" onClick={leave} aria-label="Fechar editor"><ArrowLeft className="size-5" /></button>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: m.bg, color: m.color }}><m.icon className="size-[18px]" /></span>
        <input className="min-w-0 flex-1 rounded-lg px-2 py-2 text-base font-semibold placeholder:font-normal placeholder:text-mute sm:text-lg" value={d.title} onChange={(e) => upd({ title: e.target.value })} placeholder={`Título (${m.name.toLowerCase()})`} aria-label="Título" />
        <button className="btn btn-line hidden sm:inline-flex" onClick={() => (bad ? toast(bad, 'error') : setTest(true))}><Play className="size-4" />Testar</button>
        <button className="btn btn-line" onClick={save} disabled={!dirty}><Save className="size-4" /><span className="hidden sm:inline">Salvar</span></button>
        <button className="btn btn-main" onClick={() => { const c = dirty ? save() : (d as ContentItem); if (c) onSend(c); }}><Send className="size-4" /><span className="hidden sm:inline">Salvar e enviar</span></button>
      </header>
      <div className="slim flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-5 sm:px-6 xl:grid-cols-[minmax(0,1fr)_270px]">
          <div className="min-w-0">{open > 0 && <p className="mb-4 rounded-xl bg-warnbg px-4 py-2.5 text-sm text-[#5a3800]">{plural(open, 'aluno está com esta atividade em aberto e vai ver', 'alunos estão com esta atividade em aberto e vão ver')} a versão nova.</p>}<TypeEditor type={d.type} data={d.data} set={(data) => upd({ data })} /></div>
          <aside className="space-y-4 xl:sticky xl:top-0 xl:self-start xl:border-l xl:border-line xl:pl-6">
            <Field label="Instruções para o aluno"><textarea className="field" rows={3} value={d.description ?? ''} onChange={(e) => upd({ description: e.target.value })} placeholder="Opcional" /></Field>
            <Field label="Categoria"><input className="field" list="cats" value={d.category ?? ''} onChange={(e) => upd({ category: e.target.value })} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <div><p className="label">Dificuldade</p><StarPick value={d.difficulty ?? 2} onChange={(n) => upd({ difficulty: n || 1 })} /></div>
            <Field label="Prêmio (XP e moedas)"><input type="number" min={0} max={500} step={5} className="field" value={d.xpReward ?? 50} onChange={(e) => upd({ xpReward: Math.max(0, Number(e.target.value)) })} /></Field>
            <Field label="Etiquetas" hint="Separe por vírgula"><input className="field" defaultValue={(d.tags ?? []).join(', ')} onBlur={(e) => upd({ tags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
            <button className="btn btn-line w-full sm:hidden" onClick={() => (bad ? toast(bad, 'error') : setTest(true))}><Play className="size-4" />Testar como aluno</button>
            {bad && <p className="rounded-xl bg-warnbg px-3 py-2 text-sm text-[#5a3800]">{bad}</p>}
          </aside>
        </div>
      </div>
    </div>
  );
}
export { START_FEN };
