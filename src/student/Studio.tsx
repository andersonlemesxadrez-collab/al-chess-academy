import { useMemo, useState } from 'react';
import { Backpack, Check, Crown, Footprints, Glasses, Lock, Medal, Mountain, PawPrint, PersonStanding, Scissors, Shirt, Smile, Sparkles, Sword } from 'lucide-react';
import { CATS, EMOTES, EYE_COLORS, FACES, HAIR_COLORS, ITEMS, SKINS, isFree, key, priceOf } from '../avatar/catalog';
import type { Item } from '../avatar/catalog';
import { Live, Portrait, studentSubject } from '../avatar/Figure';
import type { Emote } from '../avatar/figure';
import type { AvatarData, Category } from '../types';
import { useApp } from '../lib/app';
import { RANKS } from '../lib/progress';
import { sounds } from '../lib/audio';
import { Bar, cx } from '../ui/kit';
import { toast } from '../ui/toast';
import { party } from '../ui/Confetti';
import { Coin } from './bits';

const ICON: Record<string, typeof Shirt> = { shirt: Shirt, crown: Crown, scissors: Scissors, glasses: Glasses, footprints: Footprints, medal: Medal, backpack: Backpack, sword: Sword, paw: PawPrint, sparkles: Sparkles, mountain: Mountain };
type Tab = Category | 'look' | 'emotes';
const num = (n: number) => n.toLocaleString('pt-BR');

