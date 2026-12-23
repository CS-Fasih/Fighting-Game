import * as THREE from 'three';
import { B, BONES, Body, MIRROR, NB, PARENT, carry, limbFrame } from './skeleton';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
export interface ModelMeta {
  id: string; height: number;
  parts: { name: string; verts: number; tris: number; layout: Record<string, { o: number; n: number; t: 'f32' | 'i8' | 'u16' | 'u8' | 'u32' | 'i16'; s: number }>; morphs?: string[] }[];
  joints: Record<string, [number, number, number]>;
  /** spectators: only a colour picture */
  plain?: boolean;
  /** recoloured versions and the parts they change */
  tints?: Record<string, string[]>;
  /** extra bones: hair, coat tails, fingers … [name, parent bone, start x,y,z, end x,y,z] */
  extra?: { name: string; parent: string; at: [number, number, number]; to: [number, number, number]; soft?: number; axis?: [number, number, number] }[];
}

interface Soft { i: number; len: number; tip: THREE.Vector3; vel: THREE.Vector3; rest: THREE.Vector3; k: number; fresh: boolean }
interface Finger { i: number; side: 0 | 1; joint: number; finger: number; axis: THREE.Vector3 }

/** Carries one model through the poses in `Body`. */
export class Rig {
  readonly bones: THREE.Bone[] = [];
  readonly skeleton: THREE.Skeleton;
  readonly root = new THREE.Group();
  readonly leg: number; readonly arm: number; readonly ankle: number; readonly height: number; readonly hipLift: number;
  readonly names: string[]; private parent: number[]; private rest: THREE.Vector3[]; private index: Record<string, number> = {};
  /** turn from the model's own rest pose into the shared T-pose */
  private fit: THREE.Quaternion[]; private qw: THREE.Quaternion[]; private pw: THREE.Vector3[];
  private soft: Soft[] = []; private fingers: Finger[] = [];
  private l1: number[]; private l2: number[];
  /** size of head, hands and feet: a touch of cartoon */
  readonly size = new Float32Array(NB).fill(1);

