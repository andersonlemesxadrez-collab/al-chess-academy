import * as THREE from 'three';
import type { AvatarData } from '../types';
import type { Persona } from '../lib/bot';
import { EYE_COLORS, HAIR_COLORS, SKINS } from './catalog';
import { at, ball, box, caps, chessPiece, cone, cyl, ext, flat, grp, mat, ring, star, tube, turn } from './kit';
import type { M } from './kit';
import { HX, HY, HZ, accessory, aura, back, companion, crown, face, flame, hair, hat, held, neck, onFace, shade, stage } from './parts';

export interface Rig {
  root: THREE.Group;
  body: THREE.Group; // tudo que pula/gira
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  arm: Record<'l' | 'r', { sh: THREE.Group; el: THREE.Group; hand: THREE.Group }>;
  leg: Record<'l' | 'r', { hip: THREE.Group; knee: THREE.Group }>;
  lids: THREE.Object3D[];
  hold: '' | 'up' | 'front' | 'side' | 'foot' | 'palm';
  tick: ((t: number) => void)[];
  robot: boolean;
}

const UA = 0.17, FA = 0.15, AR = 0.083; // braço
const UL = 0.17, LL = 0.15, LR = 0.118; // perna
const HIP = 0.54;

function skeleton(robot: boolean): Rig {
  const root = new THREE.Group(), body = grp(), hips = grp(), chest = grp(), head = grp();
  root.add(body);
  hips.position.y = HIP;
  body.add(hips);
  chest.position.y = 0.36; // centro do peito, y≈0.9
  hips.add(chest);
  head.position.y = 0.69; // y≈1.65
  chest.add(head);
  const arm = {} as Rig['arm'];
  const leg = {} as Rig['leg'];
  for (const s of ['l', 'r'] as const) {
    const k = s === 'l' ? 1 : -1; // esquerda do boneco = +x
    const sh = grp(), el = grp(), hand = grp();
    sh.position.set(k * 0.285, 0.1, 0);
    el.position.y = -UA - 0.04;
    hand.position.y = -FA - 0.07;
    sh.add(el);
    el.add(hand);
    chest.add(sh);
    arm[s] = { sh, el, hand };
    const hip = grp(), knee = grp();
    hip.position.set(k * 0.135, 0, 0);
    knee.position.y = -UL - 0.06;
    hip.add(knee);
    hips.add(hip);
    leg[s] = { hip, knee };
  }
  return { root, body, hips, chest, head, arm, leg, lids: [], hold: '', tick: [], robot };
}

/* ------------------------------------------------------------------ */
/* Roupas                                                               */
/* ------------------------------------------------------------------ */
interface Fit {
  top: string;
  sleeve?: 'none' | 'short' | 'long' | 'puff';
  sleeveC?: string;
  cuff?: string;
  legs?: 'long' | 'short' | 'bare' | 'tights';
  legC?: string;
  skirt?: { c: string; len: number; w: number; trim?: string };
  o?: { r?: number; m?: number };
  fat?: number;
  extra?: (r: Rig) => void;
}
const gold = { r: 0.25, m: 0.8 };
const torsoPts = (k: number): [number, number][] => [[0, -0.36], [0.16 * k, -0.36], [0.245 * k, -0.3], [0.262 * k, -0.2], [0.25 * k, -0.06], [0.255 * k, 0.06], [0.24 * k, 0.15], [0.15 * k, 0.215], [0.1, 0.225]];
const torso = (c: string, k = 1.05, o = {}) => { const t = turn(torsoPts(k), c, o); t.scale.z = 0.86; return t; };
/** z da frente da camisa, para apliques. */
const fz = (x: number, y: number, k = 1.05) => {
  const r = (y > 0.12 ? 0.235 : y < -0.26 ? 0.25 : 0.258) * k;
  return 0.86 * Math.sqrt(Math.max(0, r * r - x * x)) + 0.004;
};
const on = (m: M, x: number, y: number, dz = 0, rz = 0) => at(m, x, y, fz(x, y) + dz, y > 0.1 ? -0.35 : 0, Math.atan2(x, 0.26) * 0.95, rz);
const stripe = (c: string, y: number, h = 0.05, k = 1.065) => { const r = 0.257 * k; return at(cyl(r, r, h, c, undefined, 40, true), 0, y, 0, 0, 0, 0, [1, 1, 0.86]); };
const tee = (c: string, legC: string, extra?: Fit['extra'], more: Partial<Fit> = {}): Fit => ({ top: c, sleeve: 'short', legs: 'short', legC, extra, ...more });
const zip = (c: string) => (r: Rig) => r.chest.add(at(box(0.022, 0.42, 0.02, c, 0.006), 0, -0.09, 0.232), at(ring(0.17, 0.045, c), 0, 0.19, 0.0, 1.35));
const collar = (r: Rig, c: string) => r.chest.add(at(ring(0.13, 0.035, c), 0, 0.2, 0, 1.45));
const lapels = (r: Rig, c: string, shirt: string, tie?: string) => r.chest.add(
  at(flat([[-0.09, 0.17], [0.09, 0.17], [0, -0.14]], 0.02, shirt, 0.004), 0, 0, 0.215, -0.08),
  ...[-1, 1].map((s) => at(flat([[s * 0.03, 0.2], [s * 0.15, 0.18], [s * 0.13, 0.06], [0, -0.16]], 0.022, c, 0.008), 0, 0, 0.222, -0.08)),
  ...(tie ? [at(flat([[-0.025, 0.14], [0.025, 0.14], [0.034, -0.06], [0, -0.1], [-0.034, -0.06]], 0.02, tie, 0.004), 0, 0, 0.234, -0.08)] : []),
  ...[-0.17, -0.25].map((y) => at(ball(0.015, '#f0b429', undefined, gold), 0.02, y, 0.238)),
);
const belt = (r: Rig, c: string, buckle = '#f0b429') => r.chest.add(stripe(c, -0.29, 0.06, 1.05), at(box(0.085, 0.07, 0.02, buckle, 0.01, gold), 0, -0.29, 0.235));
const kn = (c: string, s: number, o = {}) => at(ext('kn3', () => { const q = new THREE.Shape(); q.moveTo(-0.3, 0); q.bezierCurveTo(-0.3, 0.25, -0.05, 0.3, -0.05, 0.42); q.lineTo(-0.35, 0.34); q.bezierCurveTo(-0.4, 0.5, -0.2, 0.62, -0.1, 0.8); q.bezierCurveTo(0.25, 0.8, 0.35, 0.4, 0.3, 0); q.closePath(); return q; }, 0.04, c, 0.005, o), 0, 0, 0, 0, 0, 0, s);

