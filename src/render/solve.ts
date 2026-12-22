import * as THREE from 'three';
import type { Pose } from './pose';
import { B, Body, NB, PARENT, carry } from './skeleton';

// Turns a hand-written Pose (where are the hands and feet, which way does the chest look) into bone turns.
// It works on an average body; the turns then fit any fighter.

const D = Math.PI / 180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const LEG = 0.76, ARM = 0.485, L1 = 0.4, L2 = 0.36, A1 = 0.25, A2 = 0.235;
const REST: [number, number, number][] = [[0, 0, 0], [0, 0.12, 0], [0, 0.27, 0], [0, 0.48, 0], [0, 0.58, 0.01], [0.03, 0.455, 0], [0.162, 0.43, 0], [0.412, 0.43, 0], [0.647, 0.43, 0], [-0.03, 0.455, 0], [-0.162, 0.43, 0], [-0.412, 0.43, 0], [-0.647, 0.43, 0], [0.1, 0, 0], [0.1, -L1, 0], [0.1, -LEG, 0], [0.1, -LEG - 0.06, 0.1], [-0.1, 0, 0], [-0.1, -L1, 0], [-0.1, -LEG, 0], [-0.1, -LEG - 0.06, 0.1]];
const rest = REST.map((r) => new THREE.Vector3(...r)), qw = Array.from({ length: NB }, Q), pw = Array.from({ length: NB }, V);
const X = new THREE.Vector3(1, 0, 0), Xn = new THREE.Vector3(-1, 0, 0), Yn = new THREE.Vector3(0, -1, 0), Z = new THREE.Vector3(0, 0, 1), Zn = new THREE.Vector3(0, 0, -1), Y = new THREE.Vector3(0, 1, 0);
const x = V(), y = V(), z = V(), a = V(), b = V(), t = V(), pole = V(), mid = V(), end = V(), m = new THREE.Matrix4(), q0 = Q(), q1 = Q(), q2 = Q();

/** facing the camera, upright → yaw toward the opponent, lean toward the opponent, tilt toward the camera */
export function orient(out: THREE.Quaternion, yaw: number, lean: number, tilt: number): THREE.Quaternion {
  const l = lean * D, s = tilt * D, w = yaw * D; y.set(Math.sin(l), Math.cos(l) * Math.cos(s), Math.sin(s)).normalize(); z.set(Math.sin(w), 0, Math.cos(w)); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-5) z.set(-y.y, y.x, 0); z.normalize(); x.crossVectors(y, z);
  return out.setFromRotationMatrix(m.makeBasis(x, y, z));
}
const place = (i: number) => { const p = PARENT[i]; pw[i].copy(rest[i]).sub(rest[p]).applyQuaternion(qw[p]).add(pw[p]); };
function limb(r: number, k: number, e: number, l1: number, l2: number, target: THREE.Vector3, d: THREE.Vector3, back: THREE.Vector3) {
  const S = pw[r]; a.copy(target).sub(S); let len = a.length(); if (len < 1e-4) { a.set(0, -1, 0); len = 1e-4; } a.divideScalar(len); const L = Math.min(Math.max(len, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.999), c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L);
  b.copy(pole).addScaledVector(a, -pole.dot(a)); if (b.lengthSq() < 1e-6) b.set(0.01, 0, 1).addScaledVector(a, -a.z); b.normalize();
  mid.copy(S).addScaledVector(a, l1 * c).addScaledVector(b, l1 * Math.sqrt(Math.max(0, 1 - c * c))); end.copy(S).addScaledVector(a, L); pw[k].copy(mid); pw[e].copy(end);
  carry(d, back, t.copy(mid).sub(S), b, qw[r]); carry(d, back, t.copy(end).sub(mid), b, qw[k]);
}

