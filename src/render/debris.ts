import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { propMesh, type Part } from './props';
import { ink, paint } from './shade';

// What breaks loose when somebody crashes into the edge of an arena: planks, cans, parcels, sardines, records.
// The pieces fly, bounce, lie around for a moment and jump again when the floor shakes.

/** parts: lying the way it comes to rest; r: half its height then; len, wid: half its size; box: may rest on any side */
interface Shape { parts: Part[]; r: number; len: number; wid: number; box?: boolean; n: number; heavy?: number }
const WOOD = [0x8a5a33, 0xa06c3e, 0x74482a], BRASS = 0xe2ae3e, STEEL = 0xaab4c2;
const v2 = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y));
const rb = (x: number, y: number, z: number, r: number, px = 0, py = 0, pz = 0) => new RoundedBoxGeometry(x, y, z, 2, r).translate(px, py, pz);
const cylX = (r1: number, r2: number, l: number, x = 0, seg = 18) => new THREE.CylinderGeometry(r1, r2, l, seg).rotateZ(Math.PI / 2).translate(x, 0, 0);
const latheX = (p: [number, number][], seg = 22) => new THREE.LatheGeometry(v2(p), seg).rotateZ(-Math.PI / 2);
const latheY = (p: [number, number][], seg = 28, a = 0, b = Math.PI * 2) => new THREE.LatheGeometry(v2(p), seg, a, b);
/** a flat cut-out lying on the floor */
const cut = (p: [number, number][], h: number, bevel = 0.004, hole?: number) => { const s = new THREE.Shape(v2(p)); if (hole) { const q = new THREE.Path(); q.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(q); } return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -h / 2 + bevel).rotateX(-Math.PI / 2); };

const plank = (l: number, w: number, k: number, cols = WOOD): Shape => { const a = l / 2, b = w / 2; return { parts: [[cut([[-a, -b], [a - 0.06, -b], [a + 0.02, -b * 0.55], [a - 0.05, -b * 0.2], [a + 0.05, b * 0.15], [a - 0.02, b * 0.5], [a - 0.08, b], [-a + 0.05, b], [-a - 0.03, b * 0.4], [-a + 0.04, b * 0.05], [-a - 0.04, -b * 0.5]], 0.024), cols[k % cols.length], 0, 0.75], [rb(0.012, 0.03, 0.012, 0.003, -a * 0.7, 0.002, 0), STEEL, 1, 0.4], [rb(l * 0.7, 0.002, 0.006, 0.001, 0, 0.0125, b * 0.35), 0x4a2c18, 0, 0.9]], r: 0.013, len: a, wid: b, n: 10 }; };
const can = (body: number, band: number): Shape => ({ parts: [[latheX([[0.001, -0.06], [0.026, -0.06], [0.033, -0.05], [0.033, 0.046], [0.027, 0.058], [0.024, 0.058], [0.024, 0.054], [0.001, 0.054]]), body, 0.25, 0.28], [latheX([[0.0335, -0.018], [0.0338, -0.016], [0.0338, 0.02], [0.0335, 0.022]]), band, 0, 0.35], [cylX(0.0255, 0.0255, 0.004, 0.0565), STEEL, 1, 0.25]], r: 0.033, len: 0.06, wid: 0.033, n: 9 });
const shard = (s: number, c: number): Shape => ({ parts: [[cut([[-s, -s * 0.3], [-s * 0.1, -s * 0.62], [s, -s * 0.1], [s * 0.25, s * 0.55]], 0.009, 0.0025), c, 0.35, 0.06]], r: 0.005, len: s, wid: s * 0.5, n: 14 });
const carton = (x: number, y: number, z: number, col: number, lid: number, tape = true): Shape => ({ parts: [[rb(x, y, z, 0.006), col, 0, 0.8], ...(tape ? [[rb(x + 0.002, y + 0.002, z * 0.16, 0.002), lid, 0, 0.35], [rb(x * 0.34, 0.002, z * 0.4, 0.001, x * 0.24, y / 2 + 0.001, z * 0.24), 0xfaf6ea, 0, 0.6]] : [[rb(x + 0.012, y * 0.3, z + 0.012, 0.005, 0, y * 0.36, 0), lid, 0, 0.6]]) as Part[]], r: y / 2, len: x / 2, wid: z / 2, box: true, n: 8 });
const stone = (s: number, col: number, k: number): Shape => { const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 0.78 + 0.3 * Math.abs(Math.sin(Math.round(x * 90) * 1.7 + Math.round(y * 90) * 2.9 + Math.round(z * 90) * 4.1 + k)); p.setXYZ(i, x * q * 1.15, y * q * 0.8, z * q); } g.computeVertexNormals(); return { parts: [[g, col, 0, 0.9]], r: s * 0.62, len: s * 0.8, wid: s * 0.7, box: true, n: 12, heavy: 1.3 }; };
const gear = (s: number, teeth: number): Shape => { const p: [number, number][] = []; for (let i = 0; i < teeth; i++) for (const [d, r] of [[-0.3, 0.82], [-0.17, 1], [0.17, 1], [0.3, 0.82]]) { const a = ((i + d) / teeth) * Math.PI * 2; p.push([Math.cos(a) * s * r, Math.sin(a) * s * r]); } return { parts: [[cut(p, 0.034, 0.005, s * 0.3), BRASS, 1, 0.3], [latheY([[s * 0.32, -0.024], [s * 0.45, -0.024], [s * 0.45, 0.024], [s * 0.32, 0.024], [s * 0.32, -0.024]], 24), 0xb07e24, 1, 0.35]], r: 0.02, len: s, wid: s, n: 9, heavy: 1.4 }; };
const bolt = (): Shape => ({ parts: [[new THREE.CylinderGeometry(0.03, 0.03, 0.022, 6).rotateZ(Math.PI / 2).translate(-0.04, 0, 0), STEEL, 1, 0.35], [cylX(0.014, 0.014, 0.085, 0.012, 12), 0x8c97a6, 1, 0.45]], r: 0.02, len: 0.05, wid: 0.028, n: 12, heavy: 1.4 });
const ballOf = (s: number, parts: Part[]): Shape => ({ parts, r: s, len: s * 0.2, wid: s * 0.2, n: 8 });