const FITS: Record<string, (main: string) => Fit> = {
  '': (m) => tee(m, '#33406b', (r) => r.chest.add(on(kn('#ffffff', 0.2), 0.01, -0.12, 0.006))),
  A: () => ({ top: '#2f6bff', sleeve: 'long', sleeveC: '#eef2fb', cuff: '#2f6bff', legs: 'long', legC: '#26345c', extra: (r) => { zip('#eef2fb')(r); r.chest.add(stripe('#eef2fb', -0.06, 0.03)); } }),
  B: () => ({ top: '#22242e', sleeve: 'long', cuff: '#4a4f61', legs: 'long', legC: '#3b4a6b', o: { r: 0.35 }, extra: (r) => { lapels(r, '#2e3140', '#d83a3a'); r.chest.add(on(star(0.05, '#d6dae4', 0.01, gold), 0.14, 0.02)); for (const s of ['l', 'r'] as const) for (const x of [-0.04, 0.04]) r.arm[s].sh.add(at(cone(0.02, 0.05, '#d6dae4', gold), x, 0.1, 0)); } }),
  C: () => ({ top: '#1f2740', sleeve: 'long', legs: 'long', legC: '#1f2740', cuff: '#ffffff', extra: (r) => { lapels(r, '#2b3559', '#ffffff', '#c73a3a'); r.chest.add(on(kn('#f0b429', 0.07, gold), 0.15, 0.0, 0.01)); } }),
  D: () => tee('#ffd21f', '#1f6fd6', (r) => { collar(r, '#1e8a53'); r.chest.add(stripe('#1e8a53', -0.3, 0.03)); number(r, '#1e8a53'); }),
  E: () => ({ top: '#2f55d4', sleeve: 'long', cuff: '#e0342f', legs: 'tights', legC: '#2f55d4', extra: (r) => { r.chest.add(on(star(0.1, '#ffd21f', 0.015), 0, -0.04, 0.004)); belt(r, '#ffd21f', '#e0342f'); r.hips.add(at(ball(0.245, '#e0342f', [1, 0.42, 0.88]), 0, 0.02, 0)); } }),
  F: () => ({ top: '#b9c0cf', sleeve: 'long', sleeveC: '#9aa3b5', legs: 'long', legC: '#9aa3b5', o: { r: 0.3, m: 0.75 }, extra: (r) => { r.chest.add(on(kn('#f0b429', 0.2, gold), 0, -0.1, 0.004)); belt(r, '#5a3a22'); for (const s of ['l', 'r'] as const) { r.arm[s].sh.add(at(ball(0.135, '#c9cfdd', [1, 0.8, 1], { r: 0.3, m: 0.75 }), 0, 0.02, 0)); r.leg[s].knee.add(at(ball(0.1, '#c9cfdd', [1, 1, 0.8], { r: 0.3, m: 0.75 }), 0, 0.02, 0.07)); } } }),
  G: () => ({ top: '#58b368', sleeve: 'long', legs: 'long', legC: '#58b368', fat: 1.14, extra: (r) => { r.chest.add(at(ball(0.2, '#f3e7a1', [0.95, 1.2, 0.5]), 0, -0.1, 0.205)); r.hips.add(tube([[0, 0, -0.16], [0, -0.1, -0.4], [0.02, -0.28, -0.58], [0.06, -0.36, -0.76]], 0.1, '#58b368')); r.chest.add(...[0.1, -0.06, -0.22].map((y) => at(cone(0.06, 0.13, '#f08a3c'), 0, y, -0.28, -1.57))); } }),
  H: () => ({ top: '#f3f5fa', sleeve: 'long', cuff: '#f08a3c', legs: 'long', legC: '#f3f5fa', fat: 1.16, extra: (r) => { r.chest.add(at(box(0.22, 0.15, 0.06, '#c9cfdd', 0.02), 0, -0.07, 0.25), ...['#e0342f', '#1e8a53', '#2f6bff'].map((c, i) => at(ball(0.02, c, undefined, { e: 0.5 }), -0.06 + i * 0.06, -0.05, 0.285)), at(ring(0.17, 0.05, '#c9cfdd'), 0, 0.22, 0, 1.57)); r.chest.add(at(box(0.36, 0.4, 0.16, '#dfe4ee', 0.05), 0, -0.06, -0.28)); } }),
  I: () => ({ top: '#ffe27a', sleeve: 'long', cuff: '#ffffff', legs: 'long', legC: '#ffe27a', fat: 1.06, extra: (r) => { for (const [x, y] of [[-0.12, 0.04], [0.1, -0.04], [-0.06, -0.18], [0.15, -0.2]]) r.chest.add(on(grp(ball(0.035, '#ffffff', [1.2, 0.9, 0.4]), at(ball(0.022, '#ffffff', [1, 1, 0.5]), 0.03, 0.035, 0), at(ball(0.011, '#f08a3c'), 0.055, 0.035, 0.005)), x, y, 0.004)); r.chest.add(...[0.1, -0.02, -0.14].map((y) => at(ball(0.015, '#f08a3c'), 0, y, 0.234))); } }),
  J: () => ({ top: '#ffffff', sleeve: 'puff', legs: 'long', legC: '#4a3a5f', extra: (r) => { for (const y of [0.06, -0.04, -0.14]) r.chest.add(stripe('#c73a3a', y, 0.035, 1.055)); for (const s of [-1, 1]) r.chest.add(at(ball(0.16, '#22242e', [0.75, 1.6, 0.9]), s * 0.17, -0.07, -0.005)); belt(r, '#5a3a22'); } }),
  T1: () => stripes('#c8202f', '#17171c', '#17171c'), T2: () => stripes('#2f7fe0', '#ffffff', '#1b2a4a', true), T3: () => tee('#ffd21f', '#1e8a53', (r) => { collar(r, '#1e8a53'); r.chest.add(stripe('#1e8a53', 0, 0.09)); }),
  T4: () => tee('#ffffff', '#17171c', (r) => { r.chest.add(at(box(0.085, 0.58, 0.49, '#17171c', 0.03), 0, -0.07, 0, 0, 0, 0.62)); collar(r, '#17171c'); }), T5: () => stripes('#ffffff', '#17171c', '#17171c', true),
  K1: () => ({ top: '#e8ebf5', sleeve: 'long', legs: 'long', legC: '#2b2f3f', fat: 1.05, extra: (r) => { for (let i = 0; i < 30; i++) { const row = Math.floor(i / 10); const a = ((i % 10) / 10) * 6.283 + (row % 2 ? 0.314 : 0); const q = at(box(0.085, 0.085, 0.012, '#2f3a5f', 0.003), Math.sin(a) * 0.28, 0.05 - row * 0.087, Math.cos(a) * 0.243, 0, a, 0); r.chest.add(q); } r.chest.add(at(ring(0.17, 0.06, '#2f3a5f'), 0, 0.2, -0.03, 1.2)); } }),
  K2: () => ({ top: '#fbfbf7', sleeve: 'long', legs: 'long', legC: '#fbfbf7', fat: 1.05, extra: (r) => { r.chest.add(...[-1, 1].map((s) => at(box(0.05, 0.4, 0.02, '#e6e6de', 0.008), s * 0.07, 0.02, 0.228, -0.1, 0, s * -0.42)), stripe('#17171c', -0.24, 0.06, 1.1), at(box(0.04, 0.17, 0.02, '#17171c', 0.008), 0.04, -0.33, 0.25, 0, 0, 0.3), at(box(0.04, 0.17, 0.02, '#17171c', 0.008), -0.04, -0.33, 0.25, 0, 0, -0.3)); } }),
  K3: () => ({ top: '#f2c14e', sleeve: 'short', legs: 'long', legC: '#3f64a8', extra: (r) => { r.chest.add(at(turn([[0, -0.365], [0.17, -0.365], [0.262, -0.3], [0.276, -0.2], [0.272, -0.13]], '#3f64a8'), 0, 0, 0, 0, 0, 0, [1.01, 1, 0.88]), at(box(0.26, 0.2, 0.03, '#3f64a8', 0.02), 0, -0.04, 0.225), at(box(0.13, 0.08, 0.02, '#34548f', 0.01), 0, -0.05, 0.245), ...[-1, 1].flatMap((s) => [at(box(0.05, 0.22, 0.02, '#3f64a8', 0.008), s * 0.11, 0.12, 0.185, -0.5), at(ball(0.02, '#f0b429', undefined, gold), s * 0.11, 0.04, 0.245)])); } }),
  K4: () => ({ top: '#23252f', sleeve: 'long', cuff: '#b3262f', legs: 'long', legC: '#23252f', extra: (r) => { r.chest.add(...[-1, 1].map((s) => at(box(0.035, 0.42, 0.02, '#3a3d4c', 0.006), s * 0.05, 0.0, 0.228, -0.08, 0, s * -0.35)), stripe('#b3262f', -0.25, 0.07, 1.08), at(tube([[0.1, -0.25, -0.22], [0.2, -0.3, -0.36], [0.22, -0.5, -0.42]], 0.028, '#b3262f'))); } }),
  K5: () => ({ top: '#4a38a8', sleeve: 'puff', legs: 'bare', skirt: { c: '#4a38a8', len: 0.46, w: 0.38, trim: '#f5b82e' }, extra: (r) => { r.chest.add(...[[0.1, 0.02], [-0.12, -0.08], [0.06, -0.2]].map(([x, y]) => on(star(0.035, '#ffd95a', 0.01, { e: 0.4 }), x, y, 0.003))); belt(r, '#f5b82e', '#ffffff'); } }),
  K6: () => ({ top: '#d94f8c', sleeve: 'puff', legs: 'bare', skirt: { c: '#e873a8', len: 0.5, w: 0.5, trim: '#ffffff' }, extra: (r) => { r.chest.add(stripe('#f5b82e', -0.24, 0.035), on(ball(0.035, '#8fd3ff', [1, 1.2, 0.5], { r: 0.1 }), 0, 0.08, 0.01)); collar(r, '#ffffff'); } }),
  K7: () => ({ top: '#ffb3cf', sleeve: 'none', legs: 'tights', legC: '#ffe3ee', skirt: { c: '#ffd1e2', len: 0.1, w: 0.48, trim: '#ffffff' } }),
  K8: () => ({ top: '#ffffff', sleeve: 'long', legs: 'long', legC: '#4a5675', skirt: { c: '#ffffff', len: 0.22, w: 0.3 }, extra: (r) => { lapels(r, '#f0f2f8', '#8fd3ff', '#2f5bea'); r.chest.add(on(box(0.08, 0.07, 0.012, '#e6e9f2', 0.006), 0.13, -0.02), on(caps(0.008, 0.05, '#e0342f'), 0.12, 0.03, 0.01)); } }),
  K9: () => ({ top: '#ffffff', sleeve: 'long', legs: 'long', legC: '#5d6785', extra: (r) => { collar(r, '#e0342f'); r.chest.add(...[0.08, -0.02, -0.12].flatMap((y) => [-0.05, 0.05].map((x) => on(ball(0.016, '#2a2f45'), x, y))), at(box(0.3, 0.26, 0.025, '#f3f4f8', 0.02), 0, -0.36, 0.225)); } }),
  L1: () => ({ top: '#1b2a4a', sleeve: 'short', legs: 'long', legC: '#1b2a4a', o: { r: 0.35 }, extra: (r) => { r.chest.add(stripe('#36d6c8', -0.02, 0.07), stripe('#ff9a4d', -0.09, 0.03)); } }),
  L2: () => ({ top: '#9a6b42', sleeve: 'long', legs: 'long', legC: '#9a6b42', o: { r: 1 }, fat: 1.16, extra: (r) => { r.chest.add(at(ball(0.2, '#e8d6b8', [0.95, 1.15, 0.5], { r: 1 }), 0, -0.1, 0.21)); r.hips.add(at(ball(0.08, '#9a6b42', undefined, { r: 1 }), 0, 0, -0.25)); } }),
  L3: () => ({ top: '#c9472f', sleeve: 'long', cuff: '#ffe14d', legs: 'long', legC: '#c9472f', fat: 1.06, extra: (r) => { r.chest.add(stripe('#ffe14d', -0.02, 0.045, 1.085), stripe('#ffe14d', -0.2, 0.045, 1.085), at(box(0.03, 0.42, 0.02, '#2a2f45', 0.006), 0, -0.07, 0.24)); collar(r, '#2a2f45'); } }),
  L4: () => ({ top: '#2a2f45', sleeve: 'long', sleeveC: '#5d6785', cuff: '#22d3ee', legs: 'long', legC: '#5d6785', o: { r: 0.3, m: 0.6 }, extra: (r) => { r.chest.add(at(cyl(0.075, 0.075, 0.03, '#22d3ee', { e: 1.3 }), 0, -0.02, 0.232, 1.57), at(ring(0.095, 0.02, '#c9cfdd', undefined, { r: 0.3, m: 0.7 }), 0, -0.02, 0.235), stripe('#22d3ee', -0.26, 0.02, 1.07)); for (const s of ['l', 'r'] as const) { r.arm[s].sh.add(at(box(0.24, 0.16, 0.24, '#3a4268', 0.05, { r: 0.3, m: 0.6 }), 0, 0.03, 0)); r.leg[s].knee.add(at(box(0.15, 0.13, 0.1, '#3a4268', 0.03, { r: 0.3, m: 0.6 }), 0, 0.02, 0.07)); } } }),
  L5: () => ({ top: '#8a1f3d', sleeve: 'long', cuff: '#fbf7ee', legs: 'bare', skirt: { c: '#8a1f3d', len: 0.48, w: 0.42, trim: '#fbf7ee' }, extra: (r) => { r.chest.add(at(box(0.07, 0.5, 0.03, '#fbf7ee', 0.012, { r: 1 }), 0, -0.1, 0.232), at(ring(0.19, 0.075, '#fbf7ee', undefined, { r: 1 }), 0, 0.17, 0, 1.4), on(crownPin(), 0.14, -0.02, 0.01)); belt(r, '#f0b429'); } }),
  L6: () => ({ top: '#16213f', sleeve: 'short', cuff: '#f5b82e', legs: 'long', legC: '#2f5bea', extra: (r) => { collar(r, '#f5b82e'); r.chest.add(on(kn('#f5b82e', 0.12), 0.1, -0.04, 0.004)); } }),
};
const crownPin = () => at(crown('#f0b429', '#c73a3a'), 0, 0, 0, 0, 0, 0, 0.14);
const number = (r: Rig, c: string) => r.chest.add(...[-1].flatMap(() => [at(box(0.035, 0.17, 0.012, c, 0.004), -0.045, -0.09, 0.236), at(ring(0.052, 0.018, c), 0.045, -0.09, 0.234, 0, 0, 0, [0.75, 1.35, 0.5])]));
const stripes = (a: string, b: string, shorts: string, vertical = false): Fit =>
  tee(a, shorts, (r) => {
    if (!vertical) [0.08, -0.06, -0.2].forEach((y) => r.chest.add(stripe(b, y, 0.07, 1.06)));
    else for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283 + 0.39; r.chest.add(at(box(0.085, 0.36, 0.02, b, 0.008), Math.sin(t) * 0.266, -0.085, Math.cos(t) * 0.23, 0, t, 0)); }
    collar(r, b);
  });