export function Studio() {
  const { me, saveAvatar, isTeacher, settings } = useApp();
  const price = (c: number) => priceOf(c, settings.shop);
  const [tab, setTab] = useState<Tab>('look');
  const [tryOn, setTryOn] = useState<Item | null>(null);
  const [cue, setCue] = useState<{ e: Emote; n: number } | null>(null);
  const a = me!.avatar;
  const eq = a.equipped;
  const owned = (i: Item) => isFree(i) || isTeacher || a.inventory.includes(key(i));
  const rankOk = (i: Item) => isTeacher || !i.rank || me!.levelRank >= i.rank;
  const shown: AvatarData = useMemo(() => (tryOn ? { ...a, equipped: { ...a.equipped, [tryOn.cat]: tryOn.id } } : a), [a, tryOn]);
  const set = (p: Partial<AvatarData>) => { setTryOn(null); saveAvatar({ ...a, ...p }); };
  const wear = (i: Item) => {
    if (!owned(i)) { setTryOn(tryOn?.id === i.id && tryOn.cat === i.cat ? null : i); return; }
    set({ equipped: { ...eq, [i.cat]: eq[i.cat] === i.id ? undefined : i.id } });
    sounds.playMove();
  };
  const buy = (i: Item) => {
    const cost = price(i.cost);
    if (a.coins < cost) return toast(`Faltam ${num(cost - a.coins)} moedas. Faça as atividades para ganhar.`, 'error');
    set({ coins: a.coins - cost, inventory: [...a.inventory, key(i)], equipped: { ...eq, [i.cat]: i.id } });
    party();
    sounds.playSuccess();
    setCue({ e: 'cheer', n: Date.now() });
  };
  const tabs: { id: Tab; name: string; I: typeof Shirt }[] = [{ id: 'look', name: 'Aparência', I: Smile }, ...CATS.map((c) => ({ id: c.id as Tab, name: c.name, I: ICON[c.icon] })), { id: 'emotes', name: 'Gestos', I: PersonStanding }];
  const view = tab === 'look' || tab === 'emotes' || tab === 'aura' || tab === 'stage' || tab === 'item' || tab === 'companion' ? (tab === 'look' ? 'bust' : 'full') : tab;
  const Sw = ({ colors, value, on, label }: { colors: string[]; value: number; on: (i: number) => void; label: string }) => (
    <div><p className="label">{label}</p><div className="flex flex-wrap gap-2">{colors.map((c, i) => <button key={c} type="button" aria-label={`${label} ${i + 1}`} aria-pressed={value === i} onClick={() => on(i)} className={cx('size-11 rounded-full border-[3px]', value === i ? 'border-court' : 'border-white shadow-[0_0_0_1px_#c9d0e2]')} style={{ background: c }} />)}</div></div>
  );
  return (
    <div className="grid md:overflow-hidden md:grid-cols-[minmax(300px,0.9fr)_1.3fr] md:rounded-3xl md:border md:border-line">
      <div className="sticky top-14 z-10 bg-ink md:static">
        <div className="relative h-[290px] overflow-hidden md:h-[600px]">
          <div className="floor" aria-hidden="true" />
          <Live subject={studentSubject(shown)} view={view} cue={cue} className={cx('absolute inset-x-0 top-0', tryOn ? 'bottom-20 md:bottom-0' : 'bottom-0')} label={`Boneco de ${me!.name}`} />
          <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 font-semibold text-white"><Coin />{num(a.coins)}</span>
          {tryOn && (
            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-white p-3">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{tryOn.name}</p><p className="text-[13px] text-mute">{!rankOk(tryOn) ? `Libera na patente ${RANKS[tryOn.rank! - 1]?.name}` : a.coins < price(tryOn.cost) ? `Faltam ${num(price(tryOn.cost) - a.coins)} moedas` : 'Você já pode comprar'}</p>{a.coins < price(tryOn.cost) && <Bar pct={(a.coins / price(tryOn.cost)) * 100} className="mt-1.5" />}</div>
              {rankOk(tryOn) ? <button className={cx('btn', a.coins < price(tryOn.cost) ? 'btn-line' : 'btn-gold')} onClick={() => buy(tryOn)}><Coin />{num(price(tryOn.cost))}</button> : <Lock className="mr-2 size-5 text-mute" />}
            </div>
          )}
        </div>
      </div>
      <div className="flex min-w-0 flex-col md:h-[600px]">
        <div className="noscroll flex gap-1 overflow-x-auto border-b border-line px-2 py-2" role="tablist" aria-label="Partes do boneco">
          {tabs.map(({ id, name, I }) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setTryOn(null); }} className={cx('flex min-h-14 min-w-[74px] flex-col items-center justify-center gap-1 rounded-xl px-2 text-[12.5px] font-semibold', tab === id ? 'bg-court text-white' : 'text-mute hover:bg-wash')}><I className="size-5" />{name}</button>)}
        </div>
        <div className="slim flex-1 overflow-y-auto p-4">
          {tab === 'look' && (
            <div className="space-y-5">
              <div><p className="label">Personagem</p><div className="flex gap-2">{(['m', 'f'] as const).map((g) => <button key={g} type="button" aria-pressed={a.gender === g} onClick={() => set({ gender: g })} className={cx('flex items-center gap-2 rounded-xl border-2 pr-4 font-semibold', a.gender === g ? 'border-court bg-[#f2f5fe]' : 'border-line')}><Portrait subject={studentSubject({ ...a, gender: g, equipped: { hair: eq.hair } })} className="size-16" alt="" />{g === 'm' ? 'Menino' : 'Menina'}</button>)}</div></div>
              <div><p className="label">Expressão</p><div className="grid grid-cols-4 gap-2">{FACES.map((f) => <button key={f.id} type="button" aria-pressed={a.face === f.id} onClick={() => set({ face: f.id })} className={cx('rounded-xl border-2 pb-1 text-[12px] font-medium leading-tight', a.face === f.id ? 'border-court bg-[#f2f5fe]' : 'border-line')}><Portrait subject={studentSubject({ ...a, face: f.id, equipped: { hair: eq.hair } })} view="accessory" alt="" />{f.name}</button>)}</div></div>
              <Sw label="Tom de pele" colors={SKINS} value={a.skin} on={(skin) => set({ skin })} />
              <Sw label="Cor do cabelo" colors={HAIR_COLORS} value={a.hairColor} on={(hairColor) => set({ hairColor })} />
              <Sw label="Cor dos olhos" colors={EYE_COLORS} value={a.eyes} on={(eyes) => set({ eyes })} />
              {(() => { const cs = ['#2f5bea', '#e0559a', '#1e8a53', '#f08a3c', '#7a4fd0', '#d83a3a', '#16213f', '#0f9aa8', '#f5b82e']; return <Sw label="Sua cor" colors={cs} value={cs.indexOf(a.color)} on={(i) => set({ color: cs[i] })} />; })()}
            </div>
          )}
          {tab === 'emotes' && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{EMOTES.map((e) => {
            const has = !e.cost || isTeacher || a.emotes.includes(e.id);
            return <div key={e.id} className="rounded-xl border border-line p-2 text-center"><button type="button" className="w-full" aria-label={`Ver ${e.name}`} onClick={() => setCue({ e: e.id as Emote, n: Date.now() })}><Portrait subject={studentSubject(a)} view="full" emote={e.id as Emote} alt="" /><p className="text-sm font-semibold">{e.name}</p></button>
              {has ? <p className="flex min-h-9 items-center justify-center gap-1 text-[13px] font-medium text-ok"><Check className="size-4" />É seu</p> : <button className="btn btn-gold btn-sm w-full" onClick={() => { const cost = price(e.cost); if (a.coins < cost) return toast(`Faltam ${num(cost - a.coins)} moedas.`, 'error'); set({ coins: a.coins - cost, emotes: [...a.emotes, e.id] }); party(); }}><Coin />{num(price(e.cost))}</button>}</div>;
          })}</div>}
          {tab !== 'look' && tab !== 'emotes' && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {ITEMS.filter((i) => i.cat === tab).map((i) => {
                const has = owned(i);
                const on = eq[i.cat] === i.id;
                const trying = tryOn?.id === i.id && tryOn.cat === i.cat;
                return (
                  <button key={i.id} type="button" aria-pressed={on} onClick={() => wear(i)} className={cx('relative flex flex-col rounded-xl border-2 p-1.5 text-left', on ? 'border-court bg-[#f2f5fe]' : trying ? 'border-gold bg-warnbg' : 'border-line hover:border-[#b7c1dd]')}>
                    <Portrait subject={studentSubject({ ...a, equipped: { hair: eq.hair, [i.cat]: i.id } })} view={i.cat === 'aura' ? 'full' : i.cat} alt="" className={cx(!has && !rankOk(i) && 'opacity-45')} />
                    <span className="line-clamp-2 min-h-8 text-[12.5px] font-medium leading-tight">{i.name}</span>
                    <span className="mt-1 flex items-center gap-1 text-[13px] font-semibold">{on ? <><Check className="size-4 text-court" />Usando</> : has ? <span className="text-mute">{isFree(i) ? 'Básico' : 'Guardado'}</span> : !rankOk(i) ? <><Lock className="size-3.5" />Patente {i.rank}</> : <><Coin />{num(price(i.cost))}</>}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
