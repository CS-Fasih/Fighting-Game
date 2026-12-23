import * as THREE from 'three';
import { light } from './shade';

// Every spark, puff, leaf and star lives in one instanced mesh: one draw call however wild the fight gets.

export const Tile = { glow: 0, star: 1, star2: 2, ring: 3, ring2: 4, streak: 5, puff: 6, flame: 7, ice: 8, drop: 9, leaf: 10, petal: 11, note: 12, bolt: 13, bubble: 14, ghost: 15, clock: 16, key: 17, plus: 18, tone: 19, bit: 20, slash: 21, crack: 22, coin: 23, zzz: 24, splash: 25, bone: 26, lock: 27, spiral: 28, box: 29, rose: 30, dot: 31 } as const;

function atlas(): THREE.CanvasTexture {
  const S = 128, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d')!;
  const at = (i: number, f: () => void) => { g.save(); g.translate((i % 8) * S + S / 2, Math.floor(i / 8) * S + S / 2); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip(); g.lineJoin = 'round'; g.lineCap = 'round'; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; f(); g.restore(); };
  const star = (n: number, r1: number, r2: number, j: number) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283, r = (i % 2 ? r2 : r1) * (1 - j * ((i * 7919) % 10) / 10); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); };
  const poly = (...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  const soft = (x: number, y: number, r: number, a: number) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const T = Tile;
  at(T.glow, () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); });
  const rays = (n: number, len: number, wid: number, core: number) => { for (let i = 0; i < n; i++) { const an = (i / n) * 6.283 + ((i * 37) % 11) * 0.05, l = len * (0.45 + 0.55 * (((i * 53) % 17) / 16)), w = wid * (0.5 + 0.5 * (((i * 29) % 7) / 6)); g.save(); g.rotate(an); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.35, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * 0.3, -w * 0.35, l, 0); g.quadraticCurveTo(l * 0.3, w * 0.35, 0, w); g.fill(); g.restore(); } soft(0, 0, core, 1); soft(0, 0, core * 0.6, 1); };
  at(T.star, () => rays(26, 63, 5.5, 30)); at(T.star2, () => { rays(4, 63, 7, 24); g.rotate(0.785); rays(4, 40, 5, 20); });
  at(T.ring, () => { const q = g.createRadialGradient(0, 0, 40, 0, 0, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.72, 'rgba(255,255,255,.35)'); q.addColorStop(0.86, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); }); at(T.ring2, () => { const q = g.createRadialGradient(0, 0, 14, 0, 0, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.7, 'rgba(255,255,255,.22)'); q.addColorStop(0.88, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); });
  at(T.streak, () => { const q = g.createLinearGradient(-62, 0, 62, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = q; g.beginPath(); g.moveTo(-62, 0); g.quadraticCurveTo(20, -7, 60, -3); g.arc(58, 0, 4, -1.5, 1.5); g.quadraticCurveTo(20, 7, -62, 0); g.fill(); soft(46, 0, 15, 0.5); });
  at(T.puff, () => { for (let i = 0; i < 26; i++) { const k = i * 2.4, d = 30 * Math.sqrt(i / 26); soft(Math.cos(k) * d, Math.sin(k) * d, 17 + ((i * 7) % 11), 0.2 + ((i * 5) % 4) * 0.05); } });
  at(T.flame, () => { g.beginPath(); g.moveTo(0, 58); g.bezierCurveTo(-52, 46, -34, -4, -14, -20); g.bezierCurveTo(-12, -2, 2, -2, 2, -58); g.bezierCurveTo(30, -26, 48, 40, 0, 58); g.fill(); });
  at(T.ice, () => { poly(0, -60, 18, -10, 8, 58, -12, 40, -20, -12); g.fillStyle = 'rgba(120,190,255,.8)'; poly(0, -60, 18, -10, 8, 58, 2, -6); });
  at(T.drop, () => { g.beginPath(); g.moveTo(0, -54); g.bezierCurveTo(10, -14, 36, 4, 32, 26); g.arc(0, 26, 32, 0, Math.PI); g.bezierCurveTo(-36, 4, -10, -14, 0, -54); g.fill(); });
  at(T.leaf, () => { g.beginPath(); g.moveTo(-54, 0); g.quadraticCurveTo(0, -46, 54, 0); g.quadraticCurveTo(0, 46, -54, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-50, 0); g.lineTo(46, 0); g.stroke(); });
  at(T.petal, () => { g.beginPath(); g.moveTo(0, 48); g.bezierCurveTo(-52, 14, -36, -50, 0, -36); g.bezierCurveTo(36, -50, 52, 14, 0, 48); g.fill(); });
  at(T.note, () => { g.beginPath(); g.ellipse(-20, 34, 22, 16, -0.4, 0, 7); g.fill(); g.fillRect(-4, -48, 9, 80); g.beginPath(); g.moveTo(0, -50); g.quadraticCurveTo(46, -34, 34, 6); g.quadraticCurveTo(30, -18, 0, -22); g.fill(); });
  at(T.bolt, () => poly(12, -62, -34, 8, -4, 8, -16, 62, 36, -14, 6, -14, 26, -62));
  at(T.bubble, () => { g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 36, 3.6, 4.7); g.stroke(); });
  at(T.ghost, () => { g.beginPath(); g.arc(0, -10, 38, Math.PI, 0); g.lineTo(38, 52); g.lineTo(19, 34); g.lineTo(0, 54); g.lineTo(-19, 34); g.lineTo(-38, 52); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(-13, -8, 7, 11, 0, 0, 7); g.ellipse(14, -8, 7, 11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 16, 8, 10, 0, 0, 7); g.fill(); });
  at(T.clock, () => { g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * 6.283); g.fillRect(-3, -44, 6, 11); g.restore(); } g.fillRect(-4, -36, 8, 38); g.fillRect(-3, -4, 26, 7); });
  at(T.key, () => { g.lineWidth = 12; g.beginPath(); g.arc(-32, 0, 19, 0, 7); g.stroke(); g.fillRect(-14, -6, 72, 12); g.fillRect(30, 0, 10, 24); g.fillRect(48, 0, 10, 30); });
  at(T.plus, () => { g.fillRect(-14, -46, 28, 92); g.fillRect(-46, -14, 92, 28); });
  at(T.tone, () => { for (let y = -60; y < 64; y += 12) for (let x = -66 + ((y / 12) & 1) * 6; x < 66; x += 12) { const d = Math.hypot(x, y), r = 6.2 * (1 - d / 64); if (r > 0.4) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } });
  at(T.bit, () => g.fillRect(-26, -40, 52, 80));
  at(T.slash, () => { g.beginPath(); g.moveTo(-60, 30); g.quadraticCurveTo(0, -52, 60, -26); g.quadraticCurveTo(4, -28, -60, 30); g.fill(); });
  at(T.crack, () => { g.lineWidth = 5; for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; g.beginPath(); g.moveTo(0, 0); let r = 0; for (let k = 0; k < 4; k++) { r += 9 + ((i * 5 + k * 3) % 8); g.lineTo(Math.cos(a + (k % 2 ? 0.16 : -0.12)) * r, Math.sin(a + (k % 2 ? 0.16 : -0.12)) * r); } g.stroke(); } });
  at(T.coin, () => { g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-7, -28, 14, 56); });
  at(T.zzz, () => { g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 6); });
  at(T.splash, () => { for (let i = 0; i < 9; i++) { g.save(); g.rotate((i / 9) * 6.283); g.beginPath(); g.moveTo(-9, -10); g.quadraticCurveTo(0, -72 + (i % 3) * 14, 9, -10); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); });
  at(T.bone, () => { g.save(); g.rotate(0.7); g.fillRect(-34, -7, 68, 14); for (const [x, y] of [[-36, -9], [-36, 9], [36, -9], [36, 9]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } g.restore(); });
  at(T.lock, () => { g.fillRect(-32, -8, 64, 52); g.lineWidth = 12; g.beginPath(); g.arc(0, -10, 22, Math.PI, 0); g.stroke(); g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(0, 12, 8, 0, 7); g.fill(); g.fillRect(-4, 12, 8, 20); });
  at(T.spiral, () => { g.lineWidth = 8; g.beginPath(); for (let a = 0; a < 15; a += 0.2) g.lineTo(Math.cos(a) * a * 3.7, Math.sin(a) * a * 3.7); g.stroke(); });
  at(T.box, () => { g.fillRect(-40, -34, 80, 68); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-9, -34, 18, 68); });
  at(T.rose, () => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * 1.047); g.beginPath(); g.ellipse(0, -26, 22, 28, 0, 0, 7); g.fill(); g.restore(); } g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 6; g.beginPath(); for (let a = 0; a < 11; a += 0.3) g.lineTo(Math.cos(a) * a * 2.4, Math.sin(a) * a * 2.4); g.stroke(); });
  at(T.dot, () => { g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); });
  const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; return t;
}

