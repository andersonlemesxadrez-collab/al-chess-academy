import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type M = THREE.Object3D;
export interface MatOpt { r?: number; m?: number; e?: number; o?: number; double?: boolean; flat?: boolean }

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, o: MatOpt = {}): THREE.MeshStandardMaterial {
  const k = color + JSON.stringify(o);
  let x = mats.get(k);
  if (!x) {
    x = new THREE.MeshStandardMaterial({
      color, roughness: o.r ?? 0.62, metalness: o.m ?? 0, flatShading: !!o.flat, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
      ...(o.e ? { emissive: new THREE.Color(color), emissiveIntensity: o.e } : {}),
      ...(o.o !== undefined ? { transparent: true, opacity: o.o, depthWrite: false } : {}),
    });
    mats.set(k, x);
  }
  return x;
}
const geos = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, f: () => THREE.BufferGeometry) => {
  let g = geos.get(k);
  if (!g) geos.set(k, (g = f()));
  return g;
};
const mesh = (g: THREE.BufferGeometry, color: string, o?: MatOpt) => {
  const m = new THREE.Mesh(g, mat(color, o));
  m.castShadow = o?.o === undefined;
  m.receiveShadow = true;
  return m;
};

/** Posiciona, gira e escala numa linha só. */
export function at<T extends M>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  if (typeof s === 'number') o.scale.multiplyScalar(s);
  else o.scale.multiply(new THREE.Vector3(...s));
  return o;
}
export const grp = (...c: (M | null | undefined | false | '')[]): THREE.Group => {
  const g = new THREE.Group();
  c.forEach((x) => x && g.add(x));
  return g;
};

export const ball = (r: number, color: string, s: [number, number, number] = [1, 1, 1], o?: MatOpt) => {
  const m = mesh(geo('ball', () => new THREE.SphereGeometry(1, 32, 24)), color, o);
  m.scale.set(r * s[0], r * s[1], r * s[2]);
  return m;
};
export const caps = (r: number, len: number, color: string, o?: MatOpt) => mesh(geo(`cap${r}_${len}`, () => new THREE.CapsuleGeometry(r, len, 8, 20)), color, o);
export const box = (w: number, h: number, d: number, color: string, r = 0.03, o?: MatOpt) =>
  mesh(geo(`box${w}_${h}_${d}_${r}`, () => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2))), color, o);
