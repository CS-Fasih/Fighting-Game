import * as THREE from 'three';
import type { Pose } from './pose';

const D2R = Math.PI / 180;
const V = () => new THREE.Vector3();

export interface ModelMeta {
  id: string; verts: number; tris: number; scale: number;
  layout: Record<string, { offset: number; count: number; type: string }>;
  bones: string[]; parent: number[];
  joints: Record<string, [number, number, number]>;
  footLen: number;
  hand: string;
}

interface Limb { root: number; mid: number; end: number; l1: number; l2: number; d1: THREE.Vector3; d2: THREE.Vector3; }

/** Poses the skeleton. Limbs are solved from hand / foot targets, so fists and boots land where they should. */
export class Rig {
  readonly bones: THREE.Bone[] = [];
  readonly skeleton: THREE.Skeleton;
  readonly root = new THREE.Group();
  readonly armLen: number; readonly legLen: number; readonly hipH: number; readonly height: number; readonly ankleH: number;
  headScale = 1.1;
  private idx: Record<string, number> = {};
  private rest: THREE.Vector3[];
  private limb: Record<'armR' | 'armL' | 'legR' | 'legL', Limb>;
  private qw: THREE.Quaternion[];
  private pw: THREE.Vector3[];
  private t = { a: V(), b: V(), c: V(), d: V(), e: V(), f: V(), g: V(), h: V(), x: V(), y: V(), z: V(), m: new THREE.Matrix4(), n: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), rq: new THREE.Quaternion() };

  constructor(readonly meta: ModelMeta) {
    const J = (n: string) => new THREE.Vector3(...meta.joints[n]);
    this.rest = meta.bones.map((n) => J(n));
    meta.bones.forEach((n, i) => {
      const b = new THREE.Bone(); b.name = n; this.idx[n] = i; this.bones.push(b);
      const p = meta.parent[i];
      b.position.copy(this.rest[i]); if (p >= 0) { b.position.sub(this.rest[p]); this.bones[p].add(b); } else this.root.add(b);
    });
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    const mk = (a: string, b: string, c: string): Limb => {
      const A = J(a), Bq = J(b), C = J(c);
      return { root: this.idx[a], mid: this.idx[b], end: this.idx[c], l1: A.distanceTo(Bq), l2: Bq.distanceTo(C), d1: Bq.clone().sub(A).normalize(), d2: C.clone().sub(Bq).normalize() };
    };
    this.limb = { armR: mk('armR', 'foreR', 'handR'), armL: mk('armL', 'foreL', 'handL'), legR: mk('thighR', 'shinR', 'footR'), legL: mk('thighL', 'shinL', 'footL') };
    this.armLen = this.limb.armR.l1 + this.limb.armR.l2;
    this.legLen = this.limb.legR.l1 + this.limb.legR.l2;
    this.ankleH = this.rest[this.idx.footR].y;
    this.hipH = this.rest[0].y; this.height = J('top').y;
    this.qw = meta.bones.map(() => new THREE.Quaternion());
    this.pw = meta.bones.map(() => V());
  }

  index(name: string): number { return this.idx[name]; }
  /** world position of a joint after the last apply() */
  jointPos(name: string, out: THREE.Vector3): THREE.Vector3 { return out.setFromMatrixPosition(this.bones[this.idx[name]].matrixWorld); }

  /** rotation taking rest (facing +z, up +y) to: yaw toward opponent, lean toward opponent, tilt toward camera */
  private orient(out: THREE.Quaternion, f: number, yaw: number, lean: number, tilt: number) {
    const { x, y, z, m } = this.t;
    const l = lean * D2R, s = tilt * D2R, w = yaw * D2R;
    y.set(Math.sin(l) * f, Math.cos(l) * Math.cos(s), Math.sin(s)).normalize();
    z.set(Math.sin(w) * f, 0, Math.cos(w));
    z.addScaledVector(y, -z.dot(y));
    if (z.lengthSq() < 1e-5) z.set(-y.y * f, y.x, 0);
    z.normalize(); x.crossVectors(y, z);
    return out.setFromRotationMatrix(m.makeBasis(x, y, z));
  }

  /** place a child joint from its parent's world transform */
  private place(i: number) {
    const p = this.meta.parent[i];
    this.pw[i].copy(this.rest[i]).sub(this.rest[p]).applyQuaternion(this.qw[p]).add(this.pw[p]);
  }

  private solve(L: Limb, target: THREE.Vector3, pole: THREE.Vector3, restPole: THREE.Vector3) {
    const { a, b, c, d, e, m, n, q } = this.t;
    const S = this.pw[L.root];
    a.copy(target).sub(S);
    let len = a.length(); if (len < 1e-4) { a.set(0, -1, 0); len = 1e-4; }
    a.divideScalar(len);
    const D = Math.min(Math.max(len, Math.abs(L.l1 - L.l2) + 0.01), (L.l1 + L.l2) * 0.9985);
    const cosA = (L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D);
    const along = L.l1 * cosA, off = L.l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA));
    b.copy(pole).addScaledVector(a, -pole.dot(a));
    if (b.lengthSq() < 1e-6) b.set(0.01, 0, 1).addScaledVector(a, -a.z);
    b.normalize();
    const mid = this.pw[L.mid].copy(S).addScaledVector(a, along).addScaledVector(b, off);
    const end = this.pw[L.end].copy(S).addScaledVector(a, D);
    // hinge axis is shared by both bones, so the forearm follows the elbow and never twists off
    const frame = (dir: THREE.Vector3, pl: THREE.Vector3, o: THREE.Matrix4) => {
      c.copy(dir).normalize(); d.copy(pl).addScaledVector(c, -pl.dot(c)).normalize(); e.crossVectors(c, d);
      return o.makeBasis(c, d, e);
    };
    frame(L.d1, restPole, n).transpose();
    frame(this.t.f.copy(mid).sub(S), b, m).multiply(n);
    this.qw[L.root].setFromRotationMatrix(m);
    frame(L.d2, restPole, n).transpose();
    frame(this.t.f.copy(end).sub(mid), b, m).multiply(n);
    this.qw[L.mid].setFromRotationMatrix(m);
    void q;
  }

  /** f = +1 when the opponent is to the right, -1 when to the left */
  apply(p: Pose, f: 1 | -1) {
    const { qw, pw, idx, t } = this;
    const leg = this.legLen, arm = this.armLen;
    const lead = f > 0 ? 'L' : 'R', rear = f > 0 ? 'R' : 'L';
    const extra = this.hipH - leg - this.ankleH; // hip centre above the hip joints
    pw[0].set(p.hx * leg * f, this.ankleH + p.hy * leg + extra, p.hz * leg);
    this.orient(qw[0], f, p.hw, p.hl, p.ht);
    const ci = idx.chest, si = idx.spine, ni = idx.neck, hi = idx.head;
    this.orient(qw[ci], f, p.cw, p.cl, p.ct);
    qw[si].slerpQuaternions(qw[0], qw[ci], 0.5);
    this.place(si); this.place(ci); this.place(ni);
    this.orient(qw[hi], f, p.nw, p.nl, p.nt);
    qw[ni].slerpQuaternions(qw[ci], qw[hi], 0.5);
    this.place(hi);

    const restElbow = t.g.set(0, -0.35, -1), restKnee = t.h.set(0, 0, 1);
    const hand = (side: string, x: number, y: number, z: number, flare: number, sg: number) => {
      const L = this.limb[('arm' + side) as 'armR']; this.place(L.root);
      const tg = t.rq as unknown as THREE.Vector3; void tg;
      const target = V0.set(x * arm * f, y * arm, z * arm).add(pw[L.root]);
      const fl = flare * D2R;
      const pole = V1.set(-0.28 * f, -Math.cos(fl), Math.sin(fl) * sg);
      this.solve(L, target, pole, restElbow);
      qw[L.end].copy(qw[L.mid]);
    };
    hand(lead, p.lx, p.ly, p.lz, p.le, -1);
    hand(rear, p.rx, p.ry, p.rz, p.re, 1);

    const foot = (side: string, x: number, y: number, z: number, knee: number, point: number, sg: number, yaw: number) => {
      const L = this.limb[('leg' + side) as 'legR']; this.place(L.root);
      const target = V0.set(x * leg * f, this.ankleH + y * leg, z * leg);
      const kn = knee * D2R;
      const pole = V1.set(Math.cos(kn) * f, 0.15, Math.sin(kn) * sg);
      this.solve(L, target, pole, restKnee);
      // planted feet stay flat; lifted feet follow the shin, pointed by "point" degrees
      this.orient(t.q, f, yaw, 0, 0);
      const flat = Math.max(0, 1 - Math.max(0, y) * 5);
      t.q2.setFromAxisAngle(V2.set(1, 0, 0), (point || 0) * D2R).premultiply(qw[L.mid]);
      qw[L.end].copy(t.q2).slerp(t.q, flat);
      if (flat > 0.99 && point) qw[L.end].multiply(t.q2.setFromAxisAngle(V2.set(1, 0, 0), point * D2R));
    };
    foot(lead, p.ax, p.ay, p.az, p.ak, p.ap, -1, 74);
    foot(rear, p.bx, p.by, p.bz, p.bk, p.bp, 1, 40);

    // whole-body spin and flip about the hips
    const hips = this.root;
    const pivotY = pw[0].y;
    t.q.setFromAxisAngle(V2.set(0, 0, 1), p.flip * D2R * f);
    t.q2.setFromAxisAngle(V2.set(0, 1, 0), p.spin * D2R * f);
    t.q.multiply(t.q2);
    hips.quaternion.copy(t.q);
    V0.set(pw[0].x, pivotY, pw[0].z);
    V1.copy(V0).applyQuaternion(t.q);
    hips.position.set(V0.x - V1.x, V0.y - V1.y + p.lift * leg, V0.z - V1.z);

    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i], par = this.meta.parent[i];
      if (par < 0) { b.position.copy(pw[0]); b.quaternion.copy(qw[0]); }
      else b.quaternion.copy(t.q.copy(qw[par]).invert()).multiply(qw[i]);
    }
    const sc = (n: string, s: number) => this.bones[idx[n]].scale.setScalar(s);
    sc('head', this.headScale); sc('hand' + lead, p.sl); sc('hand' + rear, p.sr); sc('foot' + lead, p.sa); sc('foot' + rear, p.sb);
  }
}

const V0 = V(), V1 = V(), V2 = V();
