import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AvatarData, Category } from '../types';
import type { Persona } from '../lib/bot';
import { apply, buildRobot, buildStudent, pose } from './figure';
import type { Emote, Rig } from './figure';

export type Subject = { kind: 'student'; a: AvatarData } | { kind: 'robot'; p: Persona };
export type View = 'full' | 'bust' | Category;

/** [altura do alvo, distância, deslocamento x, ângulo] */
const VIEWS: Record<string, [number, number, number, number]> = {
  full: [1.04, 7.6, 0, 0], bust: [1.56, 3.9, 0, 0.12], outfit: [0.84, 4.1, 0, 0.1], shoes: [0.2, 2.7, 0, 0.55], hair: [1.69, 4.1, 0, 0.45], hat: [1.89, 5, 0, 0.2],
  accessory: [1.57, 3.2, 0, 0.2], neck: [0.96, 2.3, 0, 0.05], item: [1.1, 5.4, -0.2, 0.15], companion: [0.42, 3.1, 0.86, 0.1], back: [1.1, 5.2, 0, 2.6], aura: [1.12, 7, 0, 0], stage: [0.2, 5.6, 0, 0.2],
};

function makeScene() {
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#fff4e0', 2.5);
  key.position.set(2.6, 5, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.9, bottom: -1, near: 1, far: 12 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight('#8fb4ff', 2.1);
  rim.position.set(-3.5, 3.2, -3.5);
  scene.add(key, key.target, rim, new THREE.HemisphereLight('#dfe9ff', '#6a5a66', 0.85));
  key.target.position.set(0, 0.8, 0);
  return scene;
}
function makeRenderer(canvas: HTMLCanvasElement | undefined, size: number) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: !canvas, powerPreference: 'low-power' });
  r.setSize(size, size, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.92;
  return r;
}
function env(r: THREE.WebGLRenderer, s: THREE.Scene) {
  const p = new THREE.PMREMGenerator(r);
  s.environment = p.fromScene(new RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.42;
  p.dispose();
}
const build = (s: Subject): Rig => (s.kind === 'student' ? buildStudent(s.a) : buildRobot(s.p));
/** Afasta a câmera quando o boneco usa algo alto (chapéu de mago, balão…). */
function frame(view: View, rig: Rig): [number, number, number, number] {
  const v = VIEWS[view] ?? VIEWS.full;
  if (view === 'bust' && rig.robot) return [1.62, 5.2, 0, 0.1];
  if (view !== 'full' && view !== 'item') return v;
  const top = (rig.root.userData.top ??= new THREE.Box3().setFromObject(rig.hold === 'up' ? rig.body : rig.head).max.y + 0.06) as number;
  if (top < 2.5) return v;
  const half = (top + 0.34) / 2;
  return [half - 0.34 + 0.02, Math.max(v[1], half / Math.tan((11 * Math.PI) / 180)), v[2], v[3]];
}
function aim(cam: THREE.PerspectiveCamera, view: View, rig: Rig, yaw = 0) {
  const [y, d, x, a] = frame(view, rig);
  const t = a + yaw;
  cam.position.set(x + Math.sin(t) * d, y + d * 0.1, Math.cos(t) * d);
  cam.lookAt(x, y, 0);
}

/* ------------------------------------------------------------------ */
/* Retratos: um único contexto WebGL compartilhado                      */
/* ------------------------------------------------------------------ */
let shared: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.PerspectiveCamera } | null | undefined;
const cache = new Map<string, string>();
const jobs: (() => void)[] = [];
let running = false;
export const subjectKey = (s: Subject) => (s.kind === 'robot' ? `r:${s.p.id}` : JSON.stringify([s.a.gender, s.a.color, s.a.skin, s.a.eyes, s.a.hairColor, s.a.face, Object.entries(s.a.equipped).filter((e) => e[1]).sort()]));

