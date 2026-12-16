import { useSyncExternalStore } from 'react';
import { AlertTriangle, Check } from 'lucide-react';

interface T { id: number; text: string; kind: 'ok' | 'error'; action?: { label: string; run: () => void } }
let list: T[] = [];
let n = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export function toast(text: string, kind: T['kind'] = 'ok', action?: T['action']) {
  if (list.some((t) => t.text === text)) return;
  const id = ++n;
  list = [...list, { id, text, kind, action }].slice(-3);
  emit();
  setTimeout(() => { list = list.filter((t) => t.id !== id); emit(); }, action ? 7000 : kind === 'error' ? 6000 : 3000);
}
export function Toasts() {
  const l = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => list);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[200] flex flex-col items-center gap-2 px-4 md:bottom-6" role="status" aria-live="polite">
      {l.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === 'error' ? 'bg-bad' : 'bg-ink'}`}>
          {t.kind === 'error' ? <AlertTriangle className="size-4 shrink-0" /> : <Check className="size-4 shrink-0 text-gold" />}
          {t.text}
          {t.action && <button className="font-semibold text-gold underline-offset-2 hover:underline" onClick={() => { t.action!.run(); list = list.filter((x) => x.id !== t.id); emit(); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