function dress(r: Rig, f: Fit, skin: string) {
  const k = 1.05 * (f.fat ?? 1);
  r.chest.add(torso(f.top, k, f.o ?? {}));
  const sc = f.sleeveC ?? f.top;
  const legC = f.legC ?? skin;
  for (const s of ['l', 'r'] as const) {
    const { sh, el, hand } = r.arm[s];
    const ar = AR * (f.fat ? 1.12 : 1);
    sh.add(at(caps(AR, UA, skin), 0, -UA / 2 - 0.01, 0));
    el.add(at(caps(AR * 0.94, FA, skin), 0, -FA / 2 - 0.02, 0));
    if (f.sleeve !== 'none') {
      if (f.sleeve === 'puff') sh.add(at(ball(0.15, sc, [1, 1, 1], f.o), 0, -0.03, 0));
      sh.add(at(caps(ar + 0.02, f.sleeve === 'long' ? UA : UA * 0.5, sc, f.o), 0, f.sleeve === 'long' ? -UA / 2 - 0.01 : -UA * 0.28, 0));
      if (f.sleeve === 'long' || f.sleeve === 'puff') el.add(at(caps(ar + 0.016, FA * 0.8, sc, f.o), 0, -FA / 2, 0));
      if (f.cuff) (f.sleeve === 'short' ? sh : el).add(at(cyl(ar + 0.03, ar + 0.034, 0.05, f.cuff), 0, f.sleeve === 'short' ? -UA * 0.82 : -FA - 0.0, 0));
    }
    const th = s === 'l' ? 1 : -1;
    hand.add(ball(0.1, skin, [0.92, 1, 0.92]), at(ball(0.042, skin, [1, 1.3, 1]), th * -0.06, 0.02, 0.06));
    const { hip, knee } = r.leg[s];
    hip.add(at(caps(LR, UL, f.legs === 'bare' ? skin : legC, f.legs === 'bare' ? {} : f.o), 0, -UL / 2, 0));
    const lr = f.legs === 'long' ? LR * 1.0 : LR * 0.9;
    knee.add(at(caps(lr, LL, f.legs === 'long' || f.legs === 'tights' ? legC : skin, f.legs === 'long' ? f.o : {}), 0, -LL / 2, 0));
    if (f.legs === 'short') hip.add(at(cyl(LR * 1.12, LR * 1.28, 0.2, legC), 0, -0.1, 0));
  }
  if (f.legs !== 'bare') r.hips.add(at(ball(0.245 * (f.fat ?? 1), legC, [1, 0.55, 0.86], f.o), 0, 0, 0));
  if (f.skirt) {
    const { c, len, w, trim } = f.skirt;
    r.hips.add(at(turn([[0.24, 0.1], [0.27, 0.02], [0.27 + (w - 0.27) * 0.6, -len * 0.5], [w, -len]], c, f.o), 0, 0, 0, 0, 0, 0, [1, 1, 0.9]));
    if (trim) r.hips.add(at(ring(w, 0.028, trim, undefined, { r: 1 }), 0, -len, 0, 1.57, 0, 0, [1, 0.9, 1]));
  }
  f.extra?.(r);
}

