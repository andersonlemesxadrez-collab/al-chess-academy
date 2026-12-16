import { useState } from 'react';
import { Eraser, Hand, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type { Side } from '../types';
import { START_FEN, fenError, mk } from '../lib/pgn';
import { PRESETS } from '../lib/positions';
import { boardToFen, fenToBoard, sqIndex } from '../lib/vision';
import { usePrefs } from '../lib/prefs';
import { Seg, cx } from '../ui/kit';
import { Board, MiniBoard } from './Board';
import { pieceUrl } from './pieces';

/** Monta uma posição tocando nas peças. Emite sempre o FEN, mesmo que ainda inválido. */
export function PositionEditor({ fen, onChange, free, presets = true, children }: { fen: string; onChange: (f: string) => void; free?: boolean; presets?: boolean; children?: React.ReactNode }) {
  const { pieces } = usePrefs();
  const [tool, setTool] = useState<string>('move');
  const [from, setFrom] = useState<string | null>(null);
  const [flip, setFlip] = useState<Side>('w');
  const [raw, setRaw] = useState('');
  const [show, setShow] = useState(false);
  const f = fen.split(' ');
  const b = fenToBoard(fen);
  const turn = (f[1] ?? 'w') as Side;
  const cast = f[2] ?? '-';
  const emit = (bd: (string | null)[], t: Side = turn, c = cast) => {
    // Só mantém o roque que ainda é possível.
    const ok = [...c].filter((k) => ({ K: bd[60] === 'K' && bd[63] === 'R', Q: bd[60] === 'K' && bd[56] === 'R', k: bd[4] === 'k' && bd[7] === 'r', q: bd[4] === 'k' && bd[0] === 'r' })[k as 'K']).join('') || '-';
    onChange(`${boardToFen(bd)} ${t} ${ok} - 0 1`);
  };
  const tap = (s: string) => {
    const i = sqIndex(s);
    const n = [...b];
    if (tool === 'move') {
      if (!from) { if (b[i]) setFrom(s); return; }
      const j = sqIndex(from);
      if (from !== s) { n[i] = n[j]; n[j] = null; emit(n); }
      setFrom(null);
      return;
    }
    n[i] = tool === 'erase' || n[i] === tool ? null : tool;
    emit(n);
  };
  const err = free ? null : fenError(fen);
  const pal = (s: string) => [...s].map((p) => <button key={p} type="button" aria-label={`Peça ${p}`} aria-pressed={tool === p} onClick={() => { setTool(p); setFrom(null); }} className={cx('aspect-square w-full rounded-lg border-2 bg-[#d5ddf0] bg-[length:92%] bg-center bg-no-repeat', tool === p ? 'border-court bg-[#b9c9f5]' : 'border-transparent')} style={{ backgroundImage: `url("${pieceUrl(pieces, p)}")` }} />);
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(230px,280px)]">
      <div className="mx-auto w-full max-w-[460px]">
        <div className="mb-1.5 grid grid-cols-6 gap-1.5">{pal(flip === 'w' ? 'kqrbnp' : 'KQRBNP')}</div>
        <Board fen={fen} orientation={flip} onSquare={tap} tint={from ? { [from]: 'rgba(245,184,46,.65)' } : undefined} silent />
        <div className="mt-1.5 grid grid-cols-6 gap-1.5">{pal(flip === 'w' ? 'KQRBNP' : 'kqrbnp')}</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={tool === 'move'} onClick={() => { setTool('move'); setFrom(null); }} className={cx('btn btn-sm flex-1', tool === 'move' ? 'btn-main' : 'btn-line')}><Hand className="size-4" />Mover</button>
          <button type="button" aria-pressed={tool === 'erase'} onClick={() => setTool('erase')} className={cx('btn btn-sm flex-1', tool === 'erase' ? 'btn-main' : 'btn-line')}><Eraser className="size-4" />Apagar</button>
          <button type="button" className="btn btn-line btn-sm" aria-label="Virar tabuleiro" onClick={() => setFlip(flip === 'w' ? 'b' : 'w')}><RefreshCw className="size-4" /></button>
        </div>
      </div>
      <div className="space-y-4">
        <div><p className="label">Quem joga</p><Seg label="Quem joga" className="w-full" value={turn} onChange={(t) => emit(b, t)} options={[{ id: 'w', label: 'Brancas' }, { id: 'b', label: 'Pretas' }]} /></div>
        {err && <p className="rounded-xl bg-warnbg px-3 py-2 text-sm text-[#5a3800]">{err}</p>}
        <div className="flex gap-2"><button type="button" className="btn btn-line btn-sm flex-1" onClick={() => onChange(START_FEN)}><RotateCcw className="size-4" />Inicial</button><button type="button" className="btn btn-line btn-sm flex-1" onClick={() => onChange(free ? '8/8/8/8/8/8/8/8 w - - 0 1' : '4k3/8/8/8/8/8/8/4K3 w - - 0 1')}><Trash2 className="size-4" />Limpar</button></div>
        <details className="text-sm"><summary className="min-h-9 py-1.5 font-semibold">Roque e FEN</summary>
          <div className="mt-1 grid grid-cols-2 gap-x-3">{([['K', 'Brancas, pequeno'], ['Q', 'Brancas, grande'], ['k', 'Pretas, pequeno'], ['q', 'Pretas, grande']] as const).map(([k, l]) => <label key={k} className="flex min-h-9 items-center gap-2 text-[13px]"><input type="checkbox" className="size-4 accent-court" checked={cast.includes(k)} onChange={(e) => emit(b, turn, e.target.checked ? (cast === '-' ? k : cast + k) : cast.replace(k, ''))} />{l}</label>)}</div>
          <input className="field mt-2 font-mono !text-[12px]" aria-label="FEN" value={raw || fen} onFocus={() => setRaw(fen)} onBlur={() => setRaw('')} onChange={(e) => { setRaw(e.target.value); try { mk(e.target.value.trim()); if (e.target.value.trim().split(' ').length >= 2) onChange(e.target.value.trim()); } catch { /* ainda digitando */ } }} /></details>
        {presets && <div><button type="button" className="btn btn-soft btn-sm w-full" aria-expanded={show} onClick={() => setShow(!show)}>Posições prontas</button>
          {show && <div className="slim mt-2 max-h-72 space-y-3 overflow-y-auto pr-1">{[...new Set(PRESETS.map((x) => x.group))].map((g) => <div key={g}><p className="mb-1 text-[13px] font-semibold text-mute">{g}</p><div className="grid grid-cols-3 gap-2">{PRESETS.filter((x) => x.group === g).map((x) => <button key={x.id} type="button" className="text-left" onClick={() => { onChange(x.fen); setShow(false); }}><MiniBoard fen={x.fen} /><span className="mt-0.5 line-clamp-2 block text-[12px] leading-tight">{x.name}</span></button>)}</div></div>)}</div>}</div>}
        {children}
      </div>
    </div>
  );
}
