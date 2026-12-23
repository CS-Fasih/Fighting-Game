import * as THREE from 'three';
import type { Quality } from './gameView';
import { light } from './shade';
import type { Stage } from './stage';

/** The lamps that light the fighters: a key lamp with shadows, sky and floor light, and reflections of the place they stand in. */
export class Sun {
  readonly group = new THREE.Group(); private key = new THREE.DirectionalLight(0xffffff, 3); private sky = new THREE.HemisphereLight(0xffffff, 0x444444, 1); private env: THREE.WebGLRenderTarget | null = null; private base = { key: 3, sky: 1, env: 0.7 };
  constructor() { const k = this.key; k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const c = k.shadow.camera; c.left = -4.6; c.right = 4.6; c.top = 3.6; c.bottom = -2.4; c.near = 1; c.far = 16; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.022; k.shadow.radius = 3; this.group.add(k, k.target, this.sky); }
  quality(q: Quality) { this.key.castShadow = q !== 'low'; const n = q === 'high' ? 2048 : 1024; if (this.key.shadow.mapSize.x !== n) { this.key.shadow.mapSize.set(n, n); this.key.shadow.map?.dispose(); this.key.shadow.map = null; } }
  setup(st: Stage, r: THREE.WebGLRenderer, scene: THREE.Scene) {
    const d = st.def.light; soften(d, this.around); light.uKey.value.set(...d.dir).normalize(); light.uRimL.value.set(d.rimL); light.uRimR.value.set(d.rimR); this.key.color.set(d.key); this.base = { key: d.keyPow, sky: d.skyPow, env: d.env ?? 0.7 }; this.sky.color.set(d.sky); this.sky.groundColor.set(d.ground);
    this.env?.dispose(); const p = new THREE.PMREMGenerator(r); const around = room(d); this.env = p.fromScene(around, 0.05, 0.1, 30); around.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); scene.environment = this.env.texture; scene.environmentIntensity = this.base.env; p.dispose(); this.follow(0, 0, st);
  }
  follow(x: number, dark: number, st: Stage) { const k = this.key, d = light.uKey.value; k.target.position.set(x, 0.9, 0); k.position.set(x + d.x * 8, 0.9 + d.y * 8, d.z * 8); k.target.updateMatrixWorld(); const f = 1 + st.flashNow * 1.4; k.intensity = this.base.key * (1 - dark * 0.15) * f; this.sky.intensity = this.base.sky * (1 - dark * 0.55) * f;
    // the same lamps as plain numbers for the quick paint
    light.uKeyCol.value.copy(k.color).multiplyScalar(k.intensity / Math.PI); const b = light.uSoftBox.value, u = this.sky.color, g = this.sky.groundColor, s = this.sky.intensity / Math.PI, e = this.around; for (let i = 0; i < 6; i++) { const w = i === 2 ? 0 : i === 3 ? 1 : 0.5; b[i * 3] = (g.r + (u.r - g.r) * w) * s + e[i * 3]; b[i * 3 + 1] = (g.g + (u.g - g.g) * w) * s + e[i * 3 + 1]; b[i * 3 + 2] = (g.b + (u.b - g.b) * w) * s + e[i * 3 + 2]; } }
  private around = new Float32Array(18);
  /** warmer lamps while the sun comes up */
  morning(k: number, st: Stage) { const d = st.def.light, to = (c: THREE.Color, a: number, b: number) => c.set(a).lerp(T.set(b), k); to(this.key.color, d.key, 0xffc58a); to(this.sky.color, d.sky, 0xffb09a); to(this.sky.groundColor, d.ground, 0xa06a58); to(light.uRimL.value, d.rimL, 0xff9a40); to(light.uRimR.value, d.rimR, 0xffcf7a); }
  dispose() { this.env?.dispose(); this.env = null; }
}
const T = new THREE.Color();
/** how much light the surroundings (see room below) send from each of the six sides, averaged over the half sphere */
function soften(d: Stage['def']['light'], out: Float32Array) {
  const sky = new THREE.Color(d.sky), gr = new THREE.Color(d.ground), lamps = PANELS(d).map(([c, x, y, z, w, h, k]) => { const p = new THREE.Vector3(x, y, z), r = p.length(); return { c: new THREE.Color(c).multiplyScalar(k), n: p.divideScalar(r), a: (w * h) / (r * r) }; }), n = new THREE.Vector3(), v = new THREE.Vector3(), k = d.env ?? 0.7;
  [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]].forEach((q, i) => {
    n.set(q[0], q[1], q[2]); const c = new THREE.Color(0, 0, 0), N = 400; let all = 0; for (let j = 0; j < N; j++) { const y = 1 - (2 * j + 1) / N, r = Math.sqrt(1 - y * y), a = j * 2.39996; v.set(Math.cos(a) * r, y, Math.sin(a) * r); const w = v.dot(n); if (w <= 0) continue; const t = THREE.MathUtils.smoothstep(y, -0.25, 0.5); c.r += (gr.r + (sky.r - gr.r) * t) * w; c.g += (gr.g + (sky.g - gr.g) * t) * w; c.b += (gr.b + (sky.b - gr.b) * t) * w; all += w; } c.multiplyScalar(1 / all);
    for (const l of lamps) { const w = (Math.max(0, l.n.dot(n)) * l.a) / Math.PI; c.r += l.c.r * w; c.g += l.c.g * w; c.b += l.c.b * w; } out.set([c.r * k, c.g * k, c.b * k], i * 3);
  });
}
/** glowing panels around the place: colour, where, how big, how bright */
const PANELS = (d: Stage['def']['light']): [number, number, number, number, number, number, number][] => [[d.key, d.dir[0] * 9, d.dir[1] * 9, d.dir[2] * 9, 4, 4, 9], [d.rimL, -8, 2.5, -4, 2.4, 6, 4], [d.rimR, 8, 2.5, -4, 2.4, 6, 4], [d.key, 0, 4, 9, 7, 1.4, 1.6]];
/** a rough copy of the surroundings for reflections: sky colour, floor colour and a few glowing panels */
function room(d: Stage['def']['light']): THREE.Scene {
  const s = new THREE.Scene(), sky = new THREE.Color(d.sky), gr = new THREE.Color(d.ground); const g = new THREE.SphereGeometry(12, 24, 16), c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const y = g.attributes.position.getY(i) / 12, t = THREE.MathUtils.smoothstep(y, -0.25, 0.5); c[i * 3] = gr.r + (sky.r - gr.r) * t; c[i * 3 + 1] = gr.g + (sky.g - gr.g) * t; c[i * 3 + 2] = gr.b + (sky.b - gr.b) * t; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (col: number, x: number, y: number, z: number, w: number, h: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  for (const p of PANELS(d)) panel(...p); return s;
}