function shoes(id: string, knee: M, side: number) {
  const y = -LL - 0.115;
  const sneaker = (c: string, sole: string, hi = false, o = {}) => grp(at(ball(0.135, c, [0.92, 0.72, 1.38], o), 0, y + 0.055, 0.05), at(box(0.235, 0.055, 0.37, sole, 0.027), 0, y - 0.015, 0.05), at(box(0.1, 0.03, 0.1, '#ffffff', 0.012), 0, y + 0.14, 0.085, 0.5), hi && at(cyl(0.128, 0.13, 0.13, c, o), 0, y + 0.14, 0));
  switch (id) {
    case 'W': return knee.add(sneaker('#f7f8fc', '#c9d0e2'));
    case 'R': return knee.add(sneaker('#d83a3a', '#ffffff', true));
    case 'N': return knee.add(sneaker('#b6ff3c', '#ff3ca6', false, { e: 0.25 }));
    case 'K': return knee.add(sneaker('#23252f', '#22d3ee', true), at(cyl(0.136, 0.136, 0.025, '#22d3ee', { e: 1 }), 0, y + 0.18, 0));
    case 'B': return knee.add(sneaker('#7a4a28', '#3a2415', true));
    case 'S': return knee.add(at(box(0.22, 0.045, 0.36, '#8a5a2f', 0.02), 0, y - 0.015, 0.05), at(ball(0.11, '#e9c19a', [0.9, 0.55, 1.4]), 0, y + 0.035, 0.05), at(ring(0.1, 0.02, '#5a3a22', Math.PI), 0, y + 0.02, 0.11));
    case 'P': return knee.add(at(ball(0.15, '#ffffff', [1, 0.78, 1.35], { r: 1 }), 0, y + 0.06, 0.05), ...[-1, 1].map((s) => at(ball(0.04, '#ffffff', [0.8, 2.2, 0.6], { r: 1 }), s * 0.05, y + 0.2, 0.1, -0.5, 0, s * -0.2)), ...[-1, 1].map((s) => at(ball(0.016, '#16213f'), s * 0.05, y + 0.1, 0.235)), at(ball(0.018, '#ff9ab5'), 0, y + 0.07, 0.25));
    case 'G': return knee.add(sneaker('#f0b429', '#fff6d6', false, gold));
    case 'F': return knee.add(sneaker('#2f6bff', '#ffffff', true), ...[-0.1, 0.02, 0.14].map((z) => at(cyl(0.05, 0.05, 0.04, '#ff9a4d'), 0, y - 0.06, z + 0.02, 0, 0, 1.57)));
    default: return knee.add(sneaker('#5d6fa8', '#ffffff'));
  }
  void side;
}

