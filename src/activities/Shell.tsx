import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Assignment, ContentItem } from '../types';
import { useApp } from '../lib/app';
import type { FinishInput } from '../lib/app';
import { Bar } from '../ui/kit';
import { typeMeta } from './registry';

export interface PlayProps { content: ContentItem; assignment?: Assignment; onExit: () => void }

/** Tempo gasto na atividade e gravação do progresso (com espera, para não gravar a cada toque). */
export function useRun(assignment?: Assignment) {
  const { finish, patchSub } = useApp();
  const t0 = useRef(Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const last = useRef<(() => void) | null>(null);
  const done = useRef(false);
  useEffect(() => () => { clearTimeout(timer.current); if (!done.current) last.current?.(); }, []);
  const open = assignment?.status === 'pending';
  return {
    seconds: () => Math.round((Date.now() - t0.current) / 1000),
    save: (p: Parameters<typeof patchSub>[1], wait = 900) => {
      if (!assignment || !open) return;
      clearTimeout(timer.current);
      const f = () => { last.current = null; patchSub(assignment.id, p); };
      last.current = f;
      timer.current = setTimeout(f, wait);
    },
    finish: (f: Omit<FinishInput, 'seconds'>) => {
      clearTimeout(timer.current);
      last.current = null;
      done.current = true;
      finish(assignment?.id ?? '', { ...f, seconds: Math.round((Date.now() - t0.current) / 1000) });
    },
  };
}

export const ShellCtx = createContext<{ embedded?: boolean }>({});
export function Shell({ content, assignment, onExit, step, children, right }: PlayProps & { step?: [number, number]; children: ReactNode; right?: ReactNode }) {
  const m = typeMeta(content.type);
  const { embedded } = useContext(ShellCtx);
  return (
    <div className="mx-auto w-full max-w-[1120px] px-3 pb-24 pt-2 sm:px-5 sm:pt-3">
      <div className="mb-3 flex items-center gap-2">
        <button type="button" className="btn btn-ghost btn-icon shrink-0" onClick={onExit} aria-label={embedded ? 'Fechar' : 'Voltar às atividades'}><ArrowLeft className="size-5" /></button>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: m.bg, color: m.color }}><m.icon className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold leading-tight sm:text-lg">{content.title}</h1>
          <p className="truncate text-[13px] leading-tight text-mute">{m.kid}</p>
        </div>
        {right}
      </div>
      {step && (
        <div className="mb-3 flex items-center gap-3 text-[13px] font-medium text-mute">
          <Bar pct={(step[0] / step[1]) * 100} className="flex-1" />
          {Math.min(step[0] + 1, step[1])} de {step[1]}
        </div>
      )}
      {assignment?.sub.note && assignment.status === 'pending' && <p className="mb-3 rounded-xl bg-warnbg px-4 py-2.5 text-sm text-[#5a3800]"><b>Recado do professor:</b> {assignment.sub.note}</p>}
      {children}
    </div>
  );
}
