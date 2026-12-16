import { useEffect, useState } from 'react';
import { ArrowUp, Flame } from 'lucide-react';
import { useApp } from '../lib/app';
import { Live, studentSubject } from '../avatar/Figure';
import type { Emote } from '../avatar/figure';
import { cx } from '../ui/kit';
import { party } from '../ui/Confetti';
import { createPortal } from 'react-dom';

export const Coin = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-label="moedas" role="img" className="shrink-0"><circle cx="10" cy="10" r="9" fill="#f5b82e" stroke="#b17a00" strokeWidth="1.3" /><path d="M7 15h6l-.7-1.6c1.1-2 .9-4.8-1.2-6.8L10.6 5 9 6.5C7 7.4 6 8.9 5.9 10.2l1.3.7 1.8-.9c-.3 1.6-1.7 2.2-1.5 3.6z" fill="#7a5200" /></svg>
);
export const Streak = ({ n, className }: { n: number; className?: string }) => <span className={cx('flex items-center gap-1 font-semibold', className)} title="Dias seguidos"><Flame className={cx('size-[18px]', n ? 'fill-[#ff8a3d] text-[#d9541e]' : 'text-mute')} />{n}</span>;

const DANCES: Emote[] = ['cheer', 'dance', 'spin', 'flex'];
/** Prêmio ao terminar uma atividade. */
export function RewardOverlay({ onDone }: { onDone: () => void }) {
  const { reward, clearReward, me } = useApp();
  const [pick] = useState(() => DANCES[Math.floor(Math.random() * DANCES.length)]);
  useEffect(() => { if (reward && reward.score >= 60 && me?.kidsMode !== false) party(); }, [reward, me]);
  if (!reward) return null;
  const s = reward.score;
  const close = () => { clearReward(); onDone(); };
  const has = !!me && (pick === 'cheer' || me.avatar.emotes.includes(pick));
  return createPortal(
    <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-ink p-5 text-white" role="dialog" aria-modal="true" aria-label="Atividade concluída">
      <div className="floor" aria-hidden="true" />
      <div className="relative w-full max-w-sm text-center">
        {me && <div className="relative mx-auto h-[300px]"><Live subject={studentSubject(me.avatar)} emote={s >= 60 ? (has ? pick : 'cheer') : 'wave'} className="absolute inset-0" label="Seu boneco comemorando" /></div>}
        <h2 className="text-3xl font-semibold">{s >= 100 ? 'Perfeito!' : s >= 75 ? 'Muito bem!' : s >= 50 ? 'Boa, concluído!' : 'Concluído. Vale revisar!'}</h2>
        <p className="mt-1 text-white/75">Nota {s} de 100</p>
        {(reward.xp > 0 || reward.coins > 0) && <div className="mt-4 flex justify-center gap-3">
          {reward.xp > 0 && <span className="pop rounded-xl bg-white/12 px-4 py-2 text-lg font-semibold">+{reward.xp} XP</span>}
          {reward.coins > 0 && <span className="pop flex items-center gap-2 rounded-xl bg-white/12 px-4 py-2 text-lg font-semibold" style={{ animationDelay: '.15s' }}><Coin size={22} />+{reward.coins}</span>}
        </div>}
        {reward.rankUp && <p className="pop mt-4 flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3 text-lg font-semibold text-ink" style={{ animationDelay: '.3s' }}><ArrowUp className="size-5" />Nova patente: {reward.rankUp}</p>}
        <button className="btn btn-main mt-6 min-h-14 w-full text-lg" onClick={close} autoFocus>Continuar</button>
      </div>
    </div>,
    document.body,
  );
}