function buildFace(r: Rig, skin: string, eye: string, brow: string, mood: string, girl: boolean) {
  const h = r.head;
  // Cabeça com bochechas
  const g = new THREE.SphereGeometry(1, 56, 42);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 + 0.055 * Math.exp(-(((y + 0.28) / 0.35) ** 2));
    p.setXYZ(i, p.getX(i) * HX * k, y * HY, p.getZ(i) * HZ);
  }
  g.computeVertexNormals();
  const head = new THREE.Mesh(g, mat(skin));
  head.castShadow = head.receiveShadow = true;
  h.add(head, at(cyl(0.1, 0.11, 0.2, shade(skin, 0.93)), 0, -0.46, -0.01));
  for (const s of [-1, 1]) h.add(at(ball(0.085, skin, [0.5, 1, 0.8]), s * 0.515, -0.05, -0.02), at(ball(0.045, shade(skin, 0.82), [0.4, 1, 0.8]), s * 0.545, -0.05, 0.0));
  h.add(onFace(ball(0.035, shade(skin, 0.9), [1.1, 0.85, 0.9]), 0, -0.125, 0.012));
  for (const s of [-1, 1]) h.add(onFace(ball(0.07, '#ff7f8a', [1.1, 0.7, 0.08], { o: 0.34 }), s * 0.3, -0.17, 0.004));
  // Olhos
  const wow = mood === 'wow';
  const sleepy = mood === 'cool' || mood === 'calm' || mood === 'focus';
  for (const s of [-1, 1]) {
    if (mood === 'wink' && s === -1) {
      h.add(tubeOn([[s * 0.11, -0.05], [s * 0.185, -0.015], [s * 0.26, -0.05]], 0.016, '#1b1420'));
      continue;
    }
    const e = grp(
      ball(0.1, '#ffffff', [0.86, wow ? 1.22 : 1.08, 0.3], { r: 0.2 }),
      at(ball(0.07, eye, [0.95, 1.12, 0.3], { r: 0.25 }), s * -0.008, -0.006, 0.02),
      at(ball(0.04, '#120d16', [0.95, 1.15, 0.3], { r: 0.1 }), s * -0.008, -0.006, 0.034),
      at(ball(0.02, '#ffffff', [1, 1, 0.5], { e: 0.6 }), 0.022, 0.034, 0.043), at(ball(0.01, '#ffffff', [1, 1, 0.5], { e: 0.6 }), -0.026, -0.03, 0.044),
    );
    r.lids.push(e);
    e.userData.sleepy = sleepy;
    onFace(e, s * 0.185, -0.035, -0.004);
    h.add(e);
    h.add(tubeOn([[s * 0.095, sleepy ? 0.03 : 0.05], [s * 0.185, sleepy ? 0.045 : 0.085], [s * 0.275, sleepy ? 0.025 : 0.045]], girl ? 0.017 : 0.012, '#1b1420'));
    if (girl) h.add(tubeOn([[s * 0.27, 0.045], [s * 0.305, 0.075]], 0.011, '#1b1420'), tubeOn([[s * 0.255, 0.06], [s * 0.28, 0.1]], 0.009, '#1b1420'));
  }
  // Sobrancelhas
  const by = wow ? 0.2 : mood === 'focus' ? 0.115 : 0.145;
  const tilt = mood === 'focus' || mood === 'cool' ? -0.04 : 0.012;
  for (const s of [-1, 1]) h.add(tubeOn([[s * 0.1, by + tilt], [s * 0.19, by + 0.028], [s * 0.28, by - 0.005 + (mood === 'cool' && s === 1 ? 0.04 : 0)]], girl ? 0.014 : 0.02, shade(brow, 0.85)));
  // Boca
  const lip = shade(skin, 0.42);
  if (mood === 'grin' || mood === 'tongue') {
    const m = onFace(grp(ext('smile', () => { const s = new THREE.Shape(); s.moveTo(-0.12, 0.03); s.quadraticCurveTo(0, 0.0, 0.12, 0.03); s.bezierCurveTo(0.1, -0.1, -0.1, -0.1, -0.12, 0.03); return s; }, 0.01, '#6b1a26', 0.006), at(box(0.17, 0.022, 0.014, '#ffffff', 0.006), 0, 0.005, 0.008), at(ball(0.05, '#ff7f8a', [1, mood === 'tongue' ? 1 : 0.5, 0.3]), mood === 'tongue' ? 0.03 : 0, mood === 'tongue' ? -0.075 : -0.05, 0.01)), 0, -0.235, 0.005);
    h.add(m);
  } else if (wow) h.add(onFace(ball(0.05, '#6b1a26', [0.8, 1.15, 0.25]), 0, -0.25, 0));
  else if (mood === 'calm' || mood === 'focus') h.add(tubeOn([[-0.06, -0.245], [0, -0.252], [0.06, -0.245]], 0.011, lip));
  else if (mood === 'cool') h.add(tubeOn([[-0.07, -0.25], [0.02, -0.256], [0.1, -0.215]], 0.012, lip));
  else h.add(tubeOn([[-0.1, -0.215], [-0.05, -0.25], [0, -0.262], [0.05, -0.25], [0.1, -0.215]], 0.013, lip));
}
const tubeOn = (pts: [number, number][], r: number, c: string) => tube(pts.map(([x, y]) => face(x, y, 0.008)), r, c);