export interface Emit { x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number; g?: number; drag?: number; s0: number; s1: number; rot?: number; spin?: number; life: number; tile: number; color: THREE.ColorRepresentation; add?: number; a?: number; stretch?: number; flat?: boolean; delay?: number; /** metres nearer to the camera (+) or behind (-) without changing the picture: keeps big glows from cutting through bodies */ lift?: number; }

const MAX = 520;
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private n = 0; private cur = 0; private p: Float32Array; private q: Float32Array; private r: Float32Array; private live: Float32Array;
  private aPos: THREE.InstancedBufferAttribute; private aData: THREE.InstancedBufferAttribute; private aCol: THREE.InstancedBufferAttribute;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1); this.p = new Float32Array(MAX * 8); this.q = new Float32Array(MAX * 8); this.r = new Float32Array(MAX * 8); this.live = new Float32Array(MAX);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aData = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const a of [this.aPos, this.aData, this.aCol]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.aPos); g.setAttribute('iData', this.aData); g.setAttribute('iCol', this.aCol);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { map: { value: atlas() }, res: light.uRes },
      vertexShader: `attribute vec4 iPos,iData,iCol;varying vec2 u;varying vec4 c;varying float ad,gy;void main(){float tile=floor(iData.x+.5),lift=(iData.x-tile)*5.;u=(vec2(mod(tile,8.),3.-floor(tile/8.))+uv)/vec2(8.,4.);c=iCol;ad=iData.w;float s=sin(iData.y),k=cos(iData.y);vec2 q=position.xy*vec2(abs(iData.z),1.)*iPos.w;q=mat2(k,s,-s,k)*q;vec4 p;gy=1.;if(iData.z<0.)p=viewMatrix*vec4(iPos.xyz+vec3(q.x,0.,q.y),1.);else{p=viewMatrix*vec4(iPos.xyz,1.)+vec4(q,0.,0.);float k2=max(.05,1.+lift/min(-.5,p.z));p.xyz*=k2;gy=mix(cameraPosition.y,iPos.y+q.y,k2)/clamp(iPos.w*.22,.02,.6);}gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D map;varying vec2 u;varying vec4 c;varying float ad,gy;void main(){vec4 t=texture2D(map,u);float a=t.a*c.a*smoothstep(0.,1.,gy);if(a<.004)discard;gl_FragColor=vec4(t.rgb*c.rgb*a,a*(1.-ad));}`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, MAX); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.count = 0;
  }
  add(e: Emit) {
    const i = this.cur; this.cur = (this.cur + 1) % MAX; this.n = Math.max(this.n, i + 1); const o = i * 8, { p, q, r } = this; C.set(e.color).convertLinearToSRGB();
    p[o] = e.x; p[o + 1] = e.y; p[o + 2] = e.z ?? 0.25; p[o + 3] = e.vx ?? 0; p[o + 4] = e.vy ?? 0; p[o + 5] = e.vz ?? 0; p[o + 6] = e.g ?? 0; p[o + 7] = e.drag ?? 0;
    q[o] = e.s0; q[o + 1] = e.s1; q[o + 2] = e.rot ?? 0; q[o + 3] = e.spin ?? 0; q[o + 4] = e.life; q[o + 5] = -(e.delay ?? 0); q[o + 6] = e.tile + (e.flat ? 0 : e.lift ?? (e.tile <= Tile.star2 ? 0.8 : 0)) * 0.2; q[o + 7] = e.add ?? 1;
    r[o] = C.r; r[o + 1] = C.g; r[o + 2] = C.b; r[o + 3] = e.a ?? 1; r[o + 4] = e.stretch ?? 0; r[o + 5] = e.flat ? 1 : 0; this.live[i] = 1;
  }
  update(dt: number) {
    const { p, q, r } = this, P = this.aPos.array as Float32Array, D = this.aData.array as Float32Array, K = this.aCol.array as Float32Array; let top = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 8, w = i * 4; if (!this.live[i]) { P[w + 3] = 0; K[w + 3] = 0; continue; }
      q[o + 5] += dt; const t = q[o + 5] / q[o + 4]; if (t < 0) { P[w + 3] = 0; K[w + 3] = 0; top = i + 1; continue; }
      if (t >= 1) { this.live[i] = 0; P[w + 3] = 0; K[w + 3] = 0; continue; } top = i + 1;
      const dr = Math.max(0, 1 - p[o + 7] * dt); p[o + 3] *= dr; p[o + 4] = (p[o + 4] - p[o + 6] * dt) * dr; p[o + 5] *= dr; p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; q[o + 2] += q[o + 3] * dt;
      if (p[o + 1] < 0.02 && p[o + 6] > 0) { p[o + 1] = 0.02; p[o + 4] *= -0.35; p[o + 3] *= 0.6; }
      const e = 1 - (1 - t) * (1 - t); P[w] = p[o]; P[w + 1] = p[o + 1]; P[w + 2] = p[o + 2]; P[w + 3] = q[o] + (q[o + 1] - q[o]) * e;
      let rot = q[o + 2], st = 1; if (r[o + 4]) { rot = Math.atan2(p[o + 4], p[o + 3]); st = 1 + Math.hypot(p[o + 3], p[o + 4]) * r[o + 4]; }
      D[w] = q[o + 6]; D[w + 1] = rot; D[w + 2] = r[o + 5] ? -1 : st; D[w + 3] = q[o + 7]; K[w] = r[o]; K[w + 1] = r[o + 1]; K[w + 2] = r[o + 2]; K[w + 3] = r[o + 3] * (t < 0.7 ? 1 : (1 - t) / 0.3);
    }
    this.n = top; this.mesh.count = top; this.mesh.visible = top > 0; if (top) this.aPos.needsUpdate = this.aData.needsUpdate = this.aCol.needsUpdate = true;
  }
}
const C = new THREE.Color();