  constructor(readonly meta: ModelMeta) {
    const J = (n: string) => new THREE.Vector3(...meta.joints[n]);
    this.names = [...BONES]; this.parent = [...PARENT]; this.rest = BONES.map((n) => J(n)); BONES.forEach((n, i) => (this.index[n] = i));
    for (const e of meta.extra ?? []) { this.index[e.name] = this.names.length; this.names.push(e.name); this.parent.push(this.index[e.parent]); this.rest.push(new THREE.Vector3(...e.at)); }
    this.names.forEach((n, i) => { const b = new THREE.Bone(); b.name = n; const p = this.parent[i]; b.position.copy(this.rest[i]); if (p >= 0) { b.position.sub(this.rest[p]); this.bones[p].add(b); } else this.root.add(b); this.bones.push(b); });
    this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.root.visible = false; // nothing in there can be seen, so nobody has to look through it
    const d = (a: string, b: string) => J(a).distanceTo(J(b));
    this.leg = (d('thighL', 'shinL') + d('shinL', 'footL') + d('thighR', 'shinR') + d('shinR', 'footR')) / 2; this.arm = (d('armL', 'foreL') + d('foreL', 'handL') + d('armR', 'foreR') + d('foreR', 'handR')) / 2;
    this.ankle = (J('footL').y + J('footR').y) / 2; this.height = meta.height; this.hipLift = J('hips').y - (J('thighL').y + J('thighR').y) / 2;
    this.l1 = [d('thighL', 'shinL'), d('thighR', 'shinR'), d('armL', 'foreL'), d('armR', 'foreR')]; this.l2 = [d('shinL', 'footL'), d('shinR', 'footR'), d('foreL', 'handL'), d('foreR', 'handR')];
    const X = new THREE.Vector3(1, 0, 0), Xn = new THREE.Vector3(-1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Yn = new THREE.Vector3(0, -1, 0), Z = new THREE.Vector3(0, 0, 1), Zn = new THREE.Vector3(0, 0, -1);
    this.fit = this.names.map(() => Q()); this.qw = this.names.map(() => Q()); this.pw = this.names.map(() => V());
    const seg = (a: string, b: string) => J(b).sub(J(a));
    for (const [s, x] of [['L', X], ['R', Xn]] as const) {
      carry(seg('arm' + s, 'fore' + s), Zn, x, Zn, this.fit[B[('arm' + s) as 'armL']]); carry(seg('fore' + s, 'hand' + s), Zn, x, Zn, this.fit[B[('fore' + s) as 'foreL']]); carry(seg('hand' + s, 'handTip' + s), Z, x, Z, this.fit[B[('hand' + s) as 'handL']]);
      carry(seg('thigh' + s, 'shin' + s), Z, Yn, Z, this.fit[B[('thigh' + s) as 'thighL']]); carry(seg('shin' + s, 'foot' + s), Z, Yn, Z, this.fit[B[('shin' + s) as 'shinL']]);
      const t = seg('toe' + s, 'toeTip' + s); t.y = 0; carry(t, Y, Z, Y, this.fit[B[('foot' + s) as 'footL']]); this.fit[B[('toe' + s) as 'toeL']].copy(this.fit[B[('foot' + s) as 'footL']]);
    }
    for (const e of meta.extra ?? []) {
      const i = this.index[e.name], m = /^(thumb|index|middle|ring|pinky)(\d)([LR])$/.exec(e.name);
      if (m) this.fingers.push({ i, side: m[3] === 'L' ? 0 : 1, joint: +m[2], finger: ['thumb', 'index', 'middle', 'ring', 'pinky'].indexOf(m[1]), axis: new THREE.Vector3(...(e.axis ?? [0, 0, 1])).normalize() });
      else if (e.soft) this.soft.push({ i, len: new THREE.Vector3(...e.to).distanceTo(new THREE.Vector3(...e.at)), tip: V(), vel: V(), rest: new THREE.Vector3(...e.to).sub(new THREE.Vector3(...e.at)), k: e.soft, fresh: true });
    }
  }

  /** where the fighter stands */
  at = new THREE.Vector3();
  id(n: string): number { return this.index[n] ?? -1; }
  has(n: string): boolean { return n in this.index; }
  jointPos(n: string | number, out: THREE.Vector3): THREE.Vector3 { return out.setFromMatrixPosition(this.bones[typeof n === 'number' ? n : this.index[n]].matrixWorld); }

  private place(i: number) { const p = this.parent[i]; this.pw[i].copy(this.rest[i]).sub(this.rest[p]).multiplyScalar(this.size[p] ?? 1).applyQuaternion(this.qw[p]).add(this.pw[p]); }

  /** bend a limb so its end lands on the target, keeping the way the knee or elbow points */
  reach(limb: 0 | 1 | 2 | 3, target: THREE.Vector3, amount = 1) {
    const [a, b, c] = limb === 0 ? [B.thighL, B.shinL, B.footL] : limb === 1 ? [B.thighR, B.shinR, B.footR] : limb === 2 ? [B.armL, B.foreL, B.handL] : [B.armR, B.foreR, B.handR];
    const S = this.pw[a], M = this.pw[b], E = this.pw[c], l1 = this.l1[limb], l2 = this.l2[limb];
    t0.copy(E).lerp(target, amount).sub(S); let L = t0.length(); if (L < 1e-4) return; const max = (l1 + l2) * 0.9992; if (L > max) t0.multiplyScalar(max / L); L = Math.max(Math.min(L, max), Math.abs(l1 - l2) + 0.01); t0.normalize();
    t1.copy(M).sub(S); t2.copy(t1).addScaledVector(t0, -t1.dot(t0));                     // where the joint sticks out now
    if (t2.lengthSq() < 1e-6) t2.set(0, 0, limb < 2 ? 1 : -1).applyQuaternion(this.qw[a]).addScaledVector(t0, -t2.dot(t0)); t2.normalize();
    const cos = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), al = l1 * cos, of = l1 * Math.sqrt(Math.max(0, 1 - cos * cos)); const N = t3.copy(S).addScaledVector(t0, al).addScaledVector(t2, of);
    q0.setFromUnitVectors(t4.copy(M).sub(S).normalize(), t5.copy(N).sub(S).normalize()); this.qw[a].premultiply(q0);
    t4.copy(E).sub(M).applyQuaternion(q0).normalize(); t5.copy(S).addScaledVector(t0, L); q1.setFromUnitVectors(t4, t6.copy(t5).sub(N).normalize()); this.qw[b].premultiply(q0).premultiply(q1); M.copy(N); E.copy(t5);
  }

