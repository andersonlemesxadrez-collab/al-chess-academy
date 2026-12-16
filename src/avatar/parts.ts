import * as THREE from 'three';
import { at, ball, box, caps, chessPiece, cone, cyl, ext, flat, grp, heart, lathe, mat, ring, star, tube, turn } from './kit';
import type { M, MatOpt } from './kit';

const V = THREE.Vector3;
/** Raios da cabeça. */
export const HX = 0.5, HY = 0.46, HZ = 0.46;
export const face = (x: number, y: number, out = 0): [number, number, number] => [x, y, HZ * Math.sqrt(Math.max(0, 1 - (x / HX) ** 2 - (y / HY) ** 2)) + out];
/** Encosta um objeto na superfície do rosto, olhando para fora. */
export const onFace = <T extends M>(o: T, x: number, y: number, out = 0, roll = 0): T => {
  const p = face(x, y, 0);
  const n = new V(p[0] / HX ** 2, p[1] / HY ** 2, p[2] / HZ ** 2).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), n);
  o.position.set(p[0] + n.x * out, p[1] + n.y * out, p[2] + n.z * out);
  o.quaternion.copy(q.multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), roll)));
  return o;
};
const shade = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
export { shade };

/* ------------------------------------------------------------------ */
/* Cabelo                                                               */
/* ------------------------------------------------------------------ */
/** Casca de cabelo: uma esfera maior cuja parte do rosto afunda para dentro da cabeça. */
function hairCap(color: string, front: (x: number) => number, back: number, k = 1.07, o: MatOpt = { r: 0.75 }): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 72, 54);
  const p = g.attributes.position;
  const v = new V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const x = v.x * HX, y = v.y * HY;
    const side = Math.min(1, Math.max(0, (v.z + 0.15) / 0.45)); // 0 atrás, 1 na frente
    const limit = back * (1 - side) + front(x) * side;
    const t = THREE.MathUtils.smoothstep(y, limit - 0.035, limit + 0.03);
    const s = THREE.MathUtils.lerp(0.86, k, t);
    p.setXYZ(i, v.x * HX * s, v.y * HY * s, v.z * HZ * s);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, o));
  m.castShadow = true;
  return m;
}
export interface Hair { cap: M; top?: M; low?: M }
const lock = (pts: [number, number, number][], r0: number, color: string): M => {
  // mecha que afina na ponta
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new V(...q)));
  const g = new THREE.TubeGeometry(c, 18, 1, 12, false);
  const pos = g.attributes.position;
  const N = 12 + 1;
  for (let i = 0; i <= 18; i++) {
    const cc = c.getPointAt(i / 18);
    const r = r0 * Math.sin(Math.PI * (0.22 + 0.76 * (i / 18))) + 0.004;
    for (let j = 0; j < N; j++) {
      const k = i * N + j;
      const d = new V().fromBufferAttribute(pos, k).sub(cc).multiplyScalar(r);
      pos.setXYZ(k, cc.x + d.x, cc.y + d.y, cc.z + d.z);
    }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, { r: 0.75 }));
  m.castShadow = true;
  return m;
};
export function hair(id: string, c: string): Hair | null {
  const std = (x: number) => 0.2 - 0.1 * Math.cos(x * 4) + Math.abs(x) * -0.28 + 0.1;
  switch (id) {
    case 'Z': return null;
    case 'A': return {
      cap: hairCap(c, (x) => 0.2 + 0.06 * Math.sin(x * 18), -0.16),
      top: grp(...[[-0.3, 0.3, 0.2, 0.9], [-0.12, 0.4, 0.28, 0.35], [0.1, 0.41, 0.28, -0.3], [0.3, 0.31, 0.2, -0.9], [-0.2, 0.42, 0, 0.5], [0.2, 0.42, 0, -0.5], [0, 0.46, 0.05, 0], [-0.4, 0.14, -0.05, 1.3], [0.4, 0.14, -0.05, -1.3], [-0.2, 0.3, -0.3, 0.6], [0.2, 0.3, -0.3, -0.6], [0, 0.36, -0.26, 0]].map(([x, y, z, r]) => at(cone(0.15, 0.36, c, { r: 0.75 }), x * 1.05, y + 0.08, z, z * 1.1, 0, r))),
    };
    case 'B': return {
      cap: hairCap(c, (x) => 0.23 - x * x * 0.3, -0.02, 1.045), top: at(ball(0.4, c, [1, 0.42, 1], { r: 0.8 }), 0, 0.4, 0.02),
      low: at(ring(0.485, 0.028, '#e23b3b'), 0, 0.17, 0, Math.PI / 2 - 0.12, 0, 0, [1.02, 0.97, 1]),
    };
    case 'C': return { cap: hairCap(c, std, -0.2), top: at(crown('#f5b82e', '#c73a3a'), 0, 0.4, 0) };
    case 'D': return {
      cap: hairCap(c, (x) => 0.2 - x * x * 0.4, -0.2),
      top: grp(...Array.from({ length: 46 }, (_, i) => {
        const y = 1 - (i / 45) * 1.15;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.4;
        const z = Math.sin(a) * r;
        if (y < 0.42 && z > 0.25) return null;
        return at(ball(0.2, c, [1, 1, 1], { r: 0.95 }), Math.cos(a) * r * 0.56, y * 0.52 + 0.12, z * 0.52 - 0.04);
      })),
    };
    case 'E': return {
      cap: hairCap(c, std, -0.16), top: lock([[-0.3, 0.36, 0.24], [0, 0.4, 0.36], [0.26, 0.27, 0.37], [0.4, 0.1, 0.26]], 0.12, c),
      low: grp(at(ball(0.1, '#e0559a'), 0.16, 0.44, -0.3), lock([[0.16, 0.45, -0.32], [0.4, 0.62, -0.4], [0.68, 0.32, -0.36], [0.64, -0.2, -0.26]], 0.17, c)),
    };
    case 'F': return {
      cap: hairCap(c, (x) => 0.31 - Math.abs(x) * 0.42, -0.2),
      low: grp(...[-1, 1].flatMap((s) => [...[0, 1, 2, 3, 4, 5].map((i) => at(ball(0.1 - i * 0.006, c, [1, 0.85, 1], { r: 0.8 }), s * (0.46 + i * 0.012), -0.12 - i * 0.125, -0.02 + i * 0.02)), at(ball(0.065, '#f5b82e'), s * 0.53, -0.85, 0.08), at(cone(0.07, 0.14, c), s * 0.53, -0.95, 0.08, Math.PI)])),
    };
    case 'G': return {
      cap: hairCap(shade(c, 0.75), (x) => 0.24 - x * x * 0.3, -0.05, 1.025),
      top: grp(...[-1.25, -0.8, -0.4, 0, 0.4, 0.8].map((a) => at(cone(0.13, 0.44, c, { r: 0.7 }), 0, Math.cos(a) * 0.56, Math.sin(a) * 0.54, a, 0, 0, [0.55, 1, 1.25]))),
    };
    case 'H': return { cap: hairCap(c, (x) => 0.22 - 0.05 * Math.sin(x * 9 + 1) - x * x * 0.35, -0.12, 1.06), top: grp(lock([[-0.22, 0.4, 0.2], [0, 0.46, 0.32], [0.24, 0.35, 0.36]], 0.1, c), lock([[0.05, 0.45, 0.05], [0.22, 0.5, 0.2], [0.38, 0.32, 0.22]], 0.1, c)) };
    case 'I': return {
      cap: hairCap(c, (x) => 0.31 - Math.abs(x) * 0.36, -0.3, 1.08),
      low: grp(at(ball(0.5, c, [1, 1.3, 0.48], { r: 0.75 }), 0, -0.24, -0.27), ...[-1, 1].map((s) => lock([[s * 0.3, 0.36, 0.2], [s * 0.49, 0.1, 0.16], [s * 0.5, -0.25, 0.08], [s * 0.45, -0.66, 0.06]], 0.13, c))),
    };
    case 'J': return { cap: hairCap(c, (x) => 0.31 - Math.abs(x) * 0.4, -0.2), top: grp(...[-1, 1].flatMap((s) => [at(ball(0.2, c, [1, 1, 1], { r: 0.8 }), s * 0.36, 0.45, -0.05), at(ring(0.13, 0.03, '#e0559a'), s * 0.3, 0.35, -0.04, Math.PI / 2, s * 0.6, 0)])) };
    case 'K': return {
      cap: hairCap(c, (x) => 0.2 - x * x * 0.3, -0.25),
      top: grp(...Array.from({ length: 34 }, (_, i) => {
        const a = i * 2.4, y = 0.95 - (i / 33) * 0.95, r = Math.sqrt(1 - y * y), z = Math.sin(a) * r;
        if (y < 0.5 && z > 0.45) return null;
        return at(ball(0.13, c, [1, 1, 1], { r: 0.85 }), Math.cos(a) * r * 0.5, y * 0.46 + 0.04, z * 0.47);
      })),
      low: grp(...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => at(ball(0.12 - i * 0.012, c, [1, 1, 1], { r: 0.85 }), s * (0.48 + i * 0.02), -0.02 - i * 0.16, -0.05)))),
    };
    case 'L': return { cap: hairCap(c, () => 0.14, -0.3, 1.09), low: grp(at(ball(0.5, c, [1.04, 0.8, 0.5], { r: 0.75 }), 0, -0.14, -0.25), ...[-1, 1].map((s) => lock([[s * 0.36, 0.3, 0.22], [s * 0.5, 0.08, 0.14], [s * 0.5, -0.16, 0.12], [s * 0.43, -0.36, 0.15]], 0.12, c))) };
    case 'M': return { cap: hairCap(c, () => 0.13, 0.02, 1.12) };
    case 'N': return {
      cap: hairCap(c, (x) => 0.24 - x * x * 0.3, -0.1),
      low: grp(...Array.from({ length: 17 }, (_, i) => {
        const a = -0.35 + (i / 16) * (Math.PI + 0.7);
        const x = Math.cos(a) * 0.5, z = -Math.sin(a) * 0.47;
        return at(caps(0.052, 0.42 + (i % 3) * 0.06, i % 5 === 0 ? '#c98a2b' : c, { r: 0.95 }), x * 1.04, -0.13 - (i % 3) * 0.03, z, 0, 0, x * 0.16);
      })),
    };
    case 'O': return { cap: hairCap(c, (x) => 0.27 - x * x * 0.4, -0.05, 1.04), top: grp(lock([[-0.3, 0.32, 0.22], [-0.24, 0.52, 0.34], [0.05, 0.64, 0.34], [0.32, 0.5, 0.24]], 0.17, c), lock([[-0.2, 0.4, 0.06], [0, 0.56, 0.14], [0.3, 0.44, 0.08]], 0.17, c)) };
    default: return { cap: hairCap(c, std, -0.15) };
  }
}

