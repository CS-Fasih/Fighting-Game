import type { PosePart } from './pose';

// Every attack is described by three moments: wind-up (w), contact (c) and follow-through (f).
// The animator places them on the move's own frame data, so what you see is exactly what the engine checks.
// Elbow values: 0 down, 90 out, 200 pointing forward (elbow strikes), 300 up.

export interface Clip {
  w: PosePart; c: PosePart; f?: PosePart;
  /** open lead / rear hand */
  ol?: boolean; or?: boolean;
  /** extra moments as [fraction of the whole move, pose] */
  extra?: [number, PosePart][];
  /** keep the contact pose for the rest of the active time and a little longer (0..1 of the recovery) */
  hold?: number;
  /** which limb draws the motion trail */
  trail?: 'l' | 'r' | 'a' | 'b' | 'w' | '';
  /** running legs while travelling */
  run?: boolean;
}

export const CLIPS: Record<string, Clip> = {
  // ---- punches
  jab: { w: { cw: 58, lx: 0.38, ly: 0.06, hx: -0.02 }, c: { hw: 36, cw: 14, cl: 11, lx: 1, ly: 0.12, lz: 0.08, le: 55, rx: 0.42, ry: 0.02, hx: 0.12, ax: 0.44, sl: 1.18 }, trail: 'l' },
  cross: { w: { cw: 32, rx: 0.2, ry: 0.02, hx: -0.02 }, c: { hw: 78, cw: 102, cl: 14, nw: 58, rx: 1, ry: 0.12, rz: -0.12, re: 62, lx: 0.34, ly: 0, hx: 0.16, ax: 0.46, bp: 36, sr: 1.22 }, trail: 'r' },
  hook: { w: { cw: 22, hw: 34, lx: 0.24, ly: 0, lz: -0.5, le: 86 }, c: { hw: 66, cw: 88, cl: 7, lx: 0.66, ly: 0.12, lz: 0.42, le: 94, hx: 0.1, rx: 0.3, sl: 1.25 }, f: { cw: 100, lx: 0.42, lz: 0.66 }, trail: 'l' },
  rhook: { w: { cw: 18, rx: 0, ry: 0, rz: 0.6, re: 88 }, c: { hw: 84, cw: 112, cl: 10, nw: 56, rx: 0.78, ry: 0.12, rz: -0.32, re: 96, lx: 0.3, hx: 0.14, bp: 32, sr: 1.26 }, f: { cw: 128, rx: 0.5, rz: -0.66 }, trail: 'r' },
  upper: { w: { hy: 0.7, cw: 38, cl: 18, rx: 0.16, ry: -0.6, re: 5, hl: 6 }, c: { hy: 0.98, hw: 76, cw: 94, cl: -6, nl: -4, rx: 0.62, ry: 0.4, rz: -0.12, re: 8, lx: 0.26, ly: -0.1, hx: 0.16, bp: 34, sr: 1.28 }, f: { hy: 1.0, rx: 0.36, ry: 0.88, cl: -16, nl: -12, lift: 0.04 }, trail: 'r' },
  lupper: { w: { hy: 0.72, cw: 66, cl: 16, lx: 0.16, ly: -0.58 }, c: { hy: 0.97, cw: 26, cl: -6, lx: 0.62, ly: 0.4, le: 8, hx: 0.14, sl: 1.28 }, f: { hy: 1, lx: 0.36, ly: 0.88, cl: -14, nl: -12 }, trail: 'l' },
  dblup: { w: { hy: 0.64, cl: 30, lx: 0.3, ly: -0.68, rx: 0.3, ry: -0.68, cw: 66 }, c: { hy: 0.98, hw: 72, cw: 80, cl: -8, lx: 0.68, ly: 0.32, rx: 0.68, ry: 0.32, hx: 0.16, ax: 0.44, sl: 1.18, sr: 1.18 }, f: { hy: 1.02, lx: 0.4, ly: 0.9, rx: 0.4, ry: 0.9, cl: -20, nl: -16 }, trail: 'r' },
  elbow: { w: { cw: 26, rx: 0.1, ry: 0.1, rz: 0.4, re: 90 }, c: { hw: 82, cw: 106, cl: 15, nw: 58, rx: 0.14, ry: 0.12, rz: -0.42, re: 200, lx: 0.3, hx: 0.22, ax: 0.52, hy: 0.84, bp: 30 }, trail: 'r' },
  backfist: { w: { cw: 74, lx: 0.1, ly: 0.1, lz: 0.42, le: 92 }, c: { hw: 28, cw: 4, cl: 6, lx: 0.98, ly: 0.16, lz: -0.05, le: 85, hx: 0.12, rx: 0.2, ry: -0.1, sl: 1.24 }, f: { cw: -8, lx: 0.7, lz: -0.6 }, trail: 'l' },
  spinfist: { w: { spin: 175, hy: 0.86, lx: 0.3, ly: 0, rx: 0.2, ry: 0 }, c: { spin: 360, hw: 34, cw: 10, cl: 5, lx: 0.98, ly: 0.16, lz: 0, le: 82, hx: 0.12, sl: 1.26, ax: 0.42 }, f: { spin: 372, cw: 0, lx: 0.7, lz: -0.5 }, trail: 'l' },
  overhand: { w: { cw: 14, cl: -10, rx: -0.12, ry: 0.6, rz: 0.3, re: 95, hx: -0.05 }, c: { hw: 86, cw: 114, cl: 30, nw: 58, nl: 14, rx: 0.86, ry: -0.02, rz: -0.22, re: 98, hx: 0.2, hy: 0.8, ax: 0.52, bp: 42, sr: 1.3 }, f: { cl: 38, rx: 0.7, ry: -0.42 }, trail: 'r' },
  body: { w: { hy: 0.76, cw: 28, rx: 0.06, ry: -0.3, rz: 0.36, cl: 14 }, c: { hy: 0.7, hw: 82, cw: 106, cl: 24, nw: 58, rx: 0.9, ry: -0.28, rz: -0.22, re: 66, hx: 0.18, ax: 0.5, sr: 1.24, bp: 30 }, trail: 'r' },
  palm: { w: { cw: 30, rx: 0.12, ry: -0.05, hx: -0.04, hy: 0.86 }, c: { hw: 78, cw: 100, cl: 15, nw: 58, rx: 0.98, ry: 0.06, rz: -0.12, re: 50, lx: 0.24, ly: -0.14, hx: 0.18, ax: 0.5, bp: 34, sr: 1.2 }, or: true, trail: 'r' },
  dbl: { w: { cw: 72, cl: -8, lx: 0.16, ly: -0.12, rx: 0.16, ry: -0.12, hx: -0.07, hy: 0.8 }, c: { hw: 76, cw: 84, cl: 20, lx: 0.94, ly: 0.02, rx: 0.94, ry: 0.02, hx: 0.2, ax: 0.54, hy: 0.8, bp: 30, sl: 1.18, sr: 1.18 }, ol: true, or: true, trail: 'r', hold: 0.3 },
  slam2: { w: { cl: -24, lx: 0.12, ly: 0.92, rx: 0.12, ry: 0.92, cw: 70, hy: 1.0, lift: 0.04 }, c: { hy: 0.62, hl: 14, cl: 46, nl: 26, lx: 0.78, ly: -0.42, rx: 0.78, ry: -0.42, cw: 82, hw: 70, hx: 0.16, ax: 0.5, sl: 1.25, sr: 1.25 }, trail: 'r', hold: 0.25 },
  chop: { w: { cw: 18, cl: -13, rx: 0.02, ry: 0.96, re: 60 }, c: { hw: 78, cw: 98, cl: 28, nw: 60, rx: 0.88, ry: -0.1, re: 42, hx: 0.16, hy: 0.8, ax: 0.48, lx: 0.2, ly: -0.2, sr: 1.22 }, f: { rx: 0.7, ry: -0.5, cl: 34 }, trail: 'r' },
  lowjab: { w: { hy: 0.55, cl: 20, ax: 0.42, bx: -0.38, lx: 0.4, ly: -0.1 }, c: { hy: 0.53, hl: 8, cl: 25, cw: 14, lx: 1, ly: -0.04, ax: 0.48, bx: -0.42, hx: 0.1, sl: 1.15 }, trail: 'l' },
  gut: { w: { hy: 0.62, cw: 8, rx: -0.3, ry: -0.34, rz: 0.22, cl: 18, hx: -0.1 }, c: { hy: 0.68, hw: 90, cw: 116, cl: 30, nw: 58, rx: 1, ry: -0.24, re: 50, hx: 0.3, ax: 0.62, bx: -0.44, bp: 44, lx: 0.1, ly: -0.2, sr: 1.45 }, trail: 'r', hold: 0.35 },
  shoulder: { w: { cl: 4, hx: -0.07, hy: 0.8 }, c: { hw: 28, cw: 2, cl: 38, lx: 0.12, ly: -0.24, le: 62, rx: 0.3, ry: -0.1, hx: 0.24, hy: 0.76, ax: 0.54, bx: -0.48, bp: 42, nw: 46, nl: 18 }, run: true, hold: 0.2 },
  headbutt: { w: { cl: -28, nl: -26, lx: 0.4, ly: -0.05, rx: 0.4, ry: -0.05, hx: -0.07 }, c: { cl: 44, nl: 46, cw: 74, hw: 64, hx: 0.24, ax: 0.5, hy: 0.84, lx: 0.0, ly: -0.35, rx: 0.0, ry: -0.35, nw: 70 }, hold: 0.2 },
  superman: { w: { hy: 0.72, cw: 26, rx: 0, ry: 0.1, hx: -0.03 }, c: { lift: 0.16, hw: 84, cw: 112, cl: 28, nw: 58, rx: 1, ry: 0.04, ax: 0.18, ay: 0.32, ak: 20, ap: 20, bx: -0.7, by: 0.4, bp: 55, hx: 0.12, sr: 1.32 }, trail: 'r', run: true },
  belly: { w: { cl: -14, hl: -4, hx: -0.1, lx: 0, ly: -0.1, rx: 0, ry: -0.1, le: 80, re: 80 }, c: { hl: -16, cl: -24, nl: -8, hx: 0.32, hy: 0.84, ax: 0.52, lx: -0.36, ly: 0.12, lz: -0.42, rx: -0.36, ry: 0.12, rz: 0.42, le: 90, re: 90, cw: 72, hw: 70 }, ol: true, or: true, run: true, hold: 0.3 },
  lariat: { w: { cw: 6, rx: -0.6, ry: 0.12, rz: 0.62, re: 92 }, c: { hw: 84, cw: 104, cl: 12, nw: 58, rx: 0.86, ry: 0.12, rz: -0.34, re: 95, hx: 0.18, ax: 0.5, bp: 30, sr: 1.2 }, f: { cw: 142, rx: 0.2, rz: -0.96 }, trail: 'r', run: true },
  // ---- kicks
  front: { w: { hy: 0.95, hw: 70, cw: 60, bx: 0.26, by: 0.78, bk: 10, bp: 0, cl: -4 }, c: { hy: 0.98, hx: 0.08, hl: -14, cl: -18, nl: -4, hw: 82, cw: 60, bx: 1.14, by: 0.94, bz: -0.02, bp: -8, bk: 0, ax: 0.04, sb: 1.25, lx: 0.32, ly: -0.12, rx: 0.12, ry: -0.2 }, trail: 'b' },
  side: { w: { hw: 16, cw: 18, cl: -6, ax: 0.22, ay: 0.74, ak: 40, hy: 0.95 }, c: { hy: 0.99, hw: 2, hl: -26, cw: 8, cl: -30, nl: -6, ax: 1.18, ay: 1.0, az: 0, ak: 50, ap: -6, bx: -0.08, lx: 0.12, ly: -0.3, rx: 0.1, ry: 0.08, nw: 42, sa: 1.25 }, trail: 'a', hold: 0.15 },
  round: { w: { hw: 62, cw: 36, bx: 0, by: 0.62, bz: 0.4, bk: 62, hy: 0.95, cl: -6 }, c: { hw: 128, cw: 82, cl: -28, hl: -14, hy: 1, nl: -6, nw: 52, bx: 1.02, by: 1.5, bz: -0.05, bk: 72, bp: 52, ax: 0.06, ap: 14, lx: 0.24, ly: -0.2, rx: -0.24, ry: -0.36, rz: 0.4, sb: 1.25 }, f: { hw: 165, bx: 0.46, by: 1, bz: -0.66 }, trail: 'b' },
  mid: { w: { hw: 62, cw: 36, bx: 0, by: 0.5, bz: 0.4, bk: 62, hy: 0.94 }, c: { hw: 124, cw: 78, cl: -18, hl: -8, hy: 0.98, nw: 50, bx: 1.06, by: 1.06, bz: -0.05, bk: 72, bp: 48, ax: 0.05, lx: 0.26, ly: -0.16, rx: -0.2, ry: -0.36, rz: 0.36, sb: 1.22 }, f: { hw: 150, bx: 0.5, by: 0.7, bz: -0.5 }, trail: 'b' },
  low: { w: { hw: 60, cw: 36, bx: -0.2, by: 0.22, bz: 0.34, hy: 0.9 }, c: { hw: 114, cw: 72, cl: 4, bx: 0.98, by: 0.2, bz: -0.02, bk: 62, bp: 46, hy: 0.86, ax: 0.08, lx: 0.3, ly: -0.05, rx: -0.1, ry: -0.3, sb: 1.18 }, f: { hw: 135, bx: 0.5, bz: -0.4 }, trail: 'b' },
  sweep: { w: { hy: 0.52, spin: 130, cl: 20, bx: -0.1, by: 0.1 }, c: { hy: 0.46, spin: 360, hw: 100, cw: 64, cl: 16, bx: 1.12, by: 0.03, bz: 0, bp: 40, ax: -0.04, lx: 0.3, ly: -0.4, rx: -0.24, ry: -0.62, sb: 1.2 }, f: { spin: 420, bx: 0.7, bz: -0.5 }, trail: 'b' },
  axe: { w: { bx: 0.5, by: 1.72, cl: -26, hy: 1, hw: 82, hl: -8, bp: 0, bk: 0, ax: 0.02 }, c: { bx: 1.0, by: 0.7, cl: 8, hw: 88, cw: 66, bp: -4, hy: 0.93, ax: 0.04, bk: 0, sb: 1.25 }, f: { bx: 0.8, by: 0.1, cl: 14 }, trail: 'b' },
  hookk: { w: { hw: 10, cw: 20, ax: 0.5, ay: 1.0, az: -0.42, cl: -18, hy: 0.97 }, c: { hw: -8, cw: 6, hl: -20, cl: -30, ax: 1.04, ay: 1.44, az: 0.12, ak: 60, ap: 24, bx: -0.05, nw: 40, lx: 0.1, ly: -0.3, rx: -0.2, ry: 0, sa: 1.22 }, f: { ax: 0.6, ay: 1.1, az: 0.6 }, trail: 'a' },
  knee: { w: { hy: 0.9, hx: -0.02, lx: 0.7, ly: 0.1, rx: 0.6, ry: 0.1 }, c: { hy: 1, hx: 0.22, hl: -10, cl: -6, hw: 86, cw: 84, bx: 0.42, by: 0.56, bk: 0, bp: 50, ax: 0.04, ap: 22, lx: 0.4, ly: -0.25, rx: 0.3, ry: -0.3, lift: 0.04 }, trail: 'b' },
  flyknee: { w: { hy: 0.7, cl: 14, lx: 0.2, rx: 0.2 }, c: { lift: 0.32, hx: 0.12, hl: -6, cl: 6, hw: 86, cw: 92, bx: 0.5, by: 0.62, bk: 0, bp: 50, ax: -0.46, ay: 0.28, ap: 55, lx: 0.6, ly: 0.24, rx: 0.2, ry: -0.35 }, trail: 'b', run: true, hold: 0.1 },
  rise: { w: { hy: 0.68, cl: 14, bx: -0.3 }, c: { hy: 1, hw: 82, cw: 74, cl: -34, hl: -18, nl: -8, bx: 0.7, by: 1.66, bk: 0, bp: 30, ax: 0.02, ap: 30, lift: 0.06, lx: 0.1, ly: -0.3, rx: -0.2, ry: -0.3, sb: 1.28 }, trail: 'b' },
  drop: { w: { hy: 0.66, cl: 10, lx: 0.2, ly: 0.3, rx: 0.2, ry: 0.3 }, c: { flip: 78, lift: 0.1, hy: 1, hw: 66, cw: 66, cl: 0, ax: 0.05, ay: 0.02, az: -0.1, bx: 0.02, by: 0, bz: 0.12, ap: -10, bp: -10, lx: 0.1, ly: 0.6, rx: 0.1, ry: 0.6, nw: 60, nl: 14, sa: 1.25, sb: 1.25 }, extra: [[0.62, { flip: 88, lift: -0.72, hy: 0.98 }], [0.8, { flip: 60, lift: -0.55, hy: 0.7 }]], run: true, trail: 'b' },
  stomp: { w: { bx: 0.42, by: 0.9, cl: -10, hw: 80, hy: 0.96, bk: 0 }, c: { bx: 0.66, by: 0.02, hy: 0.76, hw: 86, cw: 80, cl: 20, hx: 0.18, ax: -0.06, bk: 0, lx: 0.3, ly: -0.2, rx: 0.1, ry: -0.3, sb: 1.25 }, hold: 0.2 },
  slide: { w: { hy: 0.5, cl: 14 }, c: { hy: 0.28, hl: -52, cl: -46, nl: -10, hw: 72, cw: 60, ax: 0.98, ay: 0.06, ap: -4, bx: 0.26, by: 0.02, bk: 40, lx: -0.1, ly: -0.3, rx: -0.45, ry: -0.72, hx: -0.12, sa: 1.2 }, hold: 0.45, trail: 'a' },
  cart: { w: { flip: -76, lx: 0.3, ly: 0.9, rx: 0.3, ry: 0.9, ax: 0.42, ay: 0.12, bx: -0.52, by: 0.2, cw: 40, hw: 30 }, c: { flip: -214, lx: 0.2, ly: 0.95, rx: 0.2, ry: 0.95, ax: 0.72, ay: 0.42, bx: -0.6, by: 0.24, ap: 36, bp: 36, cw: 30, hw: 24, sa: 1.2 }, f: { flip: -318, ax: 0.5, bx: -0.4 }, extra: [[0.86, { flip: -360 }]], trail: 'a', ol: true, or: true },
  flash: { w: { hy: 0.62, cl: 12 }, c: { flip: 92, ax: 0.1, ay: 0.02, bx: 0.46, by: 0.36, ap: 34, bp: 30, lx: -0.1, ly: 0.6, rx: -0.1, ry: 0.6, hy: 1, sa: 1.2 }, f: { flip: 235, hy: 0.9, ax: 0.2, ay: 0.4, bx: 0.1, by: 0.45 }, extra: [[0.74, { flip: 360, hy: 0.62, cl: 18 }]], trail: 'a' },
  spinK: { w: { spin: 160, hy: 0.9, ax: 0.1, ay: 0.4 }, c: { spin: 360, hy: 0.99, hw: 6, hl: -26, cl: -30, cw: 16, nw: 44, ax: 1.16, ay: 1.02, az: 0, ap: -6, ak: 50, bx: -0.07, lx: 0.1, ly: -0.3, rx: 0.1, ry: 0, sa: 1.26 }, trail: 'a', hold: 0.12 },
  tornado: { w: { spin: 170, lift: 0.1, hy: 0.84, ax: 0.1, ay: 0.3 }, c: { spin: 360, lift: 0.26, hw: 126, cw: 84, cl: -20, nw: 52, bx: 1.04, by: 1.36, bz: 0, bk: 62, bp: 50, ax: -0.1, ay: 0.24, ap: 40, lx: 0.2, ly: -0.1, rx: -0.3, ry: -0.3, rz: 0.4, sb: 1.26 }, f: { spin: 410, bx: 0.5, by: 0.9, bz: -0.6 }, trail: 'b' },
  flykick: { w: { hy: 0.68, cl: 12 }, c: { lift: 0.34, hw: 8, hl: -20, cw: 14, cl: -22, nw: 44, ax: 1.12, ay: 0.88, ap: -6, ak: 40, bx: 0.12, by: 0.48, bk: 20, bp: 30, lx: 0.2, ly: 0.18, rx: -0.34, ry: -0.1, sa: 1.28 }, trail: 'a', run: true, hold: 0.1 },
  // ---- mop, shovel, clock hand, big things held in both hands
  wT: { w: { cw: 30, lx: 0.34, ly: -0.1, rx: -0.3, ry: -0.16, hx: -0.06, cl: 2 }, c: { hw: 66, cw: 84, cl: 16, lx: 0.96, ly: 0.02, rx: 0.56, ry: -0.02, rz: -0.24, hx: 0.16, ax: 0.52, bp: 26 }, trail: 'w', hold: 0.15 },
  wH: { w: { cw: -4, hw: 22, lx: -0.1, ly: 0.2, lz: 0.62, rx: -0.5, ry: 0.16, rz: 0.52, re: 70, le: 60 }, c: { hw: 76, cw: 92, cl: 11, lx: 0.88, ly: 0.06, lz: 0.02, rx: 0.52, ry: -0.02, rz: -0.22, hx: 0.14, ax: 0.48 }, f: { cw: 132, lx: 0.44, lz: -0.74, rx: 0.3, rz: -0.66 }, trail: 'w' },
  wB: { w: { cw: 112, hw: 74, lx: 0.3, ly: 0.06, lz: -0.6, rx: 0.2, rz: -0.5 }, c: { hw: 44, cw: 36, cl: 9, lx: 0.92, ly: 0.08, lz: -0.08, rx: 0.46, ry: -0.05, rz: -0.05, hx: 0.1 }, f: { cw: 4, lx: 0.5, lz: 0.6 }, trail: 'w' },
  wV: { w: { cl: -15, lx: 0.12, ly: 0.96, rx: -0.15, ry: 0.62, cw: 52, hy: 0.98 }, c: { cl: 27, nl: 12, hy: 0.76, lx: 0.88, ly: -0.2, rx: 0.52, ry: -0.16, cw: 82, hw: 72, hx: 0.14, ax: 0.48 }, f: { ly: -0.48, ry: -0.32, cl: 32 }, trail: 'w' },
  wL: { w: { hy: 0.58, cw: 8, lx: 0.2, ly: -0.4, lz: 0.52, rx: -0.2, ry: -0.5, cl: 16 }, c: { hy: 0.53, cl: 24, cw: 80, hw: 64, lx: 0.86, ly: -0.5, rx: 0.46, ry: -0.42, ax: 0.48, bx: -0.44, hx: 0.06 }, f: { cw: 112, lz: -0.52, lx: 0.6 }, trail: 'w' },
  wU: { w: { hy: 0.6, cl: 26, cw: 48, lx: 0.4, ly: -0.8, rx: 0, ry: -0.6 }, c: { hy: 0.97, cl: -8, cw: 78, hw: 70, lx: 0.78, ly: 0.36, rx: 0.46, ry: 0, hx: 0.14 }, f: { hy: 1, cl: -18, nl: -12, lx: 0.34, ly: 0.92, rx: 0.2, ry: 0.5 }, trail: 'w' },
  vaultK: { w: { hy: 0.74, lx: 0.8, ly: -0.5, rx: 0.5, ry: -0.4, cl: 20 }, c: { lift: 0.34, flip: 34, ax: 1.0, ay: 0.62, bx: 0.74, by: 0.44, ap: -4, bp: -4, lx: -0.1, ly: -0.3, rx: -0.4, ry: -0.5, hw: 50, cw: 40, sa: 1.2, sb: 1.2 }, trail: 'a', run: true },
  // ---- in the air
  jp: { w: { cw: 34, rx: 0.1, ry: 0.3, ax: 0.2, ay: 0.4, bx: -0.2, by: 0.36, ap: 30, bp: 40 }, c: { cw: 100, hw: 74, cl: 26, rx: 0.9, ry: -0.36, re: 60, ax: 0.2, ay: 0.5, bx: -0.3, by: 0.4, ap: 30, bp: 50, sr: 1.2 }, trail: 'r', hold: 0.8 },
  jk: { w: { ax: 0.2, ay: 0.6, bx: -0.2, by: 0.4, hw: 40 }, c: { hw: 30, cw: 30, hl: -10, cl: -6, ax: 0.94, ay: 0.54, ap: 10, bx: -0.05, by: 0.55, bk: 20, bp: 30, sa: 1.25, lx: 0.2, ly: 0.1, rx: -0.2, ry: 0.1 }, trail: 'a', hold: 0.8 },
  jh: { w: { lx: 0.1, ly: 0.9, rx: 0.1, ry: 0.9, cl: -16, ax: 0.1, ay: 0.5, bx: -0.3, by: 0.4 }, c: { lx: 0.76, ly: -0.44, rx: 0.76, ry: -0.44, cl: 38, cw: 80, hw: 70, ax: 0.1, ay: 0.52, bx: -0.36, by: 0.46, ap: 30, bp: 50, sl: 1.2, sr: 1.2 }, trail: 'r', hold: 0.8 },
  jw: { w: { lx: 0.2, ly: 0.7, rx: -0.1, ry: 0.4, ax: 0.1, ay: 0.5, bx: -0.3, by: 0.4 }, c: { lx: 0.86, ly: -0.3, rx: 0.46, ry: -0.24, cl: 24, cw: 80, ax: 0.1, ay: 0.5, bx: -0.36, by: 0.46, ap: 30, bp: 50 }, trail: 'w', hold: 0.8 },
  jwV: { w: { lx: 0, ly: 0.98, rx: -0.3, ry: 0.7, cl: -20, ax: 0.1, ay: 0.5, bx: -0.3, by: 0.4 }, c: { lx: 0.8, ly: -0.46, rx: 0.46, ry: -0.4, cl: 34, cw: 82, ax: 0.1, ay: 0.5, bx: -0.36, by: 0.46, ap: 30, bp: 50 }, trail: 'w', hold: 0.8 },
  jknee: { w: { bx: 0, by: 0.6, hw: 70 }, c: { hw: 86, cw: 80, bx: 0.46, by: 0.6, bk: 0, bp: 50, ax: -0.4, ay: 0.3, ap: 55, lx: 0.4, ly: 0.2, rx: 0.2, ry: -0.3, cl: 6 }, trail: 'b', hold: 0.8 },
  splash: { w: { cl: -10, lx: 0, ly: 0.6, rx: 0, ry: 0.6 }, c: { flip: -72, lx: 0.5, ly: 0.62, lz: -0.5, rx: 0.5, ry: 0.62, rz: 0.5, le: 90, re: 90, ax: -0.14, ay: 0.12, bx: -0.3, by: 0.16, ap: 40, bp: 40, nl: -20 }, hold: 0.8, ol: true, or: true },
  // ---- powers
  cast: { w: { cw: 14, rx: -0.36, ry: 0.24, re: 92, cl: -9, hx: -0.06 }, c: { hw: 78, cw: 102, cl: 17, nw: 58, rx: 0.98, ry: 0.1, hx: 0.14, ax: 0.5, lx: 0.2, ly: -0.1, bp: 30, sr: 1.15 }, or: true, trail: 'r', hold: 0.35 },
  cast2: { w: { cw: 40, cl: -9, lx: 0.1, ly: -0.2, lz: 0.2, rx: 0, ry: -0.2, hx: -0.06, hy: 0.82 }, c: { hw: 74, cw: 80, cl: 16, lx: 0.94, ly: 0.06, rx: 0.94, ry: 0.06, hx: 0.14, ax: 0.5 }, ol: true, or: true, hold: 0.45, trail: 'r' },
  castU: { w: { hy: 0.78, cl: 14, rx: 0.2, ry: -0.5, lx: 0.2, ly: -0.3 }, c: { hy: 1, cl: -12, nl: -12, rx: 0.22, ry: 1, re: 40, lx: 0.3, ly: -0.26, cw: 56, hw: 52, sr: 1.15 }, or: true, hold: 0.5 },
  castD: { w: { rx: 0.2, ry: 0.86, cl: -9, hy: 0.96 }, c: { hy: 0.44, hl: 22, cl: 48, nl: 26, rx: 0.62, ry: -0.86, re: 30, lx: 0.2, ly: -0.2, ax: 0.46, bx: -0.42, cw: 78, hw: 66 }, or: true, hold: 0.5 },
  toss: { w: { cw: 12, rx: -0.56, ry: -0.2, re: 40, cl: -6, hx: -0.05 }, c: { hw: 74, cw: 98, cl: 13, nw: 56, rx: 0.8, ry: 0.42, hx: 0.12, ax: 0.48, lx: 0.2, ly: -0.1 }, or: true, trail: 'r', hold: 0.25 },
  place: { w: { hy: 0.74, cl: 12, lx: 0.4, ly: 0 }, c: { hy: 0.5, hl: 16, cl: 38, nl: 18, lx: 0.76, ly: -0.72, rx: 0.5, ry: -0.62, ax: 0.44, bx: -0.4 }, ol: true, or: true, hold: 0.3 },
  pose: { w: { hy: 0.72, cl: 28, nl: 24, lx: 0.24, ly: -0.3, rx: 0.24, ry: -0.3 }, c: { hy: 0.9, cl: -15, nl: -18, hw: 40, cw: 38, lx: -0.1, ly: -0.4, lz: -0.6, rx: -0.1, ry: -0.4, rz: 0.6, le: 75, re: 75, ax: 0.4, bx: -0.4 }, hold: 0.7 },
  parry: { w: { hy: 0.84 }, c: { hw: 28, cw: 16, cl: 2, lx: 0.58, ly: 0.26, lz: 0.16, le: 74, rx: 0.3, ry: -0.12, hy: 0.84, ax: 0.42, bx: -0.4 }, ol: true, hold: 0.8 },
  heal: { w: { hy: 0.7, cl: 10 }, c: { hy: 0.6, cl: 16, nl: 24, lx: 0.24, ly: -0.12, lz: 0.4, rx: 0.24, ry: -0.05, rz: -0.36, ax: 0.38, bx: -0.36 }, hold: 0.75, ol: true, or: true },
  drink: { w: { hy: 0.8, cl: 12, lx: 0.3, ly: -0.1, lz: 0.3, rx: 0.3, ry: -0.1, rz: -0.2 }, c: { hy: 0.92, cl: -17, nl: -30, cw: 36, hw: 42, lx: 0.3, ly: 0.34, lz: 0.36, rx: 0.3, ry: 0.34, rz: -0.24, le: 80, re: 80 }, hold: 0.7, ol: true, or: true },
  wok: { w: { hy: 0.84 }, c: { hy: 0.76, cl: 11, cw: 64, hw: 60, lx: 0.64, ly: 0.04, lz: 0.2, rx: 0.56, ry: -0.05, rz: -0.24, ax: 0.44, bx: -0.42 }, hold: 0.85 },
  lash: { w: { cw: 2, rx: -0.62, ry: 0.55, re: 92, cl: -11, hx: -0.05 }, c: { hw: 80, cw: 108, cl: 17, nw: 58, rx: 0.98, ry: 0.06, hx: 0.14, ax: 0.5, lx: 0.2, ly: -0.1, bp: 30, sr: 1.15 }, f: { cl: 8, rx: 0.4, ry: 0, hx: 0 }, trail: 'r', hold: 0.3 },
  hookcast: { w: { cw: -4, rx: -0.6, ry: 0.72, re: 95, cl: -14, hx: -0.07 }, c: { hw: 82, cw: 110, cl: 20, nw: 58, rx: 0.98, ry: 0.1, hx: 0.16, ax: 0.52, bp: 32 }, f: { cl: -16, hx: -0.08, rx: 0.3, ry: 0, lx: 0.4, ly: 0, cw: 60 }, trail: 'r', hold: 0.2 },
  horn: { w: { cl: -20, nl: -20, lx: 0.2, ly: 0.1, rx: 0.2, ry: 0.1, hy: 0.98 }, c: { cl: 22, nl: 16, hx: 0.12, lx: 0.4, ly: 0.3, lz: 0.42, rx: 0.4, ry: 0.3, rz: -0.3, le: 80, re: 80, hy: 0.82, cw: 66, ax: 0.46 }, hold: 0.55, ol: true, or: true },
  rush: { w: { cl: 12, hx: -0.08, hy: 0.76 }, c: { hw: 40, cw: 20, cl: 40, nl: 18, lx: 0.66, ly: -0.05, lz: 0.1, le: 110, rx: -0.42, ry: -0.3, hx: 0.24, hy: 0.76, ax: 0.52, bx: -0.52, bp: 44, sl: 1.3 }, run: true, trail: 'l', hold: 0.15 },
  stompS: { w: { bx: 0.3, by: 1.02, cl: -12, lx: 0.1, ly: 0.8, rx: 0.1, ry: 0.8, hy: 0.99 }, c: { bx: 0.34, by: 0, hy: 0.6, cl: 24, nl: 10, lx: 0.3, ly: -0.5, rx: 0.3, ry: -0.5, ax: -0.24, hx: 0.06, cw: 70, sb: 1.3 }, hold: 0.45 },
  stompJ: { w: { hy: 0.74, lx: 0.1, ly: 0.8, rx: 0.1, ry: 0.8, ax: 0.14, ay: 0.4, bx: -0.12, by: 0.36, cl: -10 }, c: { hy: 0.5, cl: 26, nl: 12, lx: 0.4, ly: -0.6, lz: -0.3, rx: 0.4, ry: -0.6, rz: 0.3, ax: 0.38, bx: -0.36, cw: 60 }, hold: 0.4 },
  vault: { w: { lx: 0.7, ly: -0.3, rx: 0.5, ry: -0.2, cl: 16, hy: 0.86 }, c: { cl: 30, lx: 0.86, ly: -0.3, rx: 0.5, ry: -0.2, cw: 82, ax: 0.2, ay: 0.3, bx: -0.3, by: 0.4 }, extra: [[0.3, { flip: -60, lx: 0.1, ly: -0.7, rx: -0.1, ry: -0.8, ax: -0.1, ay: 0.4, bx: -0.3, by: 0.5 }]], trail: 'w' },
  skate: { w: { hy: 0.7, cl: 20 }, c: { hy: 0.6, hl: 14, cl: 38, nl: 10, ax: 0.44, bx: -0.58, by: 0.14, bp: 40, lx: -0.3, ly: 0.12, lz: -0.3, rx: 0.5, ry: -0.2, cw: 70, hw: 60 }, hold: 0.4, trail: 'a' },
  tele: { w: { hy: 0.7, cl: 14, lx: 0.2, rx: 0.1, ry: 0.2 }, c: { hw: 80, cw: 104, cl: 15, nw: 58, rx: 1, ry: 0.1, hx: 0.16, ax: 0.48, bp: 34, sr: 1.24 }, trail: 'r' },
  dig: { w: { hy: 0.5, cl: 40, rx: 0.6, ry: -0.7, lx: 0.6, ly: -0.7 }, c: { hy: 1.02, lift: 0.12, cl: -10, nl: -10, lx: 0.7, ly: 0.5, rx: 0.5, ry: 0.6, cw: 70, hx: 0.1 }, f: { lx: 0.3, ly: 0.92, rx: 0.2, ry: 0.7 }, trail: 'w' },
  grab: { w: { lx: 0.36, ly: 0, rx: 0.16, ry: 0, hx: -0.03 }, c: { hx: 0.2, cl: 17, lx: 0.92, ly: 0.02, rx: 0.92, ry: 0.02, cw: 78, hw: 70, ax: 0.5 }, ol: true, or: true, hold: 0.2 },
  tuna: { w: { cw: -10, hw: 16, lx: -0.2, ly: 0.36, lz: 0.6, rx: -0.55, ry: 0.3, rz: 0.5, re: 70, le: 60, hy: 0.84, cl: -8 }, c: { hw: 78, cw: 96, cl: 16, lx: 0.88, ly: 0.02, rx: 0.56, ry: -0.05, rz: -0.22, hx: 0.18, ax: 0.52, hy: 0.82 }, f: { cw: 140, lx: 0.4, lz: -0.8, rx: 0.3, rz: -0.7, spin: 20 }, trail: 'w' },
  getupK: { w: { hy: 0.34, hl: -30, cl: -30, bx: 0.3, by: 0.5 }, c: { hy: 0.42, hl: -34, cl: -34, hw: 70, cw: 50, bx: 1.04, by: 0.6, bp: -4, ax: 0.1, lx: -0.2, ly: -0.6, rx: -0.4, ry: -0.7, sb: 1.25 }, trail: 'b' },
  super1: { w: { hy: 0.7, cl: 26, cw: 20, lx: 0.1, ly: -0.3, rx: -0.2, ry: -0.3, hx: -0.08 }, c: { hw: 84, cw: 110, cl: 28, rx: 1, ry: 0.06, hx: 0.26, ax: 0.6, bx: -0.46, bp: 44, sr: 1.4 }, run: true, trail: 'r', hold: 0.3 },
  super2: { w: { cl: -18, lx: 0.1, ly: 0.6, rx: 0.1, ry: 0.6, hy: 0.94 }, c: { hx: 0.22, cl: 24, lx: 0.94, ly: 0.02, rx: 0.94, ry: 0.02, cw: 84, hw: 74, ax: 0.56, hy: 0.8, sl: 1.25, sr: 1.25 }, run: true, trail: 'r', hold: 0.3, ol: true, or: true },
  super3: { w: { hy: 0.7, cl: 22, lx: 0.2, ly: -0.4, rx: 0.2, ry: -0.4 }, c: { hy: 0.98, cl: -12, nl: -10, lx: 0.5, ly: 0.7, rx: 0.5, ry: 0.8, cw: 60, hw: 56, hx: 0.06, sl: 1.15, sr: 1.15 }, hold: 0.5, ol: true, or: true },
};