export const cyl = (rt: number, rb: number, h: number, color: string, o?: MatOpt, seg = 32, open = false) =>
  mesh(geo(`cyl${rt}_${rb}_${h}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)), color, o);
export const cone = (r: number, h: number, color: string, o?: MatOpt, seg = 28) => mesh(geo(`cone${r}_${h}_${seg}`, () => new THREE.ConeGeometry(r, h, seg)), color, o);
export const ring = (R: number, r: number, color: string, arc = Math.PI * 2, o?: MatOpt) => mesh(geo(`tor${R}_${r}_${arc}`, () => new THREE.TorusGeometry(R, r, 14, 48, arc)), color, o);
export const lathe = (pts: [number, number][], color: string, o?: MatOpt, seg = 40) =>
  mesh(geo('la' + pts.join() + seg, () => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg)), color, { double: true, ...o });
/** Perfil suave: passa uma curva pelos pontos antes de girar. */
export const turn = (pts: [number, number][], color: string, o?: MatOpt) => {
  const g = geo('tu' + pts.join(), () => {
    const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    return new THREE.LatheGeometry(c.getPoints(40), 40);
  });
  return mesh(g, color, { double: true, ...o });
};
export const tube = (pts: [number, number, number][], r: number, color: string, o?: MatOpt, closed = false) =>
  mesh(geo('tb' + pts.join() + r + closed, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), Math.max(16, pts.length * 8), r, 12, closed)), color, o);
export const ext = (key: string, shape: () => THREE.Shape, depth: number, color: string, bevel = 0.015, o?: MatOpt) =>
  mesh(geo(`ex${key}_${depth}_${bevel}`, () => {
    const g = new THREE.ExtrudeGeometry(shape(), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 16 });
    g.translate(0, 0, -depth / 2);
    return g;
  }), color, o);

export const starShape = (R = 1, r = 0.45, n = 5) => () => {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const q = i % 2 ? r : R;
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  s.closePath();
  return s;
};
export const star = (R: number, color: string, d = 0.04, o?: MatOpt) => ext(`star${R}`, starShape(R, R * 0.45), d, color, R * 0.08, o);
const poly = (pts: [number, number][]) => () => {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  s.closePath();
  return s;
};
export const flat = (pts: [number, number][], d: number, color: string, bevel = 0.012, o?: MatOpt) => ext('pl' + pts.join(), poly(pts), d, color, bevel, o);
export const heart = (s: number, color: string, o?: MatOpt) =>
  at(ext('heart', () => {
    const h = new THREE.Shape();
    h.moveTo(0, -0.9);
    h.bezierCurveTo(-1.3, 0, -0.9, 1, -0.4, 0.95);
    h.bezierCurveTo(-0.1, 0.9, 0, 0.6, 0, 0.5);
    h.bezierCurveTo(0, 0.6, 0.1, 0.9, 0.4, 0.95);
    h.bezierCurveTo(0.9, 1, 1.3, 0, 0, -0.9);
    return h;
  }, 0.35, color, 0.1, o), 0, 0, 0, 0, 0, 0, s);

/* ------------------------------------------------------------------ */
/* Peças de xadrez em 3D (altura ~1)                                    */
/* ------------------------------------------------------------------ */
const knightShape = () => {
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0.2);
  s.bezierCurveTo(-0.22, 0.4, -0.02, 0.45, -0.02, 0.58);
  s.bezierCurveTo(-0.12, 0.52, -0.24, 0.5, -0.3, 0.46);
  s.bezierCurveTo(-0.36, 0.48, -0.36, 0.56, -0.32, 0.6);
  s.bezierCurveTo(-0.24, 0.72, -0.16, 0.8, -0.1, 0.9);
  s.lineTo(-0.06, 1.02);
  s.lineTo(0.02, 0.94);
  s.bezierCurveTo(0.22, 0.9, 0.3, 0.66, 0.25, 0.46);
  s.bezierCurveTo(0.23, 0.36, 0.22, 0.3, 0.22, 0.2);
  s.closePath();
  return s;
};
const BASE: [number, number][] = [[0, 0], [0.3, 0], [0.31, 0.06], [0.27, 0.1], [0.26, 0.14]];
export function chessPiece(t: 'p' | 'n' | 'b' | 'r' | 'q' | 'k', color: string, o: MatOpt = { r: 0.35 }): THREE.Group {
  const L = (p: [number, number][]) => lathe([...BASE, ...p], color, o);
  if (t === 'p') return grp(L([[0.14, 0.24], [0.1, 0.46], [0.18, 0.49], [0.18, 0.53], [0.08, 0.55]]), at(ball(0.16, color, [1, 1, 1], o), 0, 0.67, 0));
  if (t === 'r') return grp(L([[0.18, 0.24], [0.16, 0.6], [0.23, 0.64], [0.24, 0.8], [0.15, 0.8], [0.14, 0.72], [0, 0.72]]), ...[0, 1, 2, 3, 4, 5].map((i) => at(box(0.1, 0.1, 0.08, color, 0.015, o), Math.sin((i / 6) * 6.283) * 0.195, 0.84, Math.cos((i / 6) * 6.283) * 0.195, 0, (i / 6) * 6.283, 0)));
  if (t === 'b') return grp(L([[0.15, 0.24], [0.1, 0.56], [0.19, 0.6], [0.18, 0.64], [0.1, 0.66]]), at(ball(0.15, color, [1, 1.35, 1], o), 0, 0.82, 0), at(ball(0.05, color, [1, 1, 1], o), 0, 1.05, 0));
  if (t === 'n') return grp(L([[0.22, 0.2], [0, 0.22]]), at(ext('knight', knightShape, 0.2, color, 0.045, o), 0, 0.02, 0, 0, -Math.PI / 2, 0), at(ball(0.028, '#111827'), 0.14, 0.76, 0.13), at(ball(0.028, '#111827'), -0.14, 0.76, 0.13));
  const top = t === 'q'
    ? [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(ball(0.045, color, [1, 1, 1], o), Math.sin((i / 8) * 6.283) * 0.2, 1.02, Math.cos((i / 8) * 6.283) * 0.2)), at(ball(0.07, color, [1, 1, 1], o), 0, 1.06, 0)]
    : [at(box(0.06, 0.24, 0.05, color, 0.015, o), 0, 1.16, 0), at(box(0.17, 0.06, 0.05, color, 0.015, o), 0, 1.18, 0)];
  return grp(L([[0.17, 0.24], [0.11, 0.64], [0.21, 0.69], [0.2, 0.73], [0.12, 0.75], [0.21, 0.99], [0.12, 1.02], [0, 1.04]]), ...top);
}
