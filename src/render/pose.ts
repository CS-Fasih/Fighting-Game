// A pose is written in "fighter space": x = toward the opponent, y = up, z = toward the camera.
// Limbs are named lead (l) and rear (r) instead of left/right, so one pose works on both sides of the
// screen without mirroring the painting. Lengths are in arm / leg lengths, angles in degrees, which is
// why the same pose fits a tiny DJ and a huge tram driver.

export interface Pose {
  /** hips: forward, height (1 = legs straight), toward camera; in leg lengths */
  hx: number; hy: number; hz: number;
  /** hips and chest: yaw 0 = facing the camera, 90 = facing the opponent; lean toward opponent; tilt toward camera */
  hw: number; hl: number; ht: number;
  cw: number; cl: number; ct: number;
  /** head, same angles */
  nw: number; nl: number; nt: number;
  /** hands relative to their own shoulder, in arm lengths, plus elbow flare (0 = elbow down, 90 = out) */
  lx: number; ly: number; lz: number; le: number;
  rx: number; ry: number; rz: number; re: number;
  /** ankles relative to the ground point under the fighter, in leg lengths, plus knee flare and toe point */
  ax: number; ay: number; az: number; ak: number; ap: number;
  bx: number; by: number; bz: number; bk: number; bp: number;
  /** whole body: spin about the vertical, flip about the hips (+ = falling backwards), lift in leg lengths */
  spin: number; flip: number; lift: number;
  /** cartoon exaggeration: size of lead/rear hand and lead/rear foot */
  sl: number; sr: number; sa: number; sb: number;
}

export type PosePart = Partial<Pose>;

/** Neutral orthodox stance. Everything else is described as a difference from this. */
export const BASE: Pose = {
  hx: 0, hy: 0.90, hz: 0,
  hw: 48, hl: 0, ht: 0,
  cw: 46, cl: 6, ct: 0,
  nw: 34, nl: 5, nt: 0,
  lx: 0.60, ly: -0.04, lz: 0.10, le: 34,
  rx: 0.50, ry: -0.10, rz: -0.02, re: 44,
  ax: 0.34, ay: 0, az: -0.10, ak: 10, ap: 0,
  bx: -0.36, by: 0, bz: 0.14, bk: 26, bp: 0,
  spin: 0, flip: 0, lift: 0,
  sl: 1, sr: 1, sa: 1, sb: 1,
};

export const POSE_KEYS = Object.keys(BASE) as (keyof Pose)[];

export function clonePose(p: Pose): Pose { return { ...p }; }

export function setPose(out: Pose, from: Pose, part?: PosePart): Pose {
  for (const k of POSE_KEYS) out[k] = part && part[k] !== undefined ? part[k]! : from[k];
  return out;
}

export function lerpPose(out: Pose, a: Pose, b: Pose, t: number): Pose {
  for (const k of POSE_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

export function addPose(out: Pose, d: PosePart, w = 1): Pose {
  for (const k in d) out[k as keyof Pose] += d[k as keyof Pose]! * w;
  return out;
}