/** One moment of a throw: attacker pose, then where the victim is (metres from the attacker, flip, spin) */
export interface ThrowKey { t: number; a: PosePart; dx: number; dy: number; flip: number; spin?: number; v?: PosePart; }
export const THROWS: Record<string, ThrowKey[]> = {
  slamT: [
    { t: 0, a: { lx: 0.8, ly: 0, rx: 0.8, ry: 0, cl: 14 }, dx: 0.62, dy: 0, flip: 0 },
    { t: 0.35, a: { hy: 0.96, cl: -14, lx: 0.4, ly: 0.8, rx: 0.4, ry: 0.8, nl: -14 }, dx: 0.25, dy: 1.05, flip: -80 },
    { t: 0.72, a: { hy: 1, cl: -20, lx: 0.3, ly: 0.92, rx: 0.3, ry: 0.92, nl: -18 }, dx: 0.12, dy: 1.2, flip: -90 },
    { t: 1, a: { hy: 0.6, cl: 46, nl: 26, lx: 0.8, ly: -0.6, rx: 0.8, ry: -0.6, ax: 0.5 }, dx: 0.78, dy: 0.12, flip: -96 },
  ],
  suplex: [
    { t: 0, a: { lx: 0.7, ly: -0.1, rx: 0.7, ry: -0.1, cl: 18, hy: 0.84 }, dx: 0.5, dy: 0, flip: 0 },
    { t: 0.45, a: { hy: 0.94, cl: -34, nl: -24, lx: 0.5, ly: 0.4, rx: 0.5, ry: 0.4 }, dx: 0.34, dy: 0.6, flip: 50 },
    { t: 0.8, a: { hy: 0.74, hl: -30, cl: -78, nl: -60, lx: 0.1, ly: 0.8, rx: 0.1, ry: 0.8, ax: 0.4, bx: 0.0 }, dx: -0.4, dy: 0.95, flip: 135 },
    { t: 1, a: { hy: 0.42, hl: -56, cl: -98, nl: -86, lx: 0, ly: 0.8, rx: 0, ry: 0.8, ax: 0.44, bx: 0.1 }, dx: -0.85, dy: 0.14, flip: 190 },
  ],
  hip: [
    { t: 0, a: { lx: 0.8, ly: 0, rx: 0.8, ry: 0, cl: 12 }, dx: 0.6, dy: 0, flip: 0 },
    { t: 0.4, a: { hy: 0.74, spin: 150, cl: 26, lx: 0.4, ly: 0.2, rx: 0.4, ry: 0.2 }, dx: 0.3, dy: 0.4, flip: -50 },
    { t: 0.72, a: { hy: 0.8, spin: 180, cl: 48, lx: 0.5, ly: -0.2, rx: 0.5, ry: -0.2 }, dx: 0.1, dy: 1.0, flip: -170 },
    { t: 1, a: { hy: 0.68, spin: 360, cl: 40, nl: 22, lx: 0.7, ly: -0.6, rx: 0.6, ry: -0.5, ax: 0.46 }, dx: 0.72, dy: 0.12, flip: -276 },
  ],
  kneeT: [
    { t: 0, a: { lx: 0.74, ly: 0.2, rx: 0.74, ry: 0.2, cl: 8 }, dx: 0.56, dy: 0, flip: 0 },
    { t: 0.26, a: { hy: 1, hx: 0.12, bx: 0.36, by: 0.6, bk: 0, bp: 50, lx: 0.56, ly: 0, rx: 0.56, ry: 0, cl: 4 }, dx: 0.52, dy: 0.1, flip: -22 },
    { t: 0.44, a: { hy: 0.9, lx: 0.7, ly: 0.15, rx: 0.7, ry: 0.15 }, dx: 0.58, dy: 0, flip: -12 },
    { t: 0.62, a: { hy: 1, hx: 0.12, bx: 0.36, by: 0.62, bk: 0, bp: 50, lx: 0.56, ly: 0, rx: 0.56, ry: 0, cl: 4 }, dx: 0.52, dy: 0.12, flip: -26 },
    { t: 0.8, a: { hy: 0.86, cw: 30, rx: 0.1, ry: 0.4, re: 95, lx: 0.6 }, dx: 0.6, dy: 0, flip: -10 },
    { t: 1, a: { hw: 84, cw: 108, cl: 20, rx: 0.4, ry: 0.1, rz: -0.3, re: 200, hx: 0.2, ax: 0.5 }, dx: 0.7, dy: 0.1, flip: 24 },
  ],
  spinT: [
    { t: 0, a: { lx: 0.8, ly: 0, rx: 0.8, ry: 0, cl: 12 }, dx: 0.6, dy: 0, flip: 0 },
    { t: 0.35, a: { hy: 0.8, spin: 120, cl: -6, lx: 0.8, ly: 0, rx: 0.8, ry: 0 }, dx: 0.2, dy: 0.3, flip: 30, spin: 120 },
    { t: 0.7, a: { hy: 0.84, spin: 360, cl: -12, lx: 0.85, ly: 0.05, rx: 0.85, ry: 0.05 }, dx: 0.6, dy: 0.45, flip: 60, spin: 360 },
    { t: 1, a: { hy: 0.86, spin: 540, cl: -8, cw: 80, lx: 0.95, ly: 0.1, rx: 0.95, ry: 0.1 }, dx: -0.7, dy: 0.4, flip: 80, spin: 540 },
  ],
  chokeT: [
    { t: 0, a: { rx: 0.9, ry: 0.1, cw: 90, hw: 74, cl: 12, lx: 0.3 }, dx: 0.62, dy: 0, flip: 0 },
    { t: 0.28, a: { hy: 1, rx: 0.86, ry: 0.52, cw: 92, hw: 76, cl: -4, lx: -0.1, ly: -0.3 }, dx: 0.62, dy: 0.42, flip: 8 },
    { t: 0.66, a: { hy: 1, rx: 0.84, ry: 0.56, cw: 92, hw: 76, cl: -8, lx: -0.1, ly: -0.3, nl: -8 }, dx: 0.6, dy: 0.46, flip: 12 },
    { t: 0.8, a: { hy: 1, rx: 0.4, ry: 0.95, cw: 70, cl: -20, lx: 0.4, ly: 0.8 }, dx: 0.3, dy: 1.0, flip: 40 },
    { t: 1, a: { hy: 0.56, cl: 48, nl: 26, rx: 0.8, ry: -0.7, cw: 96, hw: 80, lx: 0.3, ly: -0.2, ax: 0.54 }, dx: 0.82, dy: 0.1, flip: 92 },
  ],
  tossT: [
    { t: 0, a: { lx: 0.8, ly: 0, rx: 0.8, ry: 0, cl: 12 }, dx: 0.6, dy: 0, flip: 0 },
    { t: 0.4, a: { hy: 0.8, spin: 100, cl: 8, lx: 0.7, ly: -0.1, rx: 0.7, ry: -0.1 }, dx: 0.2, dy: 0.1, flip: -14, spin: 90 },
    { t: 0.75, a: { hy: 0.78, spin: 170, cw: 20, cl: -6, lx: 0.2, ly: -0.1, rx: -0.2, ry: 0 }, dx: -0.5, dy: 0.1, flip: -20, spin: 180 },
    { t: 1, a: { hy: 0.86, spin: 180, hw: 84, cw: 112, cl: 26, rx: 1, ry: 0.1, hx: 0.16, ax: 0.5, lx: 0.2 }, dx: -0.95, dy: 0.2, flip: -40, spin: 180 },
  ],
};