export function solve(p: Pose, out: Body): Body {
  pw[0].set(p.hx * LEG, p.hy * LEG, p.hz * LEG); orient(qw[0], p.hw, p.hl, p.ht); orient(qw[B.chest], p.cw, p.cl, p.ct); qw[B.spine].slerpQuaternions(qw[0], qw[B.chest], 0.5); orient(qw[B.head], p.nw, p.nl, p.nt); qw[B.neck].slerpQuaternions(qw[B.chest], qw[B.head], 0.5);
  qw[B.clavL].copy(qw[B.chest]); qw[B.clavR].copy(qw[B.chest]);
  // shoulders follow the hands a little: up when they go up, forward when they reach
  const shrug = (i: number, px: number, py: number, s: number) => { q0.setFromAxisAngle(Z, s * Math.max(0, py) * 0.36); q1.setFromAxisAngle(Y, -s * Math.max(0, px - 0.45) * 0.3); qw[i].multiply(q1).multiply(q0); };
  shrug(B.clavL, p.lx, p.ly, 1); shrug(B.clavR, p.rx, p.ry, -1);
  for (const i of [B.spine, B.chest, B.neck, B.head, B.clavL, B.clavR, B.armL, B.armR, B.thighL, B.thighR]) place(i);
  // a body that poses for the camera aims elbows, knees and toes at the camera; in a fighting stance they aim at the opponent
  const side = (w: number) => { const u = Math.max(0, Math.min(1, (w - 12) / 30)); return u * u * (3 - 2 * u); }, ua = side(Math.abs(p.cw)), ul = side(Math.abs(p.hw)), wa = (p.cw + (90 - p.cw) * ua) * D, sw = Math.sin(wa), cw = Math.cos(wa);
  const hand = (r: number, hx: number, hy: number, hz: number, fl: number, sg: number, d: THREE.Vector3) => { const f = fl * D; pole.set(-0.28 * sw - Math.sin(f) * sg * cw, -Math.cos(f), -0.28 * cw + Math.sin(f) * sg * sw); limb(r, r + 1, r + 2, A1, A2, end.set(hx * ARM, hy * ARM, hz * ARM).add(pw[r]).clone(), d, Zn); qw[r + 2].copy(qw[r + 1]); };
  hand(B.armL, p.lx, p.ly, p.lz, p.le, -1, X); hand(B.armR, p.rx, p.ry, p.rz, p.re, 1, Xn);
  const foot = (r: number, fx: number, fy: number, fz: number, kn: number, point: number, sg: number, yaw: number) => {
    const k = (ul * (90 - kn * sg) - (1 - ul) * 16 * sg) * D; pole.set(Math.sin(k), 0.15, Math.cos(k)); limb(r, r + 1, r + 2, L1, L2, end.set(fx * LEG, fy * LEG, fz * LEG).clone(), Yn, Z); orient(q0, yaw, 0, 0); const flat = Math.max(0, 1 - Math.max(0, fy) * 5); q1.setFromAxisAngle(X, (point || 0) * D).premultiply(qw[r + 1]); qw[r + 2].copy(q1).slerp(q0, flat); if (flat > 0.99 && point) qw[r + 2].multiply(q1.setFromAxisAngle(X, point * D)); qw[r + 3].copy(qw[r + 2]);
    if (flat > 0.99 && point > 0) qw[r + 3].copy(q0);   // heel up, toes stay down
  };
  foot(B.thighL, p.ax, p.ay, p.az, p.ak, p.ap, -1, 24 + 50 * ul); foot(B.thighR, p.bx, p.by, p.bz, p.bk, p.bp, 1, -24 + 64 * ul);
  // spin about the spine, flip about the hips
  const turned = p.flip !== 0 || p.spin % 360 !== 0; if (turned) { q0.setFromAxisAngle(Z, p.flip * D); q2.setFromAxisAngle(Y, p.spin * D); q0.multiply(q2); }
  const q = out.q; for (let i = 0; i < NB; i++) { if (turned) qw[i].premultiply(q0); q[i * 4] = qw[i].x; q[i * 4 + 1] = qw[i].y; q[i * 4 + 2] = qw[i].z; q[i * 4 + 3] = qw[i].w; }
  out.hip[0] = p.hx; out.hip[1] = p.hy + p.lift; out.hip[2] = p.hz; const L = pw[B.footL], R = pw[B.footR];
  if (turned) for (const f of [L, R]) f.sub(pw[0]).applyQuaternion(q0).add(pw[0]);
  out.foot[0] = L.x / LEG; out.foot[1] = L.y / LEG + p.lift; out.foot[2] = L.z / LEG; out.foot[3] = R.x / LEG; out.foot[4] = R.y / LEG + p.lift; out.foot[5] = R.z / LEG; out.grip[0] = out.grip[1] = 1; return out;
}