/* ------------------------------------------------------------------ */
/* Chapéus (hide: 'top' esconde o volume do cabelo, 'all' esconde tudo) */
/* ------------------------------------------------------------------ */
export function crown(gold: string, gem: string): M {
  const pts = 7;
  return grp(
    at(cyl(0.33, 0.3, 0.16, gold, { r: 0.25, m: 0.85, double: true }, 40, true), 0, 0.08, 0), at(ring(0.305, 0.028, gold, undefined, { r: 0.25, m: 0.85 }), 0, 0, 0, Math.PI / 2),
    ...Array.from({ length: pts }, (_, i) => {
      const a = (i / pts) * 6.283;
      return grp(at(cone(0.085, 0.2, gold, { r: 0.25, m: 0.85 }, 4), Math.sin(a) * 0.33, 0.25, Math.cos(a) * 0.33, 0, a, 0), at(ball(0.035, i % 2 ? '#ffffff' : gem, undefined, { r: 0.15 }), Math.sin(a) * 0.33, 0.36, Math.cos(a) * 0.33), at(ball(0.035, i % 2 ? gem : '#2f6fe0', undefined, { r: 0.15 }), Math.sin(a) * 0.325, 0.08, Math.cos(a) * 0.325));
    }),
  );
}
const dome = (c: string, k = 1.13, from = 0.1, o = {}) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, 6.2832, 0, Math.acos(from)), mat(c, { double: true, ...o }));
  m.scale.set(HX * k, HY * k * 1.02, HZ * k);
  m.castShadow = true;
  return m;
};
export function hat(id: string, main: string): { o: M; hide: 'top' | 'all' | 'none' } | null {
  const gold = { r: 0.25, m: 0.85 };
  switch (id) {
    case 'C': return { hide: 'top', o: grp(dome(main, 1.12, 0.32), at(cyl(0.42, 0.42, 0.035, shade(main, 0.75), undefined, 40), 0, 0.21, 0.34, 0.02, 0, 0, [0.95, 1, 1]), at(ball(0.04, shade(main, 0.7)), 0, 0.53, 0), onFace(chessPieceFlat('#fff'), 0, 0.27, 0.08)) };
    case 'B': return { hide: 'top', o: grp(dome(main, 1.14, 0.22, { r: 0.95 }), at(ring(0.5, 0.065, '#ffffff', undefined, { r: 0.95 }), 0, 0.13, 0, Math.PI / 2, 0, 0, [1.04, 0.95, 1]), at(ball(0.14, '#ffffff', undefined, { r: 1 }), 0, 0.6, 0)) };
    case 'T': return { hide: 'top', o: at(grp(at(cyl(0.6, 0.6, 0.035, '#1b1b22'), 0, 0, 0), at(cyl(0.4, 0.36, 0.55, '#1b1b22'), 0, 0.28, 0), at(cyl(0.375, 0.37, 0.09, '#c73a3a'), 0, 0.07, 0)), 0.04, 0.3, 0, -0.05, 0, -0.1) };
    case 'W': return { hide: 'top', o: at(grp(at(cyl(0.66, 0.68, 0.035, '#3a2a86'), 0, 0, 0), at(cone(0.4, 0.75, '#4a38a8'), 0, 0.38, 0), at(cone(0.12, 0.3, '#4a38a8'), 0.1, 0.8, 0, 0, 0, -0.8), at(cyl(0.4, 0.405, 0.08, '#f5b82e'), 0, 0.05, 0), ...[[0.2, 0.25, 0.22], [-0.16, 0.42, 0.14], [0.02, 0.6, 0.13]].map(([x, y, z]) => at(star(0.06, '#ffd95a', 0.02, { e: 0.5 }), x, y, z, -0.45, x * 1.5, 0.2))), 0, 0.3, -0.02, -0.08, 0, 0.03) };
    case 'Y': return { hide: 'none', o: grp(at(ring(0.53, 0.03, '#1b1b22', Math.PI), 0, 0.02, 0), ...[-1, 1].flatMap((s) => [at(cone(0.16, 0.3, '#2a2a35', undefined, 4), s * 0.3, 0.56, 0, 0, 0.78, s * -0.35), at(cone(0.09, 0.2, '#f29ab4', undefined, 4), s * 0.305, 0.54, 0.07, 0.1, 0.78, s * -0.35)])) };
    case 'U': return { hide: 'none', o: grp(at(ring(0.53, 0.035, '#f7b8d8', Math.PI), 0, 0.02, 0), at(cone(0.085, 0.45, '#ffd95a', { r: 0.3, m: 0.4 }), 0, 0.68, 0.16, 0.3), ...[0, 1, 2].map((i) => at(ring(0.07 - i * 0.02, 0.012, '#fff1b8'), 0, 0.56 + i * 0.12, 0.125 + i * 0.036, Math.PI / 2 + 0.3)), ...[-1, 1].map((s) => at(cone(0.1, 0.22, '#ffffff'), s * 0.32, 0.5, 0, 0, 0, s * -0.4)), ...[-0.22, -0.11, 0.11, 0.22].map((x, i) => at(ball(0.075, ['#8fd3ff', '#c9a6ff', '#ffb3d1', '#b5f0c8'][i]), x, 0.5 - Math.abs(x) * 0.25, 0.2))) };
    case 'P': return { hide: 'top', o: at(grp(dome('#1c1c24', 1.14, 0.3), at(ext('pirate', () => { const s = new THREE.Shape(); s.moveTo(-0.72, 0); s.quadraticCurveTo(-0.45, 0.5, 0, 0.52); s.quadraticCurveTo(0.45, 0.5, 0.72, 0); s.quadraticCurveTo(0, 0.16, -0.72, 0); return s; }, 0.05, '#1c1c24', 0.02), 0, 0.12, 0.4, -0.22), at(tube([[-0.72, 0, 0], [-0.4, 0.4, 0], [0, 0.53, 0], [0.4, 0.4, 0], [0.72, 0, 0]], 0.022, '#f5b82e', gold), 0, 0.12, 0.43, -0.22), at(grp(ball(0.1, '#f7f3e8', [1, 0.95, 0.4]), at(box(0.1, 0.06, 0.05, '#f7f3e8', 0.02), 0, -0.1, 0), at(ball(0.025, '#1c1c24'), -0.04, 0, 0.035), at(ball(0.025, '#1c1c24'), 0.04, 0, 0.035)), 0, 0.4, 0.4, -0.22)), 0, 0, 0.02) };
    case 'K': return { hide: 'top', o: at(grp(at(cyl(0.35, 0.28, 0.12, '#f3f4f8', { r: 0.2, m: 0.6, double: true }, 40, true), 0, 0.05, 0), at(ring(0.29, 0.035, '#f5b82e', undefined, gold), 0, 0, 0, Math.PI / 2), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return grp(at(cone(0.07, 0.3, '#f3f4f8', { r: 0.2, m: 0.6 }), Math.sin(a) * 0.36, 0.24, Math.cos(a) * 0.36, Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2), at(ball(0.05, '#f5b82e', undefined, gold), Math.sin(a) * 0.39, 0.41, Math.cos(a) * 0.39)); })), 0, 0.41, 0) };
    case 'R': return { hide: 'top', o: at(grp(at(cyl(0.42, 0.42, 0.06, '#d9dce6'), 0, 0, 0), at(cyl(0.36, 0.38, 0.3, '#eceef5'), 0, 0.17, 0), at(cyl(0.43, 0.4, 0.1, '#eceef5'), 0, 0.36, 0), ...Array.from({ length: 6 }, (_, i) => at(box(0.19, 0.14, 0.1, '#eceef5', 0.02), Math.sin((i / 6) * 6.283) * 0.37, 0.46, Math.cos((i / 6) * 6.283) * 0.37, 0, (i / 6) * 6.283)), at(box(0.1, 0.16, 0.02, '#3a4672', 0.01), 0, 0.15, 0.375)), 0, 0.36, 0) };
    case 'N': return { hide: 'all', o: grp(hairCap('#c3c9d6', () => 0.17, -0.42, 1.16, { r: 0.3, m: 0.75 }), faceHole('#c3c9d6', { r: 0.3, m: 0.75 }), at(ext('knighthelm', () => { const s = new THREE.Shape(); s.moveTo(-0.3, 0); s.bezierCurveTo(-0.45, 0.35, -0.15, 0.55, 0.1, 0.6); s.lineTo(0.16, 0.76); s.lineTo(0.26, 0.6); s.bezierCurveTo(0.44, 0.48, 0.5, 0.36, 0.62, 0.26); s.lineTo(0.55, 0.12); s.bezierCurveTo(0.42, 0.16, 0.34, 0.2, 0.24, 0.2); s.lineTo(0.2, 0); s.closePath(); return s; }, 0.16, '#3a5bd0', 0.04), 0, 0.42, -0.06, 0, -Math.PI / 2, 0, 0.85), ...[-1, 1].map((s) => at(ball(0.03, '#fff'), s * 0.12, 0.82, 0.18))) };
    case 'A': return { hide: 'none', o: grp(at(ball(0.68, '#bfe6ff', [1, 0.98, 1], { r: 0.05, o: 0.25 }), 0, 0.02, 0), at(ring(0.46, 0.07, '#f3f5fa'), 0, -0.46, 0, Math.PI / 2), ...[-1, 1].map((s) => at(cyl(0.12, 0.12, 0.1, '#f08a3c'), s * 0.68, 0, 0, 0, 0, Math.PI / 2)), at(cyl(0.012, 0.012, 0.24, '#c3c9d6'), 0.68, 0.2, 0), at(ball(0.04, '#ff4d4d', undefined, { e: 0.8 }), 0.68, 0.33, 0)) };
    case 'V': return { hide: 'top', o: grp(dome('#9aa3b5', 1.13, 0.18, { r: 0.35, m: 0.7 }), at(ring(0.515, 0.05, '#b98a3c', undefined, gold), 0, 0.1, 0, Math.PI / 2, 0, 0, [1.04, 0.96, 1]), at(box(0.07, 0.5, 0.05, '#b98a3c', 0.02, gold), 0, 0.36, 0.38, -0.85), ...[-1, 1].map((s) => lock([[s * 0.48, 0.24, 0], [s * 0.72, 0.34, 0], [s * 0.8, 0.6, 0.02], [s * 0.7, 0.84, 0.04]], 0.11, '#f4ead2'))) };
    case 'H': return { hide: 'top', o: at(grp(at(turn([[0.35, 0], [0.6, -0.03], [0.78, 0.04]], '#e6bf6a', { r: 0.95 }), 0, 0, 0), at(dome('#ecc878', 0.95, 0, { r: 0.95 }), 0, -0.02, 0), at(cyl(0.478, 0.482, 0.08, '#c73a3a', undefined, 40, true), 0, 0.04, 0)), 0, 0.24, 0, -0.12) };
    case 'F': return { hide: 'top', o: at(grp(at(cyl(0.42, 0.4, 0.24, '#ffffff'), 0, 0.08, 0), ...Array.from({ length: 7 }, (_, i) => at(ball(0.21, '#ffffff'), Math.sin((i / 7) * 6.283) * 0.27, 0.34, Math.cos((i / 7) * 6.283) * 0.27)), at(ball(0.3, '#ffffff'), 0, 0.42, 0)), 0, 0.28, 0, -0.06, 0, 0.06) };
    case 'G': return { hide: 'top', o: at(grp(ball(0.56, '#8a3b4a', [1, 0.28, 0.95], { r: 0.95 }), at(caps(0.018, 0.05, '#6d2d39'), 0, 0.17, 0)), 0.08, 0.35, -0.02, -0.12, 0, -0.2) };
    case 'L': return { hide: 'none', o: grp(...[-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => { const a = 0.25 + i * 0.33; return at(ball(0.1, i % 2 ? '#c99a1e' : '#f0c140', [0.55, 1, 0.25], gold), s * Math.sin(a) * 0.53, 0.2 + Math.cos(a) * 0.04, Math.cos(a) * 0.5, 0.2, s * a, s * -0.7); }))) };
    case 'X': return { hide: 'top', o: at(grp(at(ball(0.66, '#d83a3a', [1, 0.72, 1]), 0, 0.14, 0), at(cyl(0.64, 0.45, 0.14, '#fbeedd'), 0, 0.02, 0), ...[[0, 0.42, 0.48, 0.13], [-0.42, 0.36, 0.28, 0.11], [0.42, 0.34, 0.3, 0.12], [0.1, 0.58, 0.1, 0.13], [-0.3, 0.5, -0.2, 0.12], [0.35, 0.42, -0.3, 0.11]].map(([x, y, z, r]) => at(ball(r, '#ffffff'), x, y, z, 0, 0, 0, 0.95))), 0, 0.22, 0) };
    case 'S': return { hide: 'top', o: at(grp(turn([[0.36, 0.02], [0.6, -0.02], [0.82, 0.02], [0.9, 0.14]], '#d9a65a', { r: 0.95 }), at(cone(0.4, 0.6, '#d9a65a', { r: 0.95 }), 0, 0.28, 0), at(ring(0.36, 0.03, '#c73a3a'), 0, 0.06, 0, Math.PI / 2), at(ring(0.9, 0.025, '#2f9e5b'), 0, 0.14, 0, Math.PI / 2)), 0, 0.28, 0, -0.1) };
    case 'E': return { hide: 'none', o: grp(at(ring(0.53, 0.03, '#ffffff', Math.PI), 0, 0.02, 0), ...[-1, 1].flatMap((s) => [at(ball(0.13, '#ffffff', [0.85, 2.4, 0.5]), s * 0.2, 0.78, 0, 0, 0, s * -0.16), at(ball(0.08, '#f7a9c0', [0.85, 2.6, 0.4]), s * 0.2, 0.77, 0.05, 0, 0, s * -0.16)])) };
    case 'D': return { hide: 'all', o: grp(hairCap('#3fa66a', () => 0.2, -0.45, 1.18, { r: 0.85 }), faceHole('#3fa66a', { r: 0.85 }), ...[-0.9, -0.45, 0, 0.45].map((a) => at(cone(0.09, 0.22, '#f5b82e'), 0, Math.cos(a) * 0.62, Math.sin(a) * -0.58, -a)), ...[-1, 1].flatMap((s) => [at(ball(0.11, '#ffffff'), s * 0.22, 0.52, 0.22), at(ball(0.055, '#16213f'), s * 0.23, 0.55, 0.31), at(cone(0.06, 0.2, '#f4ead2'), s * 0.4, 0.5, -0.05, 0, 0, s * -0.5)]), ...[-0.24, -0.12, 0.12, 0.24].map((x) => at(cone(0.035, 0.08, '#ffffff'), x, 0.28 - x * x, 0.5, Math.PI)), at(ball(0.2, '#3fa66a', [1.2, 0.5, 0.7]), 0, 0.36, 0.46)) };
  }
  return null;
}
/** Moldura do rosto, para capuzes e elmos fechados. */
const faceHole = (c: string, o = {}) => at(ring(0.41, 0.075, c, undefined, o), 0, -0.09, 0.2, -0.03, 0, 0, [1.12, 0.95, 1]);
const chessPieceFlat = (c: string) => at(ext('kn2', () => { const s = new THREE.Shape(); s.moveTo(-0.3, 0); s.bezierCurveTo(-0.3, 0.25, -0.05, 0.3, -0.05, 0.42); s.lineTo(-0.35, 0.34); s.bezierCurveTo(-0.4, 0.5, -0.2, 0.62, -0.1, 0.8); s.bezierCurveTo(0.25, 0.8, 0.35, 0.4, 0.3, 0); s.closePath(); return s; }, 0.04, c, 0.005), 0, -0.06, 0, 0, 0, 0, 0.17);