/* ------------------------------------------------------------------ */
/* Aluno                                                                */
/* ------------------------------------------------------------------ */
export function buildStudent(a: AvatarData): Rig {
  const r = skeleton(false);
  const skin = SKINS[a.skin] ?? SKINS[1];
  const hc = HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[1];
  const eq = a.equipped;
  buildFace(r, skin, EYE_COLORS[a.eyes] ?? EYE_COLORS[0], hc, a.face, a.gender === 'f');
  const h = hair(eq.hair || (a.gender === 'f' ? 'I' : 'H'), hc);
  const t = eq.hat ? hat(eq.hat, a.color) : null;
  if (h && t?.hide !== 'all') {
    r.head.add(h.cap);
    if (h.top && t?.hide !== 'top') r.head.add(h.top);
    if (h.low) r.head.add(h.low);
  }
  if (t) r.head.add(t.o);
  if (eq.accessory) { const x = accessory(eq.accessory, skin); if (x) r.head.add(x); }
  dress(r, (FITS[eq.outfit ?? ''] ?? FITS[''])(a.color), skin);
  shoes(eq.shoes ?? '', r.leg.l.knee, 1);
  shoes(eq.shoes ?? '', r.leg.r.knee, -1);
  if (eq.neck) { const x = neck(eq.neck); if (x) r.chest.add(x); }
  if (eq.back) {
    const x = back(eq.back, a.color);
    if (x) {
      x.position.z -= 0.2;
      r.chest.add(x);
      animBack(r, x);
    }
  }
  attach(r, eq.item, eq.companion, eq.aura, eq.stage);
  return r;
}
function animBack(r: Rig, x: M) {
  x.traverse((o) => {
    if (o.userData.wing) r.tick.push((t) => { o.rotation.y = o.userData.wing * (0.35 + Math.sin(t * 2.4) * 0.22); });
    if (o.userData.flick) r.tick.push((t) => { o.scale.y = 0.85 + 0.3 * Math.abs(Math.sin(t * 13)); });
    if (o.userData.cape) r.tick.push((t) => { o.rotation.x = 0.05 + Math.sin(t * 1.6) * 0.045; });
  });
}
function attach(r: Rig, item?: string, pet?: string, au?: string, st?: string) {
  if (item) {
    const i = held(item);
    if (i) {
      r.hold = i.hold;
      if (i.hold === 'front') r.chest.add(i.o);
      else if (i.hold === 'foot') at(i.o, -0.42, 0.2, 0.28), r.body.add(i.o);
      else {
        // Mantém o objeto em pé, mesmo com o braço dobrado.
        const up = grp(i.o);
        up.userData.upright = true;
        r.arm.r.hand.add(up);
        if (i.hold === 'palm') i.o.position.y += 0.07;
      }
    }
  }
  if (pet) {
    const c = companion(pet);
    if (c) {
      const p = at(grp(c), 0.86, 0, 0.22, 0, -0.35, 0, 1.05);
      r.root.add(p);
      r.tick.push((t) => { p.position.y = Math.max(0, Math.sin(t * 2.2 + 1)) * 0.035; });
      c.traverse((o) => {
        if (o.userData.petHead) r.tick.push((t) => { o.rotation.z = Math.sin(t * 0.9) * 0.12; o.rotation.y = Math.sin(t * 0.6 + 1) * 0.25; });
        if (o.userData.tail) r.tick.push((t) => { o.rotation.y = Math.sin(t * 5) * 0.35; });
      });
    }
  }
  if (au) {
    const x = aura(au);
    if (x) {
      r.root.add(x.o);
      r.tick.push(x.tick);
    }
  }
  r.root.add(stage(st ?? ''));
}

