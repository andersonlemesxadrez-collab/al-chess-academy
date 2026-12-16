import { useSyncExternalStore } from 'react';
import type { Notation } from './pgn';

export interface Prefs { board: string; pieces: string; sound: boolean; notation: Notation; anim: boolean; coords: boolean; dests: boolean }
const KEY = 'al_prefs';
const DEF: Prefs = { board: 'torneio', pieces: 'cburnett', sound: true, notation: 'pt', anim: true, coords: true, dests: true };

/* localStorage pode lançar erro no Safari (modo privado). */
export const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* sem espaço ou bloqueado */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* bloqueado */ } },
};
let cur: Prefs = (() => {
  try { return { ...DEF, ...JSON.parse(ls.get(KEY) ?? '{}') }; } catch { return DEF; }
})();
const subs = new Set<() => void>();
export const getPrefs = () => cur;
export function setPrefs(p: Partial<Prefs>) {
  cur = { ...cur, ...p };
  ls.set(KEY, JSON.stringify(cur));
  subs.forEach((f) => f());
}
export const usePrefs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getPrefs);

export const BOARDS: Record<string, { name: string; light: string; dark: string; last: string }> = {
  torneio: { name: 'Torneio', light: '#e8edf6', dark: '#5b7bb4', last: 'rgba(245,190,60,.55)' },
  madeira: { name: 'Madeira', light: '#f0d9b5', dark: '#b58863', last: 'rgba(205,210,80,.6)' },
  vinil: { name: 'Vinil verde', light: '#ebecd0', dark: '#6f9a55', last: 'rgba(246,235,90,.6)' },
  noite: { name: 'Noite', light: '#8a97b8', dark: '#3c4a70', last: 'rgba(90,200,220,.5)' },
  coral: { name: 'Coral', light: '#fdeee6', dark: '#e28b72', last: 'rgba(90,170,200,.5)' },
  lilas: { name: 'Lilás', light: '#f1ecfb', dark: '#9a86cf', last: 'rgba(250,205,90,.6)' },
  gelo: { name: 'Gelo', light: '#f2fafc', dark: '#83b7c9', last: 'rgba(250,190,90,.55)' },
  papel: { name: 'Papel', light: '#ffffff', dark: '#c4c9d1', last: 'rgba(120,170,250,.5)' },
};
export const PIECE_SETS: Record<string, string> = { cburnett: 'Clássicas', chessnut: 'Modernas', fantasy: 'Reino', rhosgfx: 'Divertidas' };
