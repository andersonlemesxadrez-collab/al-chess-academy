import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Star, X } from 'lucide-react';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean | 'xl'; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key === 'Tab' && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href]')].filter((x) => x.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/60 sm:items-center sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cx('sheet flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-white outline-none sm:rounded-2xl', wide === 'xl' ? 'sm:max-w-5xl' : wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon -mr-2" onClick={onClose} aria-label="Fechar"><X className="size-5" /></button>
        </div>
        <div className="slim min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-1">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* Confirmação própria: confirm() do navegador trava em alguns celulares. */
let ask: ((o: Ask) => void) | null = null;
interface Ask { title: string; text?: string; ok?: string; bad?: boolean; done: (v: boolean) => void }
export const confirmBox = (title: string, text?: string, ok = 'Confirmar', bad = false) => new Promise<boolean>((r) => (ask ? ask({ title, text, ok, bad, done: r }) : r(true)));
export function ConfirmHost() {
  const [q, setQ] = useState<Ask | null>(null);
  useEffect(() => { ask = setQ; return () => { ask = null; }; }, []);
  if (!q) return null;
  const end = (v: boolean) => { q.done(v); setQ(null); };
  return (
    <Modal title={q.title} onClose={() => end(false)} footer={<><button className="btn btn-ghost" onClick={() => end(false)}>Cancelar</button><button className={cx('btn', q.bad ? 'btn-bad' : 'btn-main')} onClick={() => end(true)}>{q.ok}</button></>}>
      {q.text && <p className="text-mute">{q.text}</p>}
    </Modal>
  );
}

export function Seg<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { id: T; label: ReactNode }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('noscroll inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[#e9edf7] p-1', className)}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={cx('min-h-9 flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors', value === o.id ? 'bg-white text-ink shadow-[0_1px_2px_rgba(22,33,63,.18)]' : 'text-mute hover:text-ink')}>{o.label}</button>
      ))}
    </div>
  );
}
export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center justify-between gap-4 py-1.5 text-left">
      <span><span className="block text-sm font-semibold">{label}</span>{hint && <span className="block text-[13px] text-mute">{hint}</span>}</span>
      <span className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors', on ? 'bg-court' : 'bg-[#c3cadd]')}><span className={cx('absolute top-0.5 size-5 rounded-full bg-white transition-[left]', on ? 'left-[22px]' : 'left-0.5')} /></span>
    </button>
  );
}
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-[13px] text-mute">{hint}</span>}</label>;
}
export const Stars = ({ n, max = 5, size = 14 }: { n: number; max?: number; size?: number }) => (
  <span className="inline-flex" role="img" aria-label={`${n} de ${max}`}>{Array.from({ length: max }, (_, i) => <Star key={i} style={{ width: size, height: size }} className={i < n ? 'fill-gold text-[#c98f10]' : 'text-[#c3cadd]'} />)}</span>
);
export function StarPick({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return <div className="inline-flex" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map((i) => <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} de 5`} className="grid size-10 place-items-center" onClick={() => onChange(i === value ? 0 : i)}><Star className={cx('size-6', i <= value ? 'fill-gold text-[#c98f10]' : 'text-[#b5bdd3]')} /></button>)}</div>;
}
export const Bar = ({ pct, className = '', color = 'var(--color-court)' }: { pct: number; className?: string; color?: string }) => (
  <div className={cx('h-2 overflow-hidden rounded-full bg-[#e2e7f3]', className)}><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} /></div>
);
export const Empty = ({ icon, title, text, children }: { icon: ReactNode; title: string; text?: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center"><span className="mb-3 grid size-14 place-items-center rounded-full bg-wash text-mute">{icon}</span><h3 className="text-base font-semibold">{title}</h3>{text && <p className="mt-1 max-w-sm text-sm text-mute">{text}</p>}{children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}</div>
);
export const fmtDate = (iso?: string, o: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) => {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00' : iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', o).replace('.', '');
};
export const fmtDur = (s?: number) => (!s ? '—' : s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}