/* ------------------------------------------------------------------ */
/* Robôs adversários                                                    */
/* ------------------------------------------------------------------ */
export function buildRobot(p: Persona): Rig {
  const r = skeleton(true);
  const { body, trim, glow, head, extra } = p.look;
  const metal = { r: 0.32, m: 0.45 };
  const joint = { r: 0.35, m: 0.7 };
  r.chest.add(at(box(0.54, 0.5, 0.4, body, 0.13, metal), 0, -0.06, 0), at(box(0.34, 0.24, 0.03, trim, 0.06, { r: 0.4 }), 0, -0.04, 0.2), at(chessPieceIcon(glow), 0, -0.13, 0.225), at(cyl(0.09, 0.11, 0.16, '#5d6785', joint), 0, 0.24, 0), ...[-0.2, 0.2].map((x) => at(ball(0.02, '#5d6785', undefined, joint), x, 0.12, 0.195)));
  r.hips.add(at(box(0.4, 0.14, 0.3, trim, 0.06, metal), 0, 0, 0));
  for (const s of ['l', 'r'] as const) {
    const { sh, el, hand } = r.arm[s];
    sh.add(ball(0.115, trim, undefined, metal), at(cyl(0.055, 0.055, UA, '#5d6785', joint), 0, -UA / 2, 0));
    el.add(ball(0.068, '#5d6785', undefined, joint), at(cyl(0.085, 0.1, FA + 0.03, body, metal), 0, -FA / 2 - 0.02, 0));
    hand.add(ball(0.085, trim, undefined, metal), ...[-0.045, 0.045].map((x) => at(caps(0.026, 0.06, trim, metal), x, -0.08, 0.02)), at(caps(0.026, 0.05, trim, metal), 0, -0.05, 0.075, -0.6));
    const { hip, knee } = r.leg[s];
    hip.add(at(cyl(0.06, 0.06, UL + 0.05, '#5d6785', joint), 0, -UL / 2, 0));
    knee.add(ball(0.075, '#5d6785', undefined, joint), at(cyl(0.09, 0.12, LL, body, metal), 0, -LL / 2 - 0.03, 0), at(box(0.25, 0.12, 0.36, trim, 0.055, metal), 0, -LL - 0.09, 0.05));
  }
  const eyes = (z: number, y = 0.02, dx = 0.14) => [-1, 1].map((s) => { const e = at(ball(0.07, glow, [0.8, 1.15, 0.35], { e: 1.5, r: 0.3 }), s * dx, y, z); r.lids.push(e); return e; });
  const mouth = (z: number, y = -0.13) => at(tube([[-0.07, 0.015, 0], [0, -0.02, 0], [0.07, 0.015, 0]], 0.014, glow, { e: 1.5 }), 0, y, z);
  const H = { add: (...o: (M | false | undefined)[]) => o.forEach((x) => x && r.head.add(x)) };
  if (head === 'box') H.add(at(box(0.86, 0.68, 0.66, body, 0.17, metal), 0, -0.02, 0), at(box(0.68, 0.44, 0.04, '#131a30', 0.14, { r: 0.15 }), 0, 0, 0.33), ...eyes(0.36), mouth(0.36), ...[-1, 1].map((s) => at(cyl(0.1, 0.1, 0.09, trim, metal), s * 0.46, 0, 0, 0, 0, 1.57)), at(cyl(0.018, 0.018, 0.2, '#5d6785', joint), 0, 0.41, 0), bulb(r, glow, 0, 0.53, 0));
  if (head === 'dome') H.add(at(ball(0.48, body, [1, 0.94, 0.94], metal), 0, 0, 0), at(ball(0.42, '#131a30', [0.95, 0.66, 0.5], { r: 0.12 }), 0, 0, 0.27), ...eyes(0.475), mouth(0.48), at(ring(0.485, 0.03, trim, undefined, metal), 0, -0.24, 0, 1.57, 0, 0, [0.9, 0.86, 1]), ...[-1, 1].map((s) => at(ball(0.09, trim, [0.6, 1, 1], metal), s * 0.48, 0, 0)), !extra && at(cyl(0.015, 0.015, 0.15, '#5d6785', joint), 0.1, 0.5, 0, 0, 0, -0.2), !extra && bulb(r, glow, 0.12, 0.61, 0));
  if (head === 'tv') H.add(at(box(0.92, 0.7, 0.5, body, 0.1, metal), 0, 0, 0), at(box(0.66, 0.5, 0.03, trim, 0.09, metal), -0.06, 0, 0.245), at(box(0.58, 0.42, 0.03, '#131a30', 0.08, { r: 0.12 }), -0.06, 0, 0.262), ...eyes(0.29, 0.04, 0.13).map((e) => { e.position.x -= 0.06; return e; }), (() => { const m = mouth(0.288, -0.1); m.position.x = -0.06; return m; })(), ...[0.12, 0, -0.12].map((y, i) => at(cyl(0.035, 0.035, 0.04, i ? '#5d6785' : glow, joint), 0.37, y, 0.25, 1.57)), ...[-1, 1].flatMap((s) => [at(cyl(0.013, 0.013, 0.34, '#5d6785', joint), s * 0.13, 0.48, 0, 0, 0, s * -0.5), bulb(r, glow, s * 0.21, 0.63, 0)]));
  if (head === 'knight') H.add(at(grp(at(ext('kbot', () => { const s = new THREE.Shape(); s.moveTo(-0.34, -0.42); s.bezierCurveTo(-0.5, 0, -0.42, 0.42, -0.02, 0.5); s.lineTo(0.06, 0.72); s.lineTo(0.2, 0.46); s.bezierCurveTo(0.44, 0.34, 0.6, 0.1, 0.72, -0.12); s.bezierCurveTo(0.74, -0.28, 0.6, -0.34, 0.48, -0.28); s.bezierCurveTo(0.34, -0.2, 0.24, -0.22, 0.16, -0.2); s.bezierCurveTo(0.22, -0.3, 0.24, -0.36, 0.24, -0.42); s.closePath(); return s; }, 0.34, body, 0.09, metal), 0, 0, -0.06, 0, -Math.PI / 2, 0, 0.92), ...[-1, 1].flatMap((s) => { const e = at(ball(0.07, glow, [0.35, 1, 1], { e: 1.5 }), s * 0.245, 0.14, 0.16); r.lids.push(e); return [e, at(ball(0.03, '#131a30', [0.4, 1, 1]), s * 0.235, -0.1, 0.5)]; }), ...[-0.3, -0.12, 0.06, 0.24].map((y, i) => at(box(0.12, 0.2, 0.14, trim, 0.04, metal), 0, y + 0.1, -0.47 + i * 0.035 + (i === 3 ? 0.06 : 0), -0.2 - i * 0.12))), 0, 0, 0, 0, 0.75, 0));
  if (extra === 'crown') H.add(at(crown('#f0b429', '#2f6fe0'), 0, 0.4, 0));
  if (extra === 'pirate') H.add(hat('P', body)!.o, at(ball(0.1, '#15161c', [1, 1, 0.3]), 0.14, 0.02, 0.475));
  r.root.add(stage(''));
  return r;
}
const bulb = (r: Rig, c: string, x: number, y: number, z: number) => { const b = at(ball(0.05, c, undefined, { e: 1.2 }), x, y, z); r.tick.push((t) => b.scale.setScalar(0.05 * (1 + 0.15 * Math.sin(t * 4)))); return b; };
const chessPieceIcon = (c: string) => kn(c, 0.22, { e: 0.6 });

/* ------------------------------------------------------------------ */
/* Animação                                                             */
/* ------------------------------------------------------------------ */
export type Emote = 'idle' | 'wave' | 'cheer' | 'think' | 'sad' | 'dance' | 'robot' | 'spin' | 'bow' | 'flex' | 'talk';
interface Pose { y: number; ry: number; rz: number; hx: number; hz: number; chest: [number, number, number]; head: [number, number, number]; aL: [number, number, number, number]; aR: [number, number, number, number]; lL: [number, number, number]; lR: [number, number, number] }
const rest = (): Pose => ({ y: 0, ry: 0, rz: 0, hx: 0, hz: 0, chest: [0, 0, 0], head: [0, 0, 0], aL: [0, 0, 0.16, -0.12], aR: [0, 0, -0.16, -0.12], lL: [0, 0.04, 0], lR: [0, -0.04, 0] });