function shoot(sub: Subject, view: View, size: number, emote: Emote): string {
  if (shared === undefined) {
    try {
      const r = makeRenderer(undefined, size);
      const s = makeScene();
      env(r, s);
      shared = { r, s, c: new THREE.PerspectiveCamera(22, 1, 0.1, 40) };
    } catch {
      shared = null;
    }
  }
  if (!shared) return '';
  const { r, s, c } = shared;
  r.setSize(size, size, false);
  const rig = build(sub);
  s.add(rig.root);
  apply(rig, pose(emote, 0.9, rig.hold), 1, 0.9);
  aim(c, view, rig);
  r.render(s, c);
  const url = r.domElement.toDataURL('image/webp', 0.9);
  s.remove(rig.root);
  return url;
}
export function portrait(sub: Subject, view: View, size: number, emote: Emote = 'idle'): string | Promise<string> {
  const k = `${subjectKey(sub)}|${view}|${size}|${emote}`;
  const hit = cache.get(k);
  if (hit !== undefined) return hit;
  return new Promise((res) => {
    jobs.push(() => {
      const again = cache.get(k);
      const u = again ?? shoot(sub, view, size, emote);
      cache.set(k, u);
      if (cache.size > 400) cache.delete(cache.keys().next().value!);
      res(u);
    });
    pump();
  });
}
function pump() {
  if (running) return;
  running = true;
  const step = () => {
    const end = performance.now() + 14;
    do {
      const j = jobs.shift();
      if (!j) {
        running = false;
        return;
      }
      j();
    } while (performance.now() < end);
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

/* ------------------------------------------------------------------ */
/* Boneco ao vivo                                                       */
/* ------------------------------------------------------------------ */
export class LiveFigure {
  private r: THREE.WebGLRenderer;
  private s = makeScene();
  private c = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  private rig: Rig | null = null;
  private raf = 0;
  private t = 0;
  private last = 0;
  yaw = 0;
  private vy = 0;
  view: View = 'full';
  private cur = new THREE.Vector3(...[1.12, 7.4, 0]);
  private angle = 0;
  emote: Emote = 'idle';
  private until = 0;
  private then: Emote = 'idle';
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.r = makeRenderer(canvas, 300);
    env(this.r, this.s);
  }
  set(sub: Subject) {
    if (this.rig) this.s.remove(this.rig.root);
    const old = this.rig;
    this.rig = build(sub);
    if (old) this.rig.body.position.copy(old.body.position);
    this.s.add(this.rig.root);
    apply(this.rig, pose(this.emote, this.t, this.rig.hold), 1, this.t);
    this.draw();
  }
  resize(w: number, h: number) {
    if (!w || !h) return;
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    this.r.setSize(w, h, false);
    this.c.aspect = w / h;
    this.c.updateProjectionMatrix();
    this.draw();
  }
  play(e: Emote, secs = 2.6, then: Emote = 'idle') {
    this.emote = e;
    this.then = then;
    this.until = secs ? this.t + secs : 0;
    if (this.still) this.draw(1);
  }
  spin(dx: number) {
    this.yaw += dx;
    this.vy = dx;
    if (!this.raf) this.draw();
  }
  draw(k = 0.2) {
    const rig = this.rig;
    if (!rig) return;
    const [y, d, x, a] = frame(this.view, rig);
    const q = this.raf ? 0.12 : 1;
    this.cur.lerp(new THREE.Vector3(y, d, x), q);
    this.angle += (a - this.angle) * q;
    const min = this.view === 'full' ? 0.86 : 1;
    const tall = this.c.aspect < min ? min / this.c.aspect : 1;
    const dist = this.cur.y * tall;
    const t = this.angle;
    this.c.position.set(this.cur.z + Math.sin(t) * dist, this.cur.x + dist * 0.1, Math.cos(t) * dist);
    this.c.lookAt(this.cur.z, this.cur.x, 0);
    rig.root.rotation.y = this.yaw;
    apply(rig, pose(this.emote, this.t, rig.hold), this.still ? 1 : k, this.t);
    this.r.render(this.s, this.c);
  }
  start() {
    if (this.raf || this.still) {
      this.draw(1);
      return;
    }
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (now - this.last < 22) return; // ~45 qps bastam e poupam bateria
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      if (this.until && this.t > this.until) {
        this.emote = this.then;
        this.until = 0;
      }
      if (Math.abs(this.vy) > 0.0005) {
        this.vy *= 0.92;
        this.yaw += this.vy * 0.6;
      }
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  dispose() {
    this.stop();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