/* ------------------------------------------------------------------ */
/* Rosto                                                                */
/* ------------------------------------------------------------------ */
export function accessory(id: string, skin: string): M | null {
  const frame = (shape: (s: number) => M, c: string) => grp(...[-1, 1].map((s) => onFace(shape(s), s * 0.18, -0.03, 0.055)), at(tube([[-0.07, -0.02, 0.5], [0, 0.01, 0.52], [0.07, -0.02, 0.5]], 0.013, c)), ...[-1, 1].map((s) => tube([[s * 0.31, -0.02, 0.4], [s * 0.47, 0, 0.22], [s * 0.52, 0, -0.05]], 0.014, c)));
  switch (id) {
    case 'S': return frame(() => grp(box(0.25, 0.17, 0.03, '#15161c', 0.07, { r: 0.12, m: 0.4 }), at(box(0.08, 0.02, 0.01, '#8892b0', 0.005), -0.05, 0.04, 0.017, 0, 0, 0.5)), '#15161c');
    case 'R': return frame(() => grp(ring(0.12, 0.014, '#3a2a1a'), at(cyl(0.115, 0.115, 0.006, '#dff1ff', { r: 0.05, o: 0.25 }), 0, 0, 0, Math.PI / 2)), '#3a2a1a');
    case 'E': return frame(() => star(0.16, '#f5b82e', 0.02, { r: 0.2, m: 0.6 }), '#f5b82e');
    case 'H': return grp(at(ring(0.55, 0.035, '#20222c', Math.PI), 0, 0.02, 0), ...[-1, 1].flatMap((s) => [at(cyl(0.16, 0.16, 0.12, '#20222c'), s * 0.54, -0.02, 0, 0, 0, Math.PI / 2), at(cyl(0.1, 0.1, 0.02, '#36d6ff', { e: 0.9 }), s * 0.61, -0.02, 0, 0, 0, Math.PI / 2)]), tube([[-0.54, -0.1, 0.05], [-0.46, -0.28, 0.28], [-0.2, -0.3, 0.46]], 0.014, '#20222c'), at(ball(0.035, '#20222c'), -0.19, -0.3, 0.47));
    case 'M': return grp(...[-1, 1].map((s) => onFace(at(ball(0.17, '#c62f3c', [1.1, 0.75, 0.15]), 0, 0, 0), s * 0.19, -0.01, 0.002)), onFace(ball(0.1, '#c62f3c', [1.2, 0.7, 0.2]), 0, 0.0, 0.0), ...[-1, 1].map((s) => tube([[s * 0.33, 0, 0.37], [s * 0.5, 0.02, 0.1], [s * 0.44, 0.02, -0.25], [0, 0.02, -0.49]], 0.028, '#c62f3c')));
    case 'C': return onFace(ball(0.085, '#e8332f', undefined, { r: 0.25 }), 0, -0.12, 0.05);
    case 'B': return grp(...[-1, 1].map((s) => lock([[0, -0.165, 0.475], [s * 0.1, -0.19, 0.48], [s * 0.2, -0.17, 0.44], [s * 0.27, -0.1, 0.42]], 0.05, '#2a1a10')));
    case 'V': return grp(at(new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.17, 40, 1, true, -1.15, 2.3), mat('#1de0ff', { r: 0.1, m: 0.4, e: 0.55, double: true })), 0, -0.02, -0.01), ...[-1, 1].map((s) => at(box(0.05, 0.2, 0.14, '#20222c', 0.02), s * 0.5, -0.02, 0.15, 0, s * 0.5)));
    case 'P': return grp(onFace(ball(0.13, '#15161c', [1, 1, 0.2]), 0.18, -0.03, 0.03), tube([[0.18, 0.05, 0.47], [-0.1, 0.25, 0.43], [-0.4, 0.32, 0.12], [-0.3, 0.3, -0.32], [0.2, 0.1, -0.48], [0.48, 0.02, -0.12], [0.28, 0, 0.42]], 0.016, '#15161c'));
    case 'F': return grp(...[-1, 1].flatMap((s) => [[0.2, -0.16], [0.27, -0.13], [0.25, -0.2]].map(([x, y]) => onFace(ball(0.017, shade(skin, 0.6)), s * x, y, 0.002))));
    case 'N': {
      const g = new THREE.SphereGeometry(1, 48, 24, 0, 6.2832, Math.PI * 0.56, Math.PI * 0.4);
      const m = new THREE.Mesh(g, mat('#20222c', { double: true, r: 0.9 }));
      m.scale.set(HX * 1.04, HY * 1.04, HZ * 1.06);
      return m;
    }
    case 'O': return grp(onFace(ring(0.125, 0.014, '#e0a92a', undefined, { r: 0.25, m: 0.8 }), 0.18, -0.03, 0.05), tube([[0.28, -0.12, 0.42], [0.36, -0.3, 0.32], [0.3, -0.48, 0.2]], 0.007, '#e0a92a', { r: 0.25, m: 0.8 }));
    case 'T': return grp(...[-1, 1].flatMap((s) => [0, 1].map((i) => onFace(box(0.1, 0.032, 0.02, i ? '#16213f' : '#d83a3a', 0.01), s * 0.27, -0.14 - i * 0.055, 0.004, s * -0.2))));
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Pescoço, costas                                                      */
/* ------------------------------------------------------------------ */
/** Origem: centro do peito (y≈0.95 do boneco). */
export function neck(id: string): M | null {
  const chain = (c: string) => grp(...Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283; const f = (1 + Math.cos(a)) / 2; return at(ring(0.026, 0.011, c, undefined, { r: 0.22, m: 0.9 }), Math.sin(a) * 0.2, 0.16 - f * 0.17, Math.cos(a) * 0.17 + f * 0.1, i % 2 ? 0 : 1.57, a, 0); }));
  const cord = (c: string) => tube([[0, 0.17, -0.16], [0.18, 0.15, -0.02], [0.13, 0.04, 0.21], [0, -0.06, 0.275], [-0.13, 0.04, 0.21], [-0.18, 0.15, -0.02]], 0.012, c, undefined, true);
  switch (id) {
    case 'G': return grp(chain('#f0b429'), at(star(0.07, '#f0b429', 0.03, { r: 0.22, m: 0.9 }), 0, -0.07, 0.29));
    case 'S': return chain('#d6dae4');
    case 'M': return grp(flat([[-0.17, 0.17], [-0.11, 0.17], [0.03, -0.12], [-0.03, -0.12]], 0.015, '#2f5bea').translateZ(0.265), flat([[0.17, 0.17], [0.11, 0.17], [-0.03, -0.12], [0.03, -0.12]], 0.015, '#d83a3a').translateZ(0.268), at(cyl(0.095, 0.095, 0.03, '#f0b429', { r: 0.35, m: 0.25 }), 0, -0.19, 0.285, Math.PI / 2), at(star(0.055, '#fff1b8', 0.01), 0, -0.19, 0.305));
    case 'C': return grp(at(ring(0.17, 0.07, '#d83a3a', undefined, { r: 1 }), 0, 0.17, 0, Math.PI / 2), at(box(0.13, 0.36, 0.05, '#d83a3a', 0.03, { r: 1 }), 0.1, -0.02, 0.27, -0.1, 0, 0.08), ...[0, 1].map((i) => at(box(0.135, 0.045, 0.055, '#ffffff', 0.01, { r: 1 }), 0.1 + i * 0.006, -0.06 - i * 0.08, 0.275 + i * 0.006, -0.1, 0, 0.08)));
    case 'B': return at(grp(...[-1, 1].map((s) => at(cone(0.075, 0.14, '#c62f3c', undefined, 4), s * 0.07, 0, 0, 0, 0, s * 1.57, [1, 1, 0.5])), ball(0.035, '#8f1f2a')), 0, 0.14, 0.23);
    case 'T': return grp(cord('#5a3a22'), at(cone(0.04, 0.13, '#ffffff'), 0, -0.13, 0.285, Math.PI));
    case 'P': return grp(cord('#1b1b22'), at(chessPiece('p', '#f5b82e', { r: 0.25, m: 0.8 }), 0, -0.2, 0.3, 0, 0, 0, 0.2));
    case 'H': return grp(...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283; const f = (1 + Math.cos(a)) / 2; return at(ball(0.055, ['#ff6f91', '#ffd95a', '#ffffff', '#ff9a4d'][i % 4], [1, 1, 0.7]), Math.sin(a) * 0.22, 0.15 - f * 0.18, Math.cos(a) * 0.19 + f * 0.1); }));
  }
  return null;
}
/** Origem: meio das costas. */
export function back(id: string, main: string): M | null {
  const cape = (c: string, trim?: string) => {
    const g = new THREE.PlaneGeometry(0.9, 1, 24, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i); // 0 em cima
      const x = p.getX(i) * (0.5 + t * 0.75);
      p.setXYZ(i, x, 0.16 - t * 0.98, -0.02 - t * 0.2 - Math.cos(p.getX(i) * 14) * 0.035 * t + (x * x) * 0.55 * (1 - t * 0.4));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(c, { double: true, r: 0.85 }));
    m.castShadow = true;
    m.userData.cape = true;
    return grp(m, trim && at(ring(0.2, 0.065, trim, undefined, { r: 1 }), 0, 0.17, 0.22, Math.PI / 2), ...[-1, 1].map((s) => at(ball(0.04, '#f0b429', undefined, { r: 0.25, m: 0.8 }), s * 0.17, 0.13, 0.42)));
  };
  const wing = (shape: (s: number) => M) => grp(...[-1, 1].map((s) => { const w = grp(shape(s)); w.position.set(s * 0.08, 0.02, -0.02); w.userData.wing = s; return w; }));
  switch (id) {
    case 'M': return at(grp(box(0.42, 0.5, 0.22, main, 0.09, { r: 0.9 }), at(box(0.3, 0.2, 0.08, shade(main, 0.8), 0.04, { r: 0.9 }), 0, -0.1, -0.13), at(ring(0.05, 0.015, shade(main, 0.6)), 0, 0.27, 0), ...[-1, 1].map((s) => at(tube([[s * 0.13, 0.2, 0.1], [s * 0.16, 0.24, 0.28], [s * 0.17, 0.02, 0.42], [s * 0.16, -0.2, 0.3], [s * 0.15, -0.2, 0.1]], 0.026, shade(main, 0.65))))), 0, -0.06, -0.12);
    case 'C': return cape('#d22f3c');
    case 'R': return cape('#7a1f3d', '#fbf7ee');
    case 'A': return wing((s) => grp(...[0, 1, 2, 3, 4, 5].map((i) => at(ball(0.13, '#ffffff', [0.55, 1.9 - i * 0.17, 0.25], { r: 0.9 }), s * (0.16 + i * 0.085), 0.22 - i * 0.05 - 0.1, -0.1 - i * 0.012, 0, 0, s * (-0.35 - i * 0.16))), at(tube([[0, 0, -0.04], [s * 0.2, 0.3, -0.1], [s * 0.55, 0.36, -0.14]], 0.06, '#ffffff', { r: 0.9 }))));
    case 'D': return wing((s) => grp(flat([[0, 0.1], [s * 0.5, 0.55], [s * 0.85, 0.35], [s * 0.72, 0.05], [s * 0.56, 0.12], [s * 0.46, -0.15], [s * 0.3, -0.02], [s * 0.14, -0.22]], 0.02, '#a9303f', 0.01), tube([[0, 0.08, 0], [s * 0.5, 0.56, 0], [s * 0.86, 0.35, 0]], 0.032, '#5f1a26'), tube([[s * 0.5, 0.55, 0.01], [s * 0.6, 0.3, 0.02], [s * 0.56, 0.1, 0.01]], 0.016, '#5f1a26'), at(cone(0.04, 0.12, '#f4ead2'), s * 0.5, 0.63, 0)).translateZ(-0.08));
    case 'B': return wing((s) => grp(at(ball(0.3, '#ff8a3d', [1, 1.15, 0.07]), s * 0.36, 0.28, 0), at(ball(0.19, '#ffd95a', [1, 1.15, 0.09]), s * 0.38, 0.3, 0), at(ball(0.22, '#e0559a', [1, 1.1, 0.07]), s * 0.28, -0.18, 0), at(ball(0.12, '#ffd1e6', [1, 1.1, 0.09]), s * 0.29, -0.18, 0), at(ring(0.31, 0.02, '#2a1a40'), s * 0.36, 0.28, 0, 0, 0, 0, [1, 1.13, 1])).translateZ(-0.06));
    case 'J': return at(grp(...[-1, 1].flatMap((s) => [at(caps(0.1, 0.32, '#e3e7f0', { r: 0.3, m: 0.5 }), s * 0.13, 0, 0), at(cone(0.1, 0.16, '#d83a3a'), s * 0.13, 0.31, 0), at(cyl(0.06, 0.1, 0.1, '#3a4155'), s * 0.13, -0.3, 0), flame(s * 0.13, -0.46, 0)]), box(0.16, 0.2, 0.08, '#3a4155', 0.02)), 0, -0.04, -0.12);
    case 'E': return at(grp(at(shield(), 0, -0.04, -0.06, 0, Math.PI, 0), at(sword(), 0.02, -0.15, 0, 0, 0, -0.6)), 0, 0, -0.06);
    case 'T': return at(grp(ball(0.36, '#3f8f52', [1, 1.15, 0.55], { r: 0.7 }), at(ring(0.35, 0.045, '#e8d28a'), 0, 0, 0.04, 0, 0, 0, [1.02, 1.17, 1]), ...[[0, 0.12], [0, -0.16], [0.17, -0.02], [-0.17, -0.02]].map(([x, y]) => at(cyl(0.09, 0.1, 0.04, '#2d6b3c', undefined, 6), x, y, -0.185, Math.PI / 2))), 0, -0.1, -0.06);
  }
  return null;
}
const flame = (x: number, y: number, z: number) => { const f = at(grp(at(cone(0.075, 0.24, '#ff8a1f', { e: 0.9 }), 0, 0, 0, Math.PI), at(cone(0.04, 0.15, '#ffe27a', { e: 1 }), 0, 0.03, 0, Math.PI)), x, y, z); f.userData.flick = true; return f; };
const sword = () => grp(at(box(0.07, 0.8, 0.022, '#dfe4ee', 0.01, { r: 0.2, m: 0.85 }), 0, 0.5, 0), at(cone(0.048, 0.1, '#dfe4ee', { r: 0.2, m: 0.85 }, 4), 0, 0.94, 0, 0, 0.78, 0, [1, 1, 0.4]), at(box(0.28, 0.055, 0.06, '#e0a92a', 0.02, { r: 0.25, m: 0.8 }), 0, 0.09, 0), at(caps(0.03, 0.14, '#5a3a22'), 0, -0.02, 0), at(ball(0.045, '#e0a92a', undefined, { r: 0.25, m: 0.8 }), 0, -0.13, 0));
const shield = () => grp(ext('shield', () => { const s = new THREE.Shape(); s.moveTo(-0.3, 0.3); s.quadraticCurveTo(0, 0.4, 0.3, 0.3); s.bezierCurveTo(0.32, -0.1, 0.15, -0.3, 0, -0.4); s.bezierCurveTo(-0.15, -0.3, -0.32, -0.1, -0.3, 0.3); return s; }, 0.05, '#2f5bea', 0.02), at(chessPieceFlat('#f5b82e'), -0.01, -0.2, 0.05, 0, 0, 0, 2.9));