export const KIT: Record<string, () => Shape[]> = {
  rooftop: () => [can(0xd8322a, 0xfff4e0), { parts: [[new THREE.CapsuleGeometry(0.018, 0.2, 5, 12).rotateZ(Math.PI / 2), 0xff6fc0, 0, 0.12], [cylX(0.02, 0.02, 0.03, 0.11), 0x2a2a34, 0, 0.5], [cylX(0.02, 0.02, 0.03, -0.11), 0x2a2a34, 0, 0.5]], r: 0.019, len: 0.12, wid: 0.02, n: 10 }, bolt()],
  alley: () => [plank(0.52, 0.09, 0), can(0x2f7be0, 0xffe04a), { parts: [[new THREE.CylinderGeometry(0.085, 0.062, 0.11, 4).rotateY(Math.PI / 4), 0xfbf6ea, 0, 0.6], [new THREE.CylinderGeometry(0.089, 0.087, 0.012, 4).rotateY(Math.PI / 4).translate(0, 0.058, 0), 0xd8322a, 0, 0.5], [new THREE.TorusGeometry(0.05, 0.003, 6, 18, Math.PI).translate(0, 0.055, 0), STEEL, 1, 0.3], [rb(0.05, 0.05, 0.002, 0.001, 0, 0, 0.0535), 0xd8322a, 0, 0.5]], r: 0.056, len: 0.07, wid: 0.07, box: true, n: 7 }],
  depot: () => [stone(0.07, 0x6e6a72, 0), { parts: [[latheX([[0.001, 0.2], [0.02, 0.2], [0.045, 0.06], [0.05, 0.03], [0.072, -0.07], [0.09, -0.15], [0.001, -0.15]], 24), 0xff6a1f, 0, 0.45], [latheX([[0.0525, 0.022], [0.0535, 0.018], [0.0665, -0.045], [0.066, -0.05]], 24), 0xfaf4ea, 0, 0.35], [rb(0.02, 0.2, 0.2, 0.006, -0.155, 0, 0), 0x26262e, 0, 0.7]], r: 0.085, len: 0.18, wid: 0.09, n: 5 }, plank(0.4, 0.1, 2)],
  ambulance: () => [{ parts: [[rb(0.16, 0.035, 0.1, 0.016), 0x5ec4ff, 0, 0.25], [rb(0.09, 0.004, 0.05, 0.002, 0, 0.0175, 0), 0xf4fbff, 0, 0.5]], r: 0.018, len: 0.08, wid: 0.05, n: 8 }, { parts: [[latheX([[0.014, -0.03], [0.044, -0.03], [0.044, 0.03], [0.014, 0.03], [0.014, -0.03]]), 0xf6f1e4, 0, 0.9], [rb(0.058, 0.003, 0.05, 0.001, 0, 0.0435, 0.02), 0xe4dcc6, 0, 0.9]], r: 0.044, len: 0.03, wid: 0.044, n: 9 }, shard(0.075, 0xbfeaff)],
  mall: () => [shard(0.1, 0xc4ecff), carton(0.3, 0.11, 0.18, 0xff5fae, 0xfff0f6, false), carton(0.28, 0.1, 0.17, 0x2fc6c0, 0x1b8d92, false)],
  club: () => [{ parts: [[latheY([[0.006, -0.003], [0.15, -0.002], [0.152, 0], [0.15, 0.002], [0.006, 0.003], [0.006, -0.003]], 44), 0x15151b, 0.2, 0.22], [latheY([[0.007, -0.0034], [0.05, -0.0034], [0.05, 0.0034], [0.007, 0.0034]], 28), 0xff4aa8, 0, 0.5], ...[0.075, 0.1, 0.125].map((r) => [new THREE.TorusGeometry(r, 0.0011, 4, 44).rotateX(Math.PI / 2).translate(0, 0.0026, 0), 0x3a3a46, 0.3, 0.2] as Part)], r: 0.004, len: 0.15, wid: 0.15, n: 10 }, { parts: [[latheX([[0.001, -0.055], [0.027, -0.055], [0.038, 0.055], [0.036, 0.055], [0.0255, -0.05], [0.001, -0.05]]), 0x9a5cff, 0, 0.3], [latheX([[0.0385, 0.05], [0.0395, 0.0535], [0.0385, 0.057], [0.036, 0.055]]), 0xf4e8ff, 0, 0.3]], r: 0.034, len: 0.055, wid: 0.036, n: 9 }, bolt()],
  sorting: () => [carton(0.26, 0.17, 0.2, 0xb9854f, 0xe8dcc0), carton(0.18, 0.12, 0.14, 0xa8743f, 0xff7a2a), { parts: [[rb(0.24, 0.012, 0.17, 0.004), 0xf7e6b8, 0, 0.7], [cut([[-0.115, 0.08], [0.115, 0.08], [0, -0.01]], 0.004, 0.0012).translate(0, 0.007, 0), 0xe9d49a, 0, 0.7], [rb(0.035, 0.004, 0.045, 0.001, 0.085, 0.008, 0.05), 0xd8322a, 0, 0.5]], r: 0.007, len: 0.12, wid: 0.085, n: 12 }],
  fish: () => [{ parts: [[new THREE.SphereGeometry(1, 18, 12).scale(0.13, 0.021, 0.036), 0x9fb6cc, 0.55, 0.22], [new THREE.SphereGeometry(1, 16, 10).scale(0.112, 0.0215, 0.022).translate(0, 0.001, -0.016), 0x3f6a96, 0.4, 0.25], [cut([[-0.115, 0], [-0.185, 0.045], [-0.165, 0], [-0.185, -0.045]], 0.006, 0.0015), 0x6f8fb0, 0.4, 0.35], [new THREE.SphereGeometry(0.0085, 10, 8).translate(0.095, 0.014, 0.004), 0x0c0c12, 0, 0.1], [cut([[0.02, -0.03], [-0.03, -0.055], [-0.02, -0.03]], 0.005, 0.0012), 0x6f8fb0, 0.4, 0.35]], r: 0.02, len: 0.14, wid: 0.035, n: 14 }, plank(0.46, 0.08, 1, [0x9a7a58, 0x7c97ab]), { parts: [[rb(0.07, 0.07, 0.07, 0.014), 0xcdeeff, 0.1, 0.05]], r: 0.035, len: 0.035, wid: 0.035, box: true, n: 12 }],
  doors: () => [{ parts: [[new THREE.TorusGeometry(0.042, 0.011, 9, 24).rotateX(Math.PI / 2).translate(-0.09, 0, 0), BRASS, 1, 0.25], [cylX(0.0105, 0.0105, 0.16, 0.03, 12), BRASS, 1, 0.25], [rb(0.018, 0.012, 0.045, 0.002, 0.09, 0, 0.026), BRASS, 1, 0.3], [rb(0.018, 0.012, 0.033, 0.002, 0.058, 0, 0.02), BRASS, 1, 0.3]], r: 0.012, len: 0.12, wid: 0.04, n: 12 }, plank(0.5, 0.11, 0, [0x2f8f74, 0xc4552f]), ballOf(0.045, [[new THREE.SphereGeometry(0.045, 20, 14), BRASS, 1, 0.18], [cylX(0.03, 0.034, 0.03, -0.05), 0xb07e24, 1, 0.3]])],
  flowers: () => [{ parts: [[latheY([[0.1, -0.06], [0.112, -0.06], [0.13, 0.05], [0.142, 0.052], [0.142, 0.085], [0.126, 0.085], [0.1, -0.06]], 12, 0, 1.5).translate(-0.085, 0, -0.085).rotateX(1.25), 0xc4653a, 0, 0.8]], r: 0.035, len: 0.08, wid: 0.06, n: 10 }, { parts: [...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return [new THREE.SphereGeometry(1, 10, 8).scale(0.04, 0.009, 0.02).translate(0.046, 0.004, 0).rotateY(a), i % 2 ? 0xff7ab8 : 0xff9ecb, 0, 0.6] as Part; }), [new THREE.SphereGeometry(0.022, 12, 8).scale(1, 0.6, 1).translate(0, 0.01, 0), 0xffc83a, 0, 0.7]], r: 0.012, len: 0.07, wid: 0.07, n: 12 }, { parts: [...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283; return [new THREE.SphereGeometry(1, 10, 8).scale(0.045, 0.008, 0.014).translate(0.05, 0.003, 0).rotateY(a), 0xfff6e6, 0, 0.6] as Part; }), [new THREE.SphereGeometry(0.02, 12, 8).scale(1, 0.6, 1).translate(0, 0.008, 0), 0xf0a020, 0, 0.7]], r: 0.01, len: 0.07, wid: 0.07, n: 10 }],
  cemetery: () => [stone(0.09, 0x7e8a92, 1), stone(0.055, 0x66727c, 2), { parts: [[cylX(0.03, 0.032, 0.14), 0xf6ecd2, 0, 0.45], [cylX(0.003, 0.003, 0.03, 0.082, 6), 0x1c1a20, 0, 0.9], [new THREE.SphereGeometry(0.012, 8, 6).scale(2, 1, 1).translate(0.05, 0.028, 0.006), 0xfff6e0, 0, 0.4]], r: 0.031, len: 0.075, wid: 0.03, n: 8 }],
  clocktower: () => [gear(0.13, 12), gear(0.075, 9), bolt()],
  gym: () => [{ parts: [[latheY([[0.022, -0.017], [0.125, -0.017], [0.13, -0.01], [0.13, 0.01], [0.125, 0.017], [0.022, 0.017], [0.022, -0.017]], 32), 0x23232b, 0.2, 0.45], [latheY([[0.102, 0.0165], [0.1, 0.02], [0.062, 0.02], [0.06, 0.0165]], 32), 0xe23a30, 0, 0.4], [latheY([[0.06, -0.0165], [0.062, -0.02], [0.1, -0.02], [0.102, -0.0165]], 32), 0xe23a30, 0, 0.4]], r: 0.019, len: 0.13, wid: 0.13, n: 7, heavy: 1.4 }, { parts: [[latheX([[0.001, -0.1], [0.032, -0.1], [0.035, -0.092], [0.035, 0.05], [0.022, 0.082], [0.014, 0.086], [0.001, 0.086]]), 0x57c8ff, 0.1, 0.12], [cylX(0.017, 0.017, 0.026, 0.095), 0xfaf6ea, 0, 0.4], [latheX([[0.0355, -0.03], [0.036, -0.027], [0.036, 0.022], [0.0355, 0.025]]), 0xffd23f, 0, 0.4]], r: 0.035, len: 0.1, wid: 0.035, n: 8 }, ballOf(0.034, [[new THREE.SphereGeometry(0.034, 18, 14), 0xd4f03c, 0, 0.9], [new THREE.TorusGeometry(0.0335, 0.0018, 5, 30).rotateX(0.8), 0xfaf6ea, 0, 0.7]])],
};

