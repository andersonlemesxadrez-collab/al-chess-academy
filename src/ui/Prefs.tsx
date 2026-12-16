import { useState } from 'react';
import { Board, MiniBoard } from '../board/Board';
import { pieceUrl } from '../board/pieces';
import { BOARDS, PIECE_SETS, setPrefs, usePrefs } from '../lib/prefs';
import { START_FEN } from '../lib/pgn';
import { Seg, Switch, cx } from './kit';

/** Aparência do tabuleiro, som e notação. Vale só neste aparelho. */
export function PrefsPanel() {
  const p = usePrefs();
  const [fen, setFen] = useState(START_FEN);
  void MiniBoard;
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,300px)_1fr]">
      <div className="mx-auto w-full max-w-[300px]"><Board fen={fen} movable="both" onMove={(m) => setFen(m.fen)} /><p className="mt-2 text-center text-[13px] text-mute">Mova uma peça para experimentar</p></div>
      <div className="space-y-5">
        <div><p className="label">Tabuleiro</p><div className="grid grid-cols-4 gap-2 sm:grid-cols-8 md:grid-cols-4 lg:grid-cols-8">{Object.entries(BOARDS).map(([id, b]) => (
          <button key={id} type="button" aria-pressed={p.board === id} aria-label={b.name} title={b.name} onClick={() => setPrefs({ board: id })} className={cx('aspect-square rounded-lg border-[3px]', p.board === id ? 'border-court' : 'border-transparent')} style={{ backgroundImage: `conic-gradient(${b.dark} 25%, ${b.light} 0 50%, ${b.dark} 0 75%, ${b.light} 0)` }} />))}</div></div>
        <div><p className="label">Peças</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">{Object.entries(PIECE_SETS).map(([id, n]) => (
          <button key={id} type="button" aria-pressed={p.pieces === id} onClick={() => setPrefs({ pieces: id })} className={cx('flex flex-col items-center rounded-xl border-2 p-2 text-[13px] font-semibold', p.pieces === id ? 'border-court bg-[#f2f5fe]' : 'border-line')}><span className="flex"><img src={pieceUrl(id, 'N')} alt="" className="size-9" /><img src={pieceUrl(id, 'q')} alt="" className="size-9" /></span>{n}</button>))}</div></div>
        <div><p className="label">Notação dos lances</p><Seg label="Notação" value={p.notation} onChange={(notation) => setPrefs({ notation })} options={[{ id: 'pt', label: 'Cf3 (português)' }, { id: 'en', label: 'Nf3 (inglês)' }, { id: 'fig', label: '♘f3 (figuras)' }]} /></div>
        <div className="divide-y divide-line">
          <Switch on={p.sound} onChange={(sound) => setPrefs({ sound })} label="Sons" />
          <Switch on={p.dests} onChange={(dests) => setPrefs({ dests })} label="Mostrar casas possíveis" />
          <Switch on={p.coords} onChange={(coords) => setPrefs({ coords })} label="Letras e números na borda" />
          <Switch on={p.anim} onChange={(anim) => setPrefs({ anim })} label="Animar as peças" />
        </div>
      </div>
    </div>
  );
}
