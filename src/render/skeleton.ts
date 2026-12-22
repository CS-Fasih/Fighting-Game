import * as THREE from 'three';

// A body pose is stored bone by bone as a turn away from one shared T-pose (facing the camera, arms out),
// so one recorded motion fits every fighter, thin or huge. Poses are written for a fighter whose opponent
// stands at +x and whose left side leads. Facing the other way is a mirror image, so the chest always
// opens toward the camera.

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR'] as const;
export type BoneName = (typeof BONES)[number];
export const NB = BONES.length;
export const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;
export const MIRROR = [0, 1, 2, 3, 4, 9, 10, 11, 12, 5, 6, 7, 8, 17, 18, 19, 20, 13, 14, 15, 16];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];

/** One moment of a whole body. */
export class Body {
  /** hips: toward the opponent, height above the ankles' ground line, toward the camera; in leg lengths */
  readonly hip = new Float32Array([0, 0.95, 0]);
  /** turn of every bone away from the T-pose, xyzw */
  readonly q = new Float32Array(NB * 4);
  /** ankle spots [lead x,y,z, rear x,y,z] in leg lengths, and how firmly each foot keeps its spot */
  readonly foot = new Float32Array(6);
  readonly grip = new Float32Array([1, 1]);
  /** hands: 0 open … 1 fist, lead and rear */
  readonly fist = new Float32Array([1, 1]);
  constructor() { for (let i = 0; i < NB; i++) this.q[i * 4 + 3] = 1; }

  copy(o: Body): this { this.hip.set(o.hip); this.q.set(o.q); this.foot.set(o.foot); this.grip.set(o.grip); this.fist.set(o.fist); return this; }

  /** this = a → b */
  mix(a: Body, b: Body, t: number): this {
    if (t <= 0) return this.copy(a); if (t >= 1) return this.copy(b);
    const u = 1 - t;
    for (let i = 0; i < 3; i++) this.hip[i] = a.hip[i] * u + b.hip[i] * t;
    for (let i = 0; i < 6; i++) this.foot[i] = a.foot[i] * u + b.foot[i] * t;
    for (let i = 0; i < 2; i++) { this.grip[i] = a.grip[i] * u + b.grip[i] * t; this.fist[i] = a.fist[i] * u + b.fist[i] * t; }
    for (let i = 0; i < NB * 4; i += 4) mixQ(this.q, a.q, b.q, i, i, i, t);
    return this;
  }
  /** blend only some bones toward b */
  mixPart(b: Body, t: number, bones: readonly number[]): this {
    if (t > 0) for (const k of bones) mixQ(this.q, this.q, b.q, k * 4, k * 4, k * 4, Math.min(1, t));
    return this;
  }
  /** turn one bone (and optionally the ones that hang on it) by a rotation in fighter space */
  turn(bones: readonly number[], x: number, y: number, z: number): this {
    const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-5) return this;
    const s = Math.sin(l / 2) / l, ax = x * s, ay = y * s, az = z * s, aw = Math.cos(l / 2), q = this.q;
    for (const k of bones) {
      const i = k * 4, bx = q[i], by = q[i + 1], bz = q[i + 2], bw = q[i + 3];
      q[i] = aw * bx + ax * bw + ay * bz - az * by; q[i + 1] = aw * by - ax * bz + ay * bw + az * bx; q[i + 2] = aw * bz + ax * by - ay * bx + az * bw; q[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
    }
    return this;
  }
}

/** normalised lerp of two quaternions living in arrays */
export function mixQ(o: Float32Array, a: ArrayLike<number>, b: ArrayLike<number>, oi: number, ai: number, bi: number, t: number) {
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], u = 1 - t, v = d < 0 ? -t : t;
  const x = a[ai] * u + b[bi] * v, y = a[ai + 1] * u + b[bi + 1] * v, z = a[ai + 2] * u + b[bi + 2] * v, w = a[ai + 3] * u + b[bi + 3] * v;
  const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[oi] = x * n; o[oi + 1] = y * n; o[oi + 2] = z * n; o[oi + 3] = w * n;
}

export const TORSO = [B.hips, B.spine, B.chest, B.neck, B.head, B.clavL, B.armL, B.foreL, B.handL, B.clavR, B.armR, B.foreR, B.handR];
export const UPPER = [B.spine, B.chest, B.neck, B.head, B.clavL, B.armL, B.foreL, B.handL, B.clavR, B.armR, B.foreR, B.handR];
export const HEAD = [B.neck, B.head];
export const ARM_LEAD = [B.clavL, B.armL, B.foreL, B.handL];
export const ARM_REAR = [B.clavR, B.armR, B.foreR, B.handR];
export const LEG_LEAD = [B.thighL, B.shinL, B.footL, B.toeL];
export const LEG_REAR = [B.thighR, B.shinR, B.footR, B.toeR];
export const ALL = BONES.map((_, i) => i);

/** Frame whose x runs along a limb and whose y points where the joint bends out to. */
const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3();
export function limbFrame(dir: THREE.Vector3, pole: THREE.Vector3, out: THREE.Matrix4): THREE.Matrix4 {
  c0.copy(dir).normalize(); c1.copy(pole).addScaledVector(c0, -pole.dot(c0));
  if (c1.lengthSq() < 1e-8) c1.set(c0.y, -c0.x, 0.01).addScaledVector(c0, -(c0.y * c0.x - c0.x * c0.y + 0.01 * c0.z));
  c1.normalize(); c2.crossVectors(c0, c1); return out.makeBasis(c0, c1, c2);
}
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
/** rotation that carries (dirA, poleA) onto (dirB, poleB) */
export function carry(dirA: THREE.Vector3, poleA: THREE.Vector3, dirB: THREE.Vector3, poleB: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  limbFrame(dirA, poleA, m0).transpose(); limbFrame(dirB, poleB, m1).multiply(m0); return out.setFromRotationMatrix(m1);
}