/* ------------------------------------------------------------------ */
/* Na mão                                                               */
/* ------------------------------------------------------------------ */
export type Hold = 'up' | 'front' | 'side' | 'foot' | 'palm';
export function held(id: string): { o: M; hold: Hold } | null {
  const gold = { r: 0.25, m: 0.85 };
  const guitar = (body: string, light: string, acoustic: boolean) => at(grp(
    at(ball(0.22, body, [1, 0.9, 0.28]), 0, -0.2, 0), at(ball(0.165, body, [1, 0.9, 0.34]), 0, 0.02, 0), at(cyl(0.06, 0.06, 0.02, acoustic ? '#2a1a10' : light), 0, -0.1, 0.06, Math.PI / 2), at(box(0.055, 0.62, 0.035, '#5a3a22', 0.01), 0, 0.38, 0.04), at(box(0.1, 0.16, 0.035, acoustic ? '#5a3a22' : body, 0.02), 0, 0.76, 0.035), at(box(0.14, 0.03, 0.03, '#2a1a10', 0.01), 0, -0.26, 0.07), ...[-1, 0, 1].map((i) => at(cyl(0.003, 0.003, 0.98, '#f2f2f2', undefined, 6), i * 0.014, 0.23, 0.067))), 0.02, -0.12, 0.4, 0, 0, 1.0);
  switch (id) {
    case 'G': return { hold: 'front', o: guitar('#d83a3a', '#ffffff', false) };
    case 'V': return { hold: 'front', o: guitar('#c98a4b', '#ffffff', true) };
    case 'P': return { hold: 'palm', o: at(chessPiece('p', '#f7f3e8'), 0, 0, 0, 0, 0, 0, 0.55) };
    case 'K': return { hold: 'palm', o: at(chessPiece('k', '#2a2f45'), 0, 0, 0, 0, 0, 0, 0.5) };
    case 'N': return { hold: 'palm', o: at(chessPiece('n', '#f7f3e8'), 0, 0, 0, 0, -0.5, 0, 0.55) };
    case 'Q': return { hold: 'palm', o: at(chessPiece('q', '#f0b429', gold), 0, 0, 0, 0, 0, 0, 0.5) };
    case 'S': return { hold: 'side', o: at(grp(box(0.24, 0.95, 0.035, '#e0559a', 0.017), at(box(0.18, 0.5, 0.01, '#ffd95a', 0.004), 0, 0, 0.02), ...[-0.32, 0.32].flatMap((y) => [-0.09, 0.09].map((x) => at(cyl(0.05, 0.05, 0.05, '#fdfdfd'), x, y, -0.06, 0, 0, Math.PI / 2)))), 0.1, -0.15, 0.02, 0, 0.5, 0.06) };
    case 'O': return { hold: 'foot', o: at(grp(ball(0.2, '#ffffff'), ...[[0, 0, 1], [0.85, 0.3, 0.4], [-0.85, 0.3, 0.4], [0, 0.95, 0.3], [0.5, -0.75, 0.45], [-0.5, -0.75, 0.45], [0, 0.3, -0.95]].map((n) => { const p = at(cyl(0.07, 0.07, 0.02, '#1b1b22', undefined, 5), 0, 0, 0); const v = new V(...(n as [number, number, number])).normalize(); p.position.copy(v.clone().multiplyScalar(0.192)); p.quaternion.setFromUnitVectors(new V(0, 1, 0), v); return p; })), 0, 0.2, 0) };
    case 'L': return { hold: 'up', o: grp(at(ball(0.26, '#e8434f', [1, 1.18, 1], { r: 0.2 }), 0.05, 1.12, 0), at(cone(0.045, 0.07, '#e8434f'), 0.05, 0.79, 0), at(ball(0.05, '#ffffff', [1, 1.6, 0.4]), -0.06, 1.24, 0.2), tube([[0, 0, 0], [-0.04, 0.3, 0], [0.05, 0.78, 0]], 0.006, '#e8e8e8')) };
    case 'W': return { hold: 'up', o: grp(at(cyl(0.018, 0.026, 0.5, '#5a3a22'), 0, 0.2, 0), at(star(0.12, '#ffd95a', 0.04, { e: 0.6 }), 0, 0.5, 0)) };
    case 'E': return { hold: 'up', o: grp(at(cyl(0.032, 0.032, 0.2, '#9aa3b5', { r: 0.25, m: 0.8 }), 0, 0.02, 0), at(caps(0.03, 0.75, '#59f0a5', { e: 1.4 }), 0, 0.54, 0)) };
    case 'T': return { hold: 'palm', o: at(grp(at(cyl(0.16, 0.18, 0.08, '#2a2f45'), 0, 0.04, 0), turn([[0.03, 0.08], [0.035, 0.2], [0.12, 0.28], [0.19, 0.46], [0.2, 0.6], [0.17, 0.6], [0.1, 0.36], [0, 0.32]], '#f0b429', gold), ...[-1, 1].map((s) => at(ring(0.09, 0.02, '#f0b429', undefined, gold), s * 0.22, 0.46, 0))), 0, 0, 0) };
    case 'B': return { hold: 'side', o: at(grp(box(0.3, 0.4, 0.07, '#2f5bea', 0.015), at(box(0.28, 0.37, 0.055, '#ffffff', 0.005), 0.015, 0, 0), at(chessPieceFlat('#f5b82e'), 0, -0.1, 0.045, 0, 0, 0, 1.6)), 0.08, 0.02, 0.05, 0, 0.4, 0) };
    case 'R': return { hold: 'palm', o: at(grp(box(0.5, 0.26, 0.14, '#8a5a2f', 0.03), ...[-1, 1].flatMap((s) => [at(cyl(0.09, 0.09, 0.02, '#ffffff'), s * 0.12, 0, 0.07, Math.PI / 2), at(box(0.012, 0.07, 0.01, '#1b1b22', 0.003), s * 0.12, 0.025, 0.085, 0, 0, s * 0.6), at(cyl(0.03, 0.03, 0.05 + (s > 0 ? 0.03 : 0), '#f0b429', gold), s * 0.12, 0.15, 0)])), 0, 0.16, 0.04, 0, 0.2) };
    case 'I': return { hold: 'up', o: grp(at(cone(0.09, 0.26, '#e0a860'), 0, 0.12, 0, Math.PI), at(ball(0.11, '#ffc1d8'), 0, 0.29, 0), at(ball(0.1, '#fff3d6'), 0, 0.42, 0), at(ball(0.03, '#d83a3a'), 0, 0.53, 0)) };
    case 'Z': return { hold: 'up', o: at(grp(flat([[0, -0.2], [0.17, 0.2], [-0.17, 0.2]], 0.03, '#ffd06a', 0.015), at(caps(0.035, 0.3, '#c98a4b'), 0, 0.22, 0, 0, 0, 1.57), ...[[0, -0.02], [0.06, 0.12], [-0.07, 0.11]].map(([x, y]) => at(cyl(0.04, 0.04, 0.02, '#c73a3a'), x, y, 0.03, 1.57))), 0, 0.24, 0.04, -0.3, 0, 0.1) };
    case 'F': return { hold: 'up', o: grp(at(cyl(0.012, 0.012, 0.42, '#3f8f52'), 0, 0.2, 0), ...Array.from({ length: 7 }, (_, i) => at(ball(0.07, '#ff6f91', [0.6, 1, 0.3]), Math.sin((i / 7) * 6.283) * 0.09, 0.45 + Math.cos((i / 7) * 6.283) * 0.09, 0, 0, 0, -(i / 7) * 6.283)), at(ball(0.055, '#ffd95a'), 0, 0.45, 0.02)) };
    case 'M': return { hold: 'up', o: grp(at(cyl(0.014, 0.014, 0.85, '#8a5a2f'), 0, 0.3, 0), ...Array.from({ length: 24 }, (_, i) => at(box(0.085, 0.085, 0.012, (i + Math.floor(i / 6)) % 2 ? '#1b1b22' : '#ffffff', 0.001), 0.055 + (i % 6) * 0.084, 0.42 + Math.floor(i / 6) * 0.084, Math.sin((i % 6) * 1.1) * 0.025))) };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Mascotes                                                             */
/* ------------------------------------------------------------------ */
interface Pet { c: string; c2?: string; ear?: 'flop' | 'point' | 'round' | 'long' | 'tiny' | 'none'; snout?: string; beak?: string; tail?: 'curl' | 'fox' | 'ball' | 'duck' | 'dragon' | 'none'; stand?: boolean; mask?: string; fat?: number }
function pet(p: Pet, extra: M[] = []): M {
  const c2 = p.c2 ?? '#ffffff';
  const f = p.fat ?? 1;
  const head = grp(
    ball(0.2, p.c, [1.08, 0.98, 0.95]),
    p.snout && at(ball(0.1, p.snout, [1.15, 0.8, 0.9]), 0, -0.06, 0.14), p.snout && at(ball(0.032, '#2a1a1a', [1.25, 0.9, 0.8]), 0, -0.025, 0.235),
    p.beak && at(ball(0.07, p.beak, [1.25, 0.5, 1.2]), 0, -0.04, 0.2),
    ...[-1, 1].flatMap((s) => [p.mask && at(ball(0.062, p.mask, [1, 1.2, 0.5], undefined), s * 0.085, 0.02, 0.155, 0, 0, s * -0.4), at(ball(0.034, '#16161c', [1, 1.2, 0.7], { r: 0.15 }), s * 0.085, 0.025, 0.178), at(ball(0.011, '#ffffff'), s * 0.085 + 0.012, 0.042, 0.202)]),
    ...(p.ear === 'flop' ? [-1, 1].map((s) => at(ball(0.085, shade(p.c, 0.7), [0.5, 1.4, 0.9]), s * 0.2, 0.03, 0, 0, 0, s * 0.25)) : []),
    ...(p.ear === 'point' ? [-1, 1].flatMap((s) => [at(cone(0.08, 0.16, p.c, undefined, 4), s * 0.12, 0.2, 0, 0, 0.78, s * -0.2), at(cone(0.045, 0.1, '#f2a3b3', undefined, 4), s * 0.12, 0.19, 0.035, 0.1, 0.78, s * -0.2)]) : []),
    ...(p.ear === 'round' ? [-1, 1].map((s) => at(ball(0.075, p.mask ?? shade(p.c, 0.8), [1, 1, 0.6]), s * 0.15, 0.16, 0)) : []),
    ...(p.ear === 'tiny' ? [-1, 1].map((s) => at(ball(0.045, shade(p.c, 0.75), [1, 1.1, 0.6]), s * 0.13, 0.17, -0.02)) : []),
    ...(p.ear === 'long' ? [-1, 1].flatMap((s) => [at(ball(0.07, p.c, [0.75, 2.5, 0.5]), s * 0.08, 0.32, -0.02, 0, 0, s * -0.12), at(ball(0.04, '#f2a3b3', [0.75, 2.8, 0.4]), s * 0.08, 0.32, 0.015, 0, 0, s * -0.12)]) : []),
  );
  head.userData.petHead = true;
  const tail = p.tail === 'curl' ? tube([[0, 0, 0], [0, 0.08, -0.12], [0.04, 0.2, -0.14], [0.02, 0.28, -0.07]], 0.035, p.c) : p.tail === 'fox' ? grp(at(ball(0.1, p.c, [0.8, 1.9, 0.8]), 0, 0.12, -0.12, -0.5), at(ball(0.06, c2, [0.8, 1.3, 0.8]), 0, 0.29, -0.21, -0.5)) : p.tail === 'ball' ? at(ball(0.065, c2), 0, 0, -0.04) : p.tail === 'duck' ? at(cone(0.07, 0.12, p.c), 0, 0.03, -0.05, -1.1) : p.tail === 'dragon' ? tube([[0, 0, 0], [0, -0.06, -0.16], [0.1, -0.05, -0.28], [0.2, 0.04, -0.3]], 0.045, p.c) : null;
  if (tail) { const t = grp(tail); t.userData.tail = true; t.position.set(0, p.stand ? 0.13 : 0.2, p.stand ? -0.13 : -0.22); extra = [...extra, t]; }
  return p.stand
    ? grp(at(ball(0.19 * f, p.c, [1, 1.15, 0.92]), 0, 0.2, 0), at(ball(0.135 * f, c2, [1, 1.1, 0.7]), 0, 0.185, 0.105 * f), ...[-1, 1].flatMap((s) => [at(ball(0.065, p.beak ?? shade(p.c, 0.85), [1, 0.45, 1.5]), s * 0.09, 0.025, 0.07), at(ball(0.06, p.c, [0.5, 1.6, 0.8]), s * 0.19 * f, 0.22, 0.02, 0, 0, s * 0.4)]), at(head, 0, 0.5, 0.01), ...extra)
    : grp(at(ball(0.2 * f, p.c, [0.95, 0.9, 1.35]), 0, 0.23, 0), at(ball(0.12 * f, c2, [0.9, 0.85, 1]), 0, 0.2, 0.18 * f), ...[-1, 1].flatMap((s) => [0.15, -0.15].map((z) => at(caps(0.05, 0.08, shade(p.c, 0.92)), s * 0.1, 0.09, z))), at(head, 0, 0.44, 0.2), ...extra);
}
export function companion(id: string): M | null {
  switch (id) {
    case 'D': return pet({ c: '#d99a55', ear: 'flop', snout: '#f7e6cf', c2: '#f7e6cf', tail: 'curl' }, [at(ring(0.13, 0.022, '#d83a3a'), 0, 0.33, 0.13, 1.1)]);
    case 'G': return pet({ c: '#8d93a6', ear: 'point', snout: '#ffffff', tail: 'curl' });
    case 'C': return pet({ c: '#9a6b42', c2: '#b98a5c', ear: 'tiny', snout: '#7d5534', tail: 'none', fat: 1.25 }, [at(ball(0.07, '#f08a3c'), 0, 0.68, 0.2), at(ball(0.025, '#3f8f52', [1, 0.5, 1.8]), 0.03, 0.745, 0.2)]);
    case 'P': return pet({ c: '#ffd94d', c2: '#ffe88a', beak: '#f08a3c', stand: true, tail: 'duck', ear: 'none' });
    case 'R': return pet({ c: '#4fb37a', c2: '#f7e6a8', ear: 'none', snout: '#5fc48a', stand: true, tail: 'dragon' }, [...[-1, 1].flatMap((s) => [at(cone(0.035, 0.11, '#f4ead2'), s * 0.09, 0.72, -0.02, -0.3), at(flat([[0, 0], [s * 0.24, 0.2], [s * 0.28, 0.02], [s * 0.16, -0.06]], 0.015, '#f08a3c'), s * 0.14, 0.3, -0.12)]), ...[0, 1, 2].map((i) => at(cone(0.035, 0.09, '#f08a3c'), 0, 0.68 - i * 0.14, -0.14 - i * 0.02, -0.9))]);
    case 'O': return pet({ c: '#8a6a4f', c2: '#e8d6b8', beak: '#f0a93c', stand: true, ear: 'none', tail: 'none' }, [...[-1, 1].flatMap((s) => [at(ring(0.07, 0.016, '#f5ead6'), s * 0.088, 0.525, 0.19, 0, s * 0.4), at(cone(0.045, 0.12, '#8a6a4f'), s * 0.13, 0.68, 0, 0, 0, s * -0.4)]), at(box(0.3, 0.02, 0.3, '#1b1b22', 0.005), 0, 0.71, 0.02, 0, 0.78)]);
    case 'B': return pet({ c: '#f7f4ef', ear: 'long', snout: '#ffffff', tail: 'ball', stand: true });
    case 'U': return pet({ c: '#ffffff', c2: '#ffffff', ear: 'round', mask: '#20222c', snout: '#f4f4f4', stand: true, tail: 'none', fat: 1.15 }, [...[-1, 1].map((s) => at(ball(0.075, '#20222c', [0.8, 1.6, 0.9]), s * 0.21, 0.25, 0.03, 0, 0, s * 0.4)), at(caps(0.012, 0.3, '#6bb35a'), 0.2, 0.3, 0.14, 0, 0, 0.5)]);
    case 'F': return pet({ c: '#e8743b', c2: '#ffffff', ear: 'point', snout: '#ffffff', tail: 'fox' });
    case 'N': return pet({ c: '#24304f', c2: '#ffffff', beak: '#f5a623', stand: true, ear: 'none', tail: 'none' }, [at(ring(0.14, 0.035, '#d83a3a', undefined, { r: 1 }), 0, 0.37, 0.01, 1.57)]);
    case 'T': return pet({ c: '#86b85a', c2: '#e8d28a', ear: 'none', tail: 'none' }, [at(ball(0.25, '#5f7f3a', [1, 0.75, 1.15]), 0, 0.29, -0.04), ...[[0, 0.2, 0], [0.13, 0.13, 0.08], [-0.13, 0.13, 0.08], [0.1, 0.14, -0.15], [-0.1, 0.14, -0.15]].map(([x, y, z]) => at(ball(0.06, '#476128', [1, 0.4, 1]), x, 0.28 + y * 0.85, z - 0.04))]);
    case 'K': return at(grp(chessPiece('n', '#f7f3e8')), 0, 0, 0, 0, -0.5, 0, 0.75);
    case 'X': return grp(at(box(0.3, 0.28, 0.24, '#38bdf8', 0.07), 0, 0.22, 0), at(box(0.36, 0.28, 0.28, '#e8eef8', 0.09), 0, 0.5, 0), at(box(0.28, 0.17, 0.02, '#16213f', 0.05), 0, 0.5, 0.135), ...[-1, 1].flatMap((s) => [at(ball(0.032, '#7df9c8', undefined, { e: 1.2 }), s * 0.07, 0.51, 0.15), at(cyl(0.05, 0.05, 0.06, '#5d6785'), s * 0.1, 0.06, 0, 1.57, 0, 1.57)]), at(cyl(0.01, 0.01, 0.12, '#5d6785'), 0, 0.69, 0), at(ball(0.035, '#ff5a5a', undefined, { e: 0.8 }), 0, 0.77, 0));
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Efeitos e cenários                                                   */
/* ------------------------------------------------------------------ */
export interface Aura { o: THREE.Group; tick: (t: number) => void }
export function aura(id: string): Aura | null {
  const n = id === 'X' ? 6 : id === 'R' ? 5 : 14;
  const make = (i: number): M => {
    switch (id) {
      case 'S': return star(0.06 + (i % 3) * 0.02, '#ffd95a', 0.02, { e: 0.7 });
      case 'H': return heart(0.055 + (i % 3) * 0.012, i % 2 ? '#ff6f91' : '#e8434f', { e: 0.3 });
      case 'F': return grp(at(cone(0.09, 0.3, '#ff7a1f', { e: 0.9, o: 0.85 }), 0, 0, 0), at(cone(0.05, 0.18, '#ffe27a', { e: 1, o: 0.9 }), 0, -0.03, 0));
      case 'N': return grp(...[0, 1, 2].map((k) => at(box(0.09, 0.014, 0.014, '#e8f7ff', 0.005, { e: 0.4 }), 0, 0, 0, 0, 0, (k * Math.PI) / 3)));
      case 'M': return grp(at(ball(0.04, ['#2f5bea', '#e0559a', '#1e8a53'][i % 3], [1.25, 0.9, 0.8]), 0, 0, 0), at(cyl(0.009, 0.009, 0.17, ['#2f5bea', '#e0559a', '#1e8a53'][i % 3]), 0.042, 0.085, 0), at(box(0.07, 0.03, 0.01, ['#2f5bea', '#e0559a', '#1e8a53'][i % 3], 0.004), 0.07, 0.155, 0, 0, 0, -0.5));
      case 'X': return at(chessPiece((['k', 'q', 'r', 'b', 'n', 'p'] as const)[i], i % 2 ? '#2a2f45' : '#f7f3e8'), 0, 0, 0, 0, 0, 0, 0.34);
      case 'R': return flat([[0, 0.2], [0.07, 0.2], [0.03, 0.04], [0.09, 0.04], [-0.03, -0.2], [0.01, -0.02], [-0.06, -0.02]], 0.015, '#ffe14d', 0.005, { e: 1 });
      default: return ball(0.05 + (i % 4) * 0.018, '#bfe9ff', undefined, { r: 0.05, o: 0.4 });
    }
  };
  if (!'SHFNMXRB'.includes(id)) return null;
  const o = grp(...Array.from({ length: n }, (_, i) => grp(make(i))));
  const tick = (t: number) =>
    o.children.forEach((c, i) => {
      const a = (i / n) * 6.283;
      const r = 0.85 + (i % 3) * 0.12;
      if (id === 'X' || id === 'S') {
        c.position.set(Math.sin(a + t * 0.6) * r, 1.05 + Math.sin(t * 1.4 + i) * 0.14 + (id === 'S' ? ((i * 0.37) % 1) * 1.1 - 0.55 : 0), Math.cos(a + t * 0.6) * r);
        c.rotation.y = t * 1.2 + i;
      } else if (id === 'N') {
        const k = (t * 0.22 + i * 0.137) % 1;
        c.position.set(Math.sin(a) * r, 2.5 - k * 2.4, Math.cos(a) * r * 0.8);
        c.rotation.set(t + i, t * 0.7, 0);
      } else if (id === 'F') {
        c.position.set(Math.sin(a) * 0.78, 0.18 + Math.sin(t * 7 + i * 2) * 0.03, Math.cos(a) * 0.78);
        c.scale.set(1, 1 + 0.35 * Math.sin(t * 9 + i * 1.7), 1);
      } else if (id === 'R') {
        c.position.set(Math.sin(a) * 0.95, 0.7 + (i % 3) * 0.5, Math.cos(a) * 0.5);
        c.visible = Math.sin(t * 6 + i * 2.3) > -0.2;
      } else {
        const k = (t * 0.2 + i * 0.137) % 1;
        c.position.set(Math.sin(a + k) * r, 0.1 + k * 2.3, Math.cos(a + k) * r * 0.8);
        c.scale.setScalar(Math.sin(k * Math.PI) ** 0.5 + 0.001);
        c.rotation.z = Math.sin(t * 2 + i) * 0.3;
      }
    });
  tick(1.3);
  return { o, tick };
}
/** Topo do cenário em y = 0. */
export function stage(id: string): M {
  const R = 0.95;
  switch (id) {
    case 'T': {
      const g = grp(at(cyl(R, R + 0.04, 0.14, '#5a3a22', { r: 0.4 }, 64), 0, -0.1, 0));
      const s = 0.3;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        const x = (i - 2.5) * s, z = (j - 2.5) * s;
        if (Math.hypot(x, z) < R - 0.14) g.add(at(box(s - 0.005, 0.04, s - 0.005, (i + j) % 2 ? '#5b7bb4' : '#eef2fa', 0.004), x, -0.02, z));
      }
      return g;
    }
    case 'G': return grp(at(cyl(R, R * 0.82, 0.3, '#8a5a2f', { r: 1 }, 48), 0, -0.2, 0), at(cyl(R + 0.02, R, 0.1, '#69b04d', { r: 1 }, 48), 0, -0.05, 0), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 0.68 + (i % 2) * 0.12; return grp(at(cyl(0.01, 0.01, 0.14, '#3f8f52'), Math.sin(a) * r, 0.06, Math.cos(a) * r), at(ball(0.045, ['#ff6f91', '#ffd95a', '#ffffff'][i % 3], [1, 0.6, 1]), Math.sin(a) * r, 0.14, Math.cos(a) * r)); }));
    case 'C': return grp(at(cyl(R * 0.88, R * 0.95, 0.5, '#b4b9c8', { r: 0.95 }, 40), 0, -0.26, 0), at(cyl(R, R * 0.9, 0.12, '#c9cedb', { r: 0.95 }, 40), 0, -0.07, 0), ...Array.from({ length: 12 }, (_, i) => Math.cos((i / 12) * 6.283) < 0.4 ? at(box(0.24, 0.18, 0.12, '#c9cedb', 0.02), Math.sin((i / 12) * 6.283) * 0.9, 0.07, Math.cos((i / 12) * 6.283) * 0.9, 0, (i / 12) * 6.283) : null), at(box(0.2, 0.28, 0.04, '#3a4672', 0.02), 0, -0.28, 0.87));
    case 'E': return grp(at(ball(0.95, '#e8855a', [1, 0.42, 1], { r: 0.9 }), 0, -0.4, 0), at(ring(1.3, 0.05, '#ffd95a', undefined, { r: 0.5 }), 0, -0.36, 0, 1.45, 0, 0, [1, 1, 0.4]), ...[[0.5, 0.45, 0.12], [-0.55, 0.3, 0.16], [-0.2, 0.72, 0.1]].map(([x, z, r]) => at(cyl(r, r, 0.02, '#c9663f', undefined, 24), x, -0.06 - Math.hypot(x, z) ** 2 * 0.14, z)));
    case 'I': return grp(at(cyl(R, R * 0.7, 0.34, '#bfe9f7', { r: 0.1, m: 0.1 }, 9), 0, -0.18, 0), at(cyl(R * 0.97, R, 0.03, '#f2fcff', { r: 0.3 }, 9), 0, -0.01, 0), ...[0.6, 2.2, 4.1].map((a, i) => at(cone(0.1, 0.4 + i * 0.1, '#d8f4ff', { r: 0.1 }, 5), Math.sin(a) * 0.78, 0.15, -Math.abs(Math.cos(a)) * 0.6 - 0.15)));
    case 'P': return grp(at(cyl(R * 0.75, R * 0.78, 0.4, '#f0b429', { r: 0.3, m: 0.6 }, 48), 0, -0.2, 0), at(cyl(R, R + 0.02, 0.16, '#2a2f45', undefined, 48), 0, -0.44, 0), at(star(0.13, '#fff6d6', 0.03), 0, -0.2, 0.74));
    case 'N': return grp(...[[0, 0, 0.6], [0.5, 0.2, 0.42], [-0.5, 0.15, 0.44], [0.25, 0.5, 0.36], [-0.25, 0.5, 0.36], [0.4, -0.35, 0.4], [-0.4, -0.35, 0.4], [0.78, -0.1, 0.26], [-0.8, -0.08, 0.26]].map(([x, z, r]) => at(ball(r, '#ffffff', [1, 0.6, 1], { r: 1 }), x, -r * 0.55 + 0.02 - Math.hypot(x, z) * 0.08, z)));
    case 'L': return grp(at(cyl(R, R + 0.2, 0.36, '#3a2a2e', { r: 1, flat: true }, 11), 0, -0.2, 0), at(cyl(R * 0.82, R * 0.82, 0.02, '#ff6a1f', { e: 0.8 }, 11), 0, -0.01, 0), at(cyl(R * 0.62, R * 0.66, 0.06, '#4a363a', { r: 1, flat: true }, 11), 0, 0, 0), ...[0.5, 2, 3.4, 5.1].map((a) => at(box(0.07, 0.34, 0.03, '#ff8a1f', 0.02, { e: 0.8 }), Math.sin(a) * 1.03, -0.22, Math.cos(a) * 1.03, 0, a)));
    default: return grp(at(cyl(R * 0.86, R * 0.9, 0.1, '#ffffff', { r: 0.5 }, 64), 0, -0.05, 0), at(ring(R * 0.87, 0.02, '#f5b82e', undefined, { r: 0.3, m: 0.6 }), 0, 0, 0, 1.57));
  }
}
export { flame, lathe, sword, shield };