/** glowing ribbon behind a fist, boot or tool */
const T_A = new THREE.Vector3(), T_B = new THREE.Vector3(), T_C = new THREE.Vector3();
export class Trail {
  readonly mesh: THREE.Mesh; private a: THREE.Vector3[] = []; private b: THREE.Vector3[] = []; private al: number[] = []; private pos: THREE.BufferAttribute; private alpha: THREE.BufferAttribute; private L = 16;
  constructor(color: THREE.ColorRepresentation) {
    const g = new THREE.BufferGeometry(), n = this.L * 2; this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.alpha = new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('d', this.alpha); const ix: number[] = []; for (let i = 0; i < this.L - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute vec2 d;varying vec2 v;void main(){v=d;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying vec2 v;void main(){float e=smoothstep(0.,.25,v.y)*v.x;float hot=smoothstep(.62,.95,v.y);gl_FragColor=vec4(mix(c,vec3(1.),hot*.85)*e*(.45+.75*v.y),1.);}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; for (let i = 0; i < this.L; i++) { this.a.push(new THREE.Vector3()); this.b.push(new THREE.Vector3()); this.al.push(0); }
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
  private idle = false;
  push(tip: THREE.Vector3, mid: THREE.Vector3, on: boolean, dt: number) {
    if (!on && !this.mesh.visible) { if (this.idle) return; this.idle = true; } else this.idle = false;
    const last = this.a[0]; if (on && this.al[0] <= 0) for (let i = 0; i < this.L; i++) { this.a[i].copy(tip); this.b[i].copy(mid); this.al[i] = 0; }
    // a swing draws a wide ribbon; a straight thrust moves along the arm itself and gets only a hint of one
    const mv = T_A.subVectors(tip, last), arm = T_B.subVectors(tip, mid), len = mv.length() * arm.length(), swing = len > 1e-6 ? Math.min(1, Math.sqrt(T_C.crossVectors(mv, arm).lengthSq()) / len) : 0, power = Math.max(0.12, Math.min(1, (swing - 0.25) / 0.45));
    if (on || this.al.some((v) => v > 0)) { if (last.distanceToSquared(tip) > 4) for (let i = 0; i < this.L; i++) this.al[i] = 0; const x = this.a.pop()!, y = this.b.pop()!; this.al.pop(); this.a.unshift(x.copy(tip)); this.b.unshift(y.copy(mid)); this.al.unshift(on ? power : 0); }
    for (let i = 0; i < this.L; i++) { this.al[i] = Math.max(0, this.al[i] - dt * 5.5); const f = 1 - i / this.L, w = this.al[i] * f; this.pos.setXYZ(i * 2, this.a[i].x, this.a[i].y, this.a[i].z); const k = 0.45 + 0.4 * (1 - f); this.pos.setXYZ(i * 2 + 1, this.b[i].x + (this.a[i].x - this.b[i].x) * k, this.b[i].y + (this.a[i].y - this.b[i].y) * k, this.b[i].z + (this.a[i].z - this.b[i].z) * k); this.alpha.setXY(i * 2, w, 1); this.alpha.setXY(i * 2 + 1, w, 0); }
    this.pos.needsUpdate = this.alpha.needsUpdate = true; this.mesh.visible = this.al.some((v) => v > 0.02);
  }
}
