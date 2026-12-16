import { memo, useEffect, useRef, useState } from 'react';
import type { AvatarData, Student } from '../types';
import type { Persona } from '../lib/bot';
import type { Emote } from './figure';
import type { LiveFigure, Subject, View } from './render';

/* O three.js é pesado: só é baixado quando algum boneco aparece na tela. */
type R = typeof import('./render');
let mod: R | null = null;
let loading: Promise<R> | null = null;
const load = () => (loading ??= import('./render').then((m) => (mod = m)));

export const studentSubject = (a: AvatarData): Subject => ({ kind: 'student', a });
export const robotSubject = (p: Persona): Subject => ({ kind: 'robot', p });

/** Retrato estático (listas, loja, cabeçalho). */
export const Portrait = memo(function Portrait({ subject, view = 'bust', px = 160, emote = 'idle', className = '', alt = '' }: { subject: Subject; view?: View; px?: number; emote?: Emote; className?: string; alt?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState('');
  const k = subject.kind === 'robot' ? subject.p.id : JSON.stringify(subject.a.equipped) + subject.a.gender + subject.a.color + subject.a.skin + subject.a.eyes + subject.a.hairColor + subject.a.face;
  useEffect(() => {
    let off = false;
    const run = async () => {
      const m = mod ?? (await load());
      if (off) return;
      const u = await m.portrait(subject, view, px, emote);
      if (!off) setSrc(u);
    };
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) {
        io.disconnect();
        run();
      }
    }, { rootMargin: '150px' });
    io.observe(ref.current!);
    return () => { off = true; io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, view, px, emote]);
  return <div ref={ref} className={`grid aspect-square place-items-center ${className}`}>{src && <img src={src} alt={alt} className="size-full object-contain" draggable={false} />}</div>;
});

/** Boneco 3D ao vivo: gira com o dedo e faz gestos. */
export function Live({ subject, view = 'full', emote, cue, className = '', spin = true, label }: { subject: Subject; view?: View; emote?: Emote; cue?: { e: Emote; n: number; secs?: number } | null; className?: string; spin?: boolean; label: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const fig = useRef<LiveFigure | null>(null);
  const [fail, setFail] = useState(false);
  const sub = useRef(subject);
  sub.current = subject;
  const st = useRef({ view, emote, cue });
  st.current = { view, emote, cue };
  useEffect(() => {
    let off = false;
    let ro: ResizeObserver | undefined;
    let io: IntersectionObserver | undefined;
    const vis = () => (document.hidden ? fig.current?.stop() : fig.current?.start());
    load().then((m) => {
      if (off || !cv.current) return;
      try {
        const f = new m.LiveFigure(cv.current);
        fig.current = f;
        f.view = st.current.view;
        if (st.current.emote) f.emote = st.current.emote;
        f.set(sub.current);
        const box = cv.current.parentElement!;
        ro = new ResizeObserver(() => f.resize(box.clientWidth, box.clientHeight));
        ro.observe(box);
        io = new IntersectionObserver((e) => (e[0].isIntersecting ? f.start() : f.stop()));
        io.observe(box);
        document.addEventListener('visibilitychange', vis);
        if (st.current.cue) f.play(st.current.cue.e, st.current.cue.secs);
      } catch {
        setFail(true);
      }
    });
    return () => {
      off = true;
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', vis);
      fig.current?.dispose();
      fig.current = null;
    };
  }, []);
  const k = subject.kind === 'robot' ? subject.p.id : JSON.stringify(subject.a);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fig.current?.set(subject); }, [k]);
  useEffect(() => { if (fig.current) { fig.current.view = view; if (view !== 'full') fig.current.yaw = 0; fig.current.draw(); } }, [view]);
  useEffect(() => { if (fig.current) fig.current.play(emote ?? 'idle', 0); }, [emote]);
  useEffect(() => { if (cue && fig.current) fig.current.play(cue.e, cue.secs ?? 2.6, st.current.emote ?? 'idle'); }, [cue]);
  const px = useRef<number | null>(null);
  return (
    <div className={`overflow-hidden ${className}`}>
      <canvas
        ref={cv}
        key="c"
        role="img"
        aria-label={label}
        className={`absolute inset-0 size-full ${spin ? 'cursor-grab touch-pan-y active:cursor-grabbing' : ''}`}
        onPointerDown={(e) => { if (spin) { px.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={(e) => { if (px.current !== null) { fig.current?.spin((e.clientX - px.current) * 0.012); px.current = e.clientX; } }}
        onPointerUp={() => (px.current = null)}
        onPointerCancel={() => (px.current = null)}
      />
      {fail && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">Este aparelho não conseguiu mostrar o boneco em 3D.</p>}
    </div>
  );
}

export function Face({ student, size = 44, className = '' }: { student: Pick<Student, 'avatar' | 'name'>; size?: number; className?: string }) {
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full ${className}`} style={{ width: size, height: size, background: student.avatar.color }}>
      <span className="font-semibold text-white/80" style={{ fontSize: size * 0.4 }} aria-hidden="true">{student.name.slice(0, 1).toUpperCase()}</span>
      <Portrait subject={studentSubject(student.avatar)} className="!absolute inset-[-6%]" px={size > 80 ? 320 : 160} alt="" />
    </span>
  );
}
export function BotFace({ persona, size = 44, className = '' }: { persona: Persona; size?: number; className?: string }) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-full bg-ink2 ${className}`} style={{ width: size, height: size }}>
      <Portrait subject={robotSubject(persona)} className="!absolute inset-0" px={size > 80 ? 320 : 160} alt="" />
    </span>
  );
}