  /** face = +1 when the opponent is on the right. `hands` are optional world-like targets relative to the fighter. */
  apply(p: Body, face: 1 | -1, dt = 0, opt?: { lead?: THREE.Vector3; rear?: THREE.Vector3; leadK?: number; rearK?: number }) {
    const { qw, pw, fit } = this, leg = this.leg, q = p.q;
    for (let i = 0; i < NB; i++) { const k = (face > 0 ? i : MIRROR[i]) * 4; if (face > 0) qw[i].set(q[k], q[k + 1], q[k + 2], q[k + 3]); else qw[i].set(q[k], -q[k + 1], -q[k + 2], q[k + 3]); qw[i].multiply(fit[i]); }
    // hips: heights are measured at the hip joints
    t0.set(0, this.hipLift, 0).applyQuaternion(qw[0]); pw[0].set(p.hip[0] * leg * face, this.ankle + p.hip[1] * leg, p.hip[2] * leg).add(t0);
    for (let i = 1; i < NB; i++) this.place(i);
    for (const s of [0, 1] as const) {
      const lead = (face > 0) === (s === 0), o = lead ? 0 : 3, g = p.grip[lead ? 0 : 1]; if (g < 0.01) continue; const f = s === 0 ? B.footL : B.footR;
      t7.set(p.foot[o] * leg * face, this.ankle + p.foot[o + 1] * leg, p.foot[o + 2] * leg); this.reach(s, t7, g); this.place(f + 1);
    }
    if (opt?.lead && opt.leadK) { const s = face > 0 ? 2 : 3; this.reach(s, opt.lead, opt.leadK); }
    if (opt?.rear && opt.rearK) { const s = face > 0 ? 3 : 2; this.reach(s, opt.rear, opt.rearK); }
    for (let i = 0; i < NB; i++) { const b = this.bones[i], par = this.parent[i]; b.scale.setScalar(this.size[i]); if (par < 0) { b.position.copy(pw[0]); b.quaternion.copy(qw[0]); } else b.quaternion.copy(q0.copy(qw[par]).invert()).multiply(qw[i]); }
    for (const f of this.fingers) { const c = p.fist[(f.side === 0) === (face > 0) ? 0 : 1], j = f.joint; const a = f.finger === 0 ? (j === 1 ? 0.5 : j === 2 ? 0.55 : 0.8) * c : (j === 1 ? 1.42 : j === 2 ? 1.7 : 1.05) * c + (1 - c) * (0.1 + 0.05 * f.finger); this.bones[f.i].quaternion.setFromAxisAngle(f.axis, a); }
    if (this.soft.length) this.swing(dt);
  }

  /** hair, pouches and coat tails keep moving when the body stops */
  private swing(dt: number) {
    const h = Math.min(dt, 1 / 30);
    for (const s of this.soft) {
      // everything needed is already known from the pose, so the skeleton does not have to be worked out an extra time
      const b = this.bones[s.i]; b.quaternion.identity(); q0.copy(this.qw[this.parent[s.i]]); this.place(s.i); this.qw[s.i].copy(q0); t0.copy(this.pw[s.i]).add(this.at); const goal = t1.copy(s.rest).applyQuaternion(q0).add(t0);
      if (s.fresh || dt <= 0 || s.tip.distanceToSquared(goal) > 0.6) { s.tip.copy(goal); s.vel.set(0, 0, 0); s.fresh = false; continue; }
      const k = 260 * s.k, c = 2 * Math.sqrt(k) * 0.34; t2.copy(goal).sub(s.tip).multiplyScalar(k).addScaledVector(s.vel, -c); s.vel.addScaledVector(t2, h); s.tip.addScaledVector(s.vel, h);
      t3.copy(s.tip).sub(t0).normalize(); t4.copy(goal).sub(t0).normalize(); const ang = t3.angleTo(t4); if (ang > 0.7) { t3.lerp(t4, 1 - 0.7 / ang).normalize(); } s.tip.copy(t0).addScaledVector(t3, s.len);
      q1.setFromUnitVectors(t4, t3); q2.copy(q0).invert().multiply(q1).multiply(q0); b.quaternion.copy(q2); this.qw[s.i].copy(q1).multiply(q0);
    }
  }
  settle() { for (const s of this.soft) s.fresh = true; }
}
const t0 = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), q0 = Q(), q1 = Q(), q2 = Q(); void limbFrame;
