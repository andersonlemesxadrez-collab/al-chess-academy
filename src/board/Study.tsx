import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { GameDoc, MoveItem, Nag, PlyNote } from '../types';
import { fmtSan } from '../lib/pgn';
import type { Tree } from '../lib/pgn';
import { fmtEval, winPct } from '../lib/engine';
import { usePrefs } from '../lib/prefs';
import { cx } from '../ui/kit';

export const NAG_COLOR: Record<string, string> = { '!!': '#0f9aa8', '!': '#2f9e5b', '!?': '#7a4fd0', '?!': '#b98208', '?': '#d0651a', '??': '#c73a3a' };
export const NAGS: { id: Nag; name: string }[] = [{ id: '!!', name: 'Brilhante' }, { id: '!', name: 'Bom lance' }, { id: '!?', name: 'Interessante' }, { id: '?!', name: 'Duvidoso' }, { id: '?', name: 'Erro' }, { id: '??', name: 'Erro grave' }];

export function San({ san }: { san: string }) {
  const { notation } = usePrefs();
  return <>{fmtSan(san, notation)}</>;
}

/** Lista de lances com variantes recuadas. */
export function MoveList({ doc, tree, cur, onGo, marks, notes, showComments = false, className }: {
  doc: GameDoc; tree: Tree; cur: string; onGo: (id: string) => void; marks?: Record<string, { color: string; sign: string }>; notes?: Record<string, PlyNote>; showComments?: boolean; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.mv.on');
    if (el && box.current) {
      const b = box.current;
      const t = el.offsetTop - b.offsetTop;
      if (t < b.scrollTop + 20 || t > b.scrollTop + b.clientHeight - 40) b.scrollTo({ top: t - b.clientHeight / 2 });
    }
  }, [cur]);
  const btn = (id: string) => {
    const n = tree.nodes[id];
    if (!n) return null;
    const m = marks?.[id];
    const nag = n.item.nag || notes?.[id]?.nag;
    return (
      <button key={id} type="button" onClick={() => onGo(id)} className={cx('mv', cur === id && 'on')} aria-current={cur === id ? 'true' : undefined}>
        <San san={n.san} />
        {nag && <span style={{ color: cur === id ? undefined : NAG_COLOR[nag] }}>{nag}</span>}
        {m && <span className="ml-0.5 text-[11px]" style={{ color: cur === id ? undefined : m.color }}>{m.sign}</span>}
        {notes?.[id]?.text && <span className={cx('ml-1 inline-block size-1.5 rounded-full align-middle', cur === id ? 'bg-white' : 'bg-gold')} />}
        {n.item.question && <span className={cx('ml-0.5 text-[11px] font-bold', cur === id ? 'text-white' : 'text-court')}>(?)</span>}
      </button>
    );
  };
  const vline = (line: MoveItem[], prefix: string): ReactNode =>
    line.map((m, i) => {
      const id = prefix + i;
      const n = tree.nodes[id];
      if (!n) return null;
      return (
        <span key={id}>
          {(n.color === 'w' || i === 0) && <span className="text-mute">{n.num}{n.color === 'w' ? '.' : '…'} </span>}
          {btn(id)}{' '}
          {showComments && m.comment && <span className="text-mute">{m.comment} </span>}
          {m.vars?.map((v, vi) => <span key={vi} className="text-mute">({vline(v, `${id}.${vi}.`)}) </span>)}
        </span>
      );
    });
  const rows = useMemo(() => {
    const out: { num: number; w?: string; b?: string }[] = [];
    for (const id of tree.main) {
      const n = tree.nodes[id];
      const last = out[out.length - 1];
      if (n.color === 'w' || !last || last.b) out.push({ num: n.num, [n.color]: id });
      else last.b = id;
    }
    return out;
  }, [tree]);
  return (
    <div ref={box} className={cx('slim overflow-y-auto text-sm', className)}>
      {!rows.length && <p className="p-2 text-mute">Nenhum lance ainda.</p>}
      {rows.map((r, i) => {
        const extra = [r.w, r.b].filter((id): id is string => !!id && ((tree.nodes[id].item.vars?.length ?? 0) > 0 || (showComments && !!tree.nodes[id].item.comment)));
        return (
          <div key={i}>
            <div className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-1 py-px">
              <span className="pr-1 text-right text-[13px] text-mute">{r.num}.</span>
              <span>{r.w ? btn(r.w) : <span className="px-1.5 text-mute">…</span>}</span>
              <span>{r.b && btn(r.b)}</span>
            </div>
            {extra.map((id) => (
              <div key={id} className="my-1 ml-9 border-l-2 border-line pl-2 text-[13px] leading-relaxed">
                {showComments && tree.nodes[id].item.comment && <p>{tree.nodes[id].item.comment}</p>}
                {tree.nodes[id].item.vars?.map((v, vi) => <div key={vi}>{vline(v, `${id}.${vi}.`)}</div>)}
              </div>
            ))}
          </div>
        );
      })}
      {doc.result && doc.result !== '*' && <p className="pt-1 text-center font-semibold text-mute">{doc.result}</p>}
    </div>
  );
}

export function NavBar({ tree, cur, onGo, onFlip, children, block }: { tree: Tree; cur: string; onGo: (id: string) => void; onFlip?: () => void; children?: ReactNode; block?: boolean }) {
  const n = tree.nodes[cur];
  const next = cur === '' ? (tree.main[0] ?? null) : (n?.next ?? null);
  const go = useRef({ next, cur, block, onGo, prev: n?.prev ?? '' });
  go.current = { next, cur, block, onGo, prev: n?.prev ?? '' };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      const g = go.current;
      if (e.key === 'ArrowRight' && g.next !== null && !g.block) { e.preventDefault(); g.onGo(g.next); }
      if (e.key === 'ArrowLeft' && g.cur !== '') { e.preventDefault(); g.onGo(g.prev); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const b = (label: string, icon: ReactNode, f: () => void, dis: boolean) => <button type="button" className="btn btn-line btn-icon !w-auto flex-1" aria-label={label} title={label} onClick={f} disabled={dis}>{icon}</button>;
  return (
    <div className="mt-2 flex gap-1.5">
      {b('Início', <ChevronFirst className="size-5" />, () => onGo(''), cur === '')}
      {b('Lance anterior', <ChevronLeft className="size-5" />, () => onGo(n?.prev ?? ''), cur === '')}
      {b('Próximo lance', <ChevronRight className="size-5" />, () => next !== null && onGo(next), next === null || !!block)}
      {!block && b('Fim', <ChevronLast className="size-5" />, () => onGo(tree.main[tree.main.length - 1] ?? ''), next === null)}
      {onFlip && b('Virar tabuleiro', <RefreshCw className="size-4" />, onFlip, false)}
      {children}
    </div>
  );
}

export function EvalBar({ cp, mate, flip }: { cp: number; mate: number | null; flip?: boolean }) {
  const w = mate !== null && mate !== 0 ? (mate > 0 ? 100 : 0) : winPct(cp);
  return (
    <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#2a3350]" role="img" aria-label={`Avaliação ${fmtEval({ cp, mate })}`}>
      <div className="absolute inset-y-0 bg-[#f4f6fb] transition-[width] duration-500" style={{ width: `${w}%`, [flip ? 'right' : 'left']: 0, boxShadow: 'inset 0 0 0 1px #c9d0e2' }} />
      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-gold" />
    </div>
  );
}