interface Piece { on: boolean; t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; wx: number; wy: number; wz: number; s: number; still: boolean }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** how far an angle is from lying flat */
const off = (a: number, step: number) => a - Math.round(a / step) * step;

export class Debris {
  readonly group = new THREE.Group(); private kinds: { s: Shape; m: THREE.InstancedMesh; l: THREE.InstancedMesh; p: Piece[]; next: number }[] = []; private busy = false;
  private e = new THREE.Euler(0, 0, 0, 'YXZ'); private q = new THREE.Quaternion(); private at = new THREE.Vector3(); private sc = new THREE.Vector3(); private mx = new THREE.Matrix4();
  constructor(stage: string) {
    for (const s of (KIT[stage] ?? KIT.alley)()) {
      const g = (propMesh(s.parts).children[0] as THREE.Mesh).geometry, m = new THREE.InstancedMesh(g, paint({ vertexColors: true, stuff: true, rim: 0.7 }), s.n), l = new THREE.InstancedMesh(g, ink(1.3), s.n); l.instanceMatrix = m.instanceMatrix; m.castShadow = true;
      m.frustumCulled = l.frustumCulled = false; m.count = l.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m, l);
      this.kinds.push({ s, m, l, next: 0, p: Array.from({ length: s.n }, () => ({ on: false, t: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: 1, still: false })) });
    } this.group.visible = false;
  }
  /** n pieces break loose at x; side is -1 at the left edge, 1 at the right */
  burst(x: number, side: number, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const k = this.kinds[i % this.kinds.length], p = k.p[k.next], h = k.s.heavy ?? 1; k.next = (k.next + 1) % k.p.length; const up = Math.random();
      p.on = true; p.still = false; p.t = 0; p.life = rnd(2.4, 3.6); p.s = rnd(0.85, 1.2); p.x = x + side * rnd(0.05, 0.5); p.y = 0.25 + up * 1.5; p.z = rnd(-0.75, 0.2);
      p.vx = (-side * rnd(0.5, 3.6) * power) / h; p.vy = (rnd(1.4, 4.4) * power * (1.15 - 0.4 * up)) / Math.sqrt(h); p.vz = (rnd(-1.5, 1.7) * power) / h; p.rx = rnd(0, 6.28); p.ry = rnd(0, 6.28); p.rz = rnd(0, 6.28); p.wx = rnd(-11, 11); p.wy = rnd(-7, 7); p.wz = rnd(-11, 11);
    } this.busy = true; this.group.visible = true;
  }
  /** the floor shakes: everything that lies around jumps */
  hop(x: number, power = 1) { for (const k of this.kinds) for (const p of k.p) { if (!p.on || p.y > 0.4) continue; const f = power * Math.max(0, 1 - Math.abs(p.x - x) / 5); if (f < 0.1) continue; p.still = false; p.vy = rnd(1.2, 2.6) * f; p.vx += rnd(-0.5, 0.5) * f + Math.sign(p.x - x) * 0.4 * f; p.vz += rnd(-0.4, 0.3) * f; p.wx = rnd(-7, 7) * f; p.wz = rnd(-7, 7) * f; p.life = Math.max(p.life, p.t + 1.2); } }
  lines(on: boolean) { for (const k of this.kinds) k.l.visible = on; }
  clear() { for (const k of this.kinds) { for (const p of k.p) p.on = false; k.m.count = k.l.count = 0; } this.busy = false; this.group.visible = false; }
  update(dt: number) {
    if (!this.busy || dt <= 0) return; let any = false; const h = Math.min(dt, 0.034);
    for (const k of this.kinds) {
      let c = 0; const { r, len, wid, box } = k.s, step = box ? Math.PI / 2 : Math.PI;
      for (const p of k.p) {
        if (!p.on) continue; p.t += dt; if (p.t > p.life + 0.35) { p.on = false; continue; } any = true;
        if (!p.still) {
          p.vy -= 12 * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.rx += p.wx * h; p.ry += p.wy * h; p.rz += p.wz * h; if (p.z < -1.9) { p.z = -1.9; p.vz *= -0.4; }
          const dx = off(p.rx, step), dz = off(p.rz, step), low = (r + len * Math.abs(Math.sin(dz)) + wid * Math.abs(Math.sin(dx))) * p.s;
          if (p.y < low) { p.y = low; if (p.vy < 0) p.vy = p.vy < -0.9 ? p.vy * -0.36 : 0; const f = Math.exp(-h * 7); p.vx *= f; p.vz *= f; p.wx *= Math.exp(-h * 14); p.wz *= Math.exp(-h * 14); p.wy *= f; const b = 1 - Math.exp(-h * 11); p.rx -= dx * b; p.rz -= dz * b; if (Math.abs(dx) + Math.abs(dz) < 0.02 && p.vy === 0 && Math.abs(p.vx) + Math.abs(p.vz) < 0.03) { p.still = true; p.y = r * p.s; } }
        }
        const z = p.t > p.life ? Math.max(0.001, 1 - (p.t - p.life) / 0.35) : 1; this.mx.compose(this.at.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(p.rx, p.ry, p.rz)), this.sc.setScalar(p.s * z)); k.m.setMatrixAt(c++, this.mx);
      }
      k.m.count = k.l.count = c; k.m.instanceMatrix.needsUpdate = true;
    }
    if (!any) { this.busy = false; this.group.visible = false; }
  }
  dispose() { this.group.removeFromParent(); for (const k of this.kinds) { k.m.geometry.dispose(); (k.m.material as THREE.Material).dispose(); (k.l.material as THREE.Material).dispose(); k.m.dispose(); } this.kinds = []; }
}