/** Braços: [x, y, z, cotovelo]. Pernas: [x, z, joelho]. */
export function pose(e: Emote, t: number, hold: Rig['hold']): Pose {
  const p = rest();
  const b = Math.sin(t * 2);
  p.chest[0] = b * 0.012;
  p.head = [b * -0.015, Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.5) * 0.03];
  p.aL[2] += b * 0.03;
  p.aR[2] -= b * 0.03;
  if (hold === 'up' || hold === 'palm') p.aR = [-0.7, 0, -0.62, -1.1];
  if (hold === 'side') p.aR = [-0.1, 0, -0.35, -0.35];
  if (hold === 'front') { p.aR = [-0.55, 0.2, -0.25, -1.35 + Math.sin(t * 6) * 0.1]; p.aL = [-1.0, -0.2, 0.45, -0.9]; }
  const s = Math.sin;
  switch (e) {
    case 'wave': p.aL = [0, 0, 1.7, -0.75 - s(t * 9) * 0.35]; p.head[2] = -0.1; break;
    case 'talk': p.aL = [-0.6 + s(t * 5) * 0.2, 0, 0.35, -0.9]; p.head[0] = s(t * 6) * 0.05; break;
    case 'cheer': { const j = Math.abs(s(t * 5)); p.y = j * 0.26; p.aL = [0, 0, 1.8, -0.7 - s(t * 10) * 0.25]; p.aR = [0, 0, -1.8, -0.7 - s(t * 10) * 0.25]; p.lL = [-0.3 * j, 0.15, 0.5 * j]; p.lR = [0.1 * j, -0.15, 0.4 * j]; p.head[0] = -0.15; break; }
    case 'think': p.aL = [-1.15, -0.5, 0.1, -1.75]; p.aR = [-0.45, 0.75, -0.05, -1.45]; p.head = [0.1, 0.2 + s(t * 0.8) * 0.06, 0.13]; break;
    case 'sad': p.head = [0.4, s(t * 1.5) * 0.12, 0]; p.chest[0] = 0.13; p.aL = [0.05, 0, 0.08, -0.05]; p.aR = [0.05, 0, -0.08, -0.05]; break;
    case 'dance': { const k = s(t * 5); p.hx = k * 0.07; p.rz = k * -0.06; p.chest[2] = k * 0.14; p.y = Math.abs(s(t * 10)) * 0.03; p.aL = [-0.6, 0, 1.1 + k * 0.7, -1.2]; p.aR = [-0.6, 0, -1.1 + k * 0.7, -1.2]; p.lL = [0, 0.1 - k * 0.1, k > 0 ? 0.3 * k : 0]; p.lR = [0, -0.1 - k * 0.1, k < 0 ? -0.3 * k : 0]; p.head[2] = k * -0.16; break; }
    case 'robot': { const k = Math.round(s(t * 3) * 2) / 2; const q = Math.round(s(t * 3 + 1.6) * 2) / 2; p.aL = [-1.2 * Math.max(0, k), 0, 0.3, -1.5]; p.aR = [-1.2 * Math.max(0, -k), 0, -0.3, -1.5]; p.chest[1] = q * 0.45; p.head = [0, q * -0.5, 0]; p.y = Math.abs(k) * 0.02; break; }
    case 'spin': p.ry = t * 7; p.y = Math.abs(s(t * 3.5)) * 0.15; p.aL = [0, 0, 1.5, 0]; p.aR = [0, 0, -1.5, 0]; break;
    case 'bow': { const k = Math.max(0, s(t * 1.6)); p.chest[0] = k * 0.75; p.head[0] = k * 0.3; p.aL = [-0.3 * k, -0.6 * k, 0.16, -1.6 * k]; p.aR = [0.5 * k, 0, -0.9 * k - 0.1, -0.2]; break; }
    case 'flex': { const k = s(t * 4) * 0.12; p.aL = [0, 0, 1.5 + k, -1.3]; p.aR = [0, 0, -1.5 - k, -1.3]; p.head[2] = s(t * 2) * 0.1; p.chest[0] = -0.08; break; }
  }
  return p;
}
const Q = new THREE.Quaternion();
export function apply(r: Rig, p: Pose, k: number, t: number) {
  const L = THREE.MathUtils.lerp;
  const rot = (o: THREE.Object3D, x: number, y: number, z: number) => { o.rotation.x = L(o.rotation.x, x, k); o.rotation.y = L(o.rotation.y, y, k); o.rotation.z = L(o.rotation.z, z, k); };
  r.body.position.y = L(r.body.position.y, p.y, k);
  r.body.position.x = L(r.body.position.x, p.hx, k);
  if (Math.abs(p.ry) > 0.01) r.body.rotation.y = p.ry;
  else { r.body.rotation.y = ((r.body.rotation.y + Math.PI) % (2 * Math.PI)) - Math.PI; r.body.rotation.y = L(r.body.rotation.y, 0, k); }
  r.body.rotation.z = L(r.body.rotation.z, p.rz, k);
  rot(r.chest, ...p.chest);
  rot(r.head, ...p.head);
  for (const [s, a] of [['l', p.aL], ['r', p.aR]] as const) {
    rot(r.arm[s].sh, a[0], a[1], a[2]);
    // Com o braço aberto para o lado, o cotovelo dobra nesse plano.
    const side = Math.abs(a[2]) > 1;
    rot(r.arm[s].el, side ? 0 : a[3], 0, side ? (s === 'l' ? -a[3] : a[3]) : 0);
  }
  for (const [s, a] of [['l', p.lL], ['r', p.lR]] as const) {
    rot(r.leg[s].hip, a[0], 0, a[1]);
    rot(r.leg[s].knee, a[2], 0, 0);
  }
  // Pisca
  const c = t % 3.7;
  const shut = c < 0.14 ? Math.sin((c / 0.14) * Math.PI) : 0;
  r.lids.forEach((e) => { e.userData.sy ??= e.scale.y; const open = e.userData.sleepy ? 0.82 : 1; e.scale.y = e.userData.sy * open * (1 - shut * 0.92); });
  r.tick.forEach((f) => f(t));
  // Objetos na mão continuam de pé
  const up = r.arm.r.hand.children.find((o) => o.userData.upright);
  if (up && r.hold !== 'side') {
    r.arm.r.hand.updateWorldMatrix(true, false);
    r.arm.r.hand.getWorldQuaternion(Q).invert();
    const by = r.root.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.body.rotation.y));
    up.quaternion.copy(Q.multiply(by));
  }
}
export { flame, chessPiece };
