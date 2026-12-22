import type { PosePart } from './pose';

// How each fighter carries themselves when they are not hitting anyone.

export interface Look {
  stance: PosePart;
  /** bounce height, bounce speed, sway */
  bounce: number; tempo: number; sway: number;
  /** open hands in stance */
  ol?: boolean; or?: boolean;
  /** tool held all the time (both hands) or only during certain moves */
  tool?: string; tools?: Record<string, string>;
  intro: PosePart[]; win: PosePart[];
  /** recorded loop whose small movements bring the stance to life; recorded celebration after a win */
  idle?: string; winMotion?: string;
  trail: number;
}

const ARMS: PosePart = { lx: -0.36, ly: -0.34, lz: 0.36, le: 62, rx: 0.34, ry: -0.28, rz: 0.46, re: 62 };       // crossed arms, body toward the camera
const HIPS_: PosePart = { lx: 0.1, ly: -0.6, lz: 0.05, le: 100, rx: -0.1, ry: -0.6, rz: 0.05, re: 100 };       // hands on hips
const LH: PosePart = { lx: 0.1, ly: -0.6, lz: 0.05, le: 100 }, DOWN_L: PosePart = { lx: 0.12, ly: -0.94, lz: 0.08, le: 30 }, DOWN_R: PosePart = { rx: -0.12, ry: -0.94, rz: 0.08, re: 30 };
const FEET = (w = 0.15): PosePart => ({ ax: w, az: 0.03, bx: -w, bz: -0.03, ak: 14, bk: -10 });

export const LOOKS: Record<string, Look> = {
  joule: { stance: {}, bounce: 0.018, tempo: 1.25, sway: 1, trail: 0xff7a2b,
    intro: [{ hw: 14, cw: 10, nw: 8, hy: 0.985, ...HIPS_, ...FEET(0.17) }, { hw: 30, cw: 24, nw: 16, hy: 0.93, rx: -0.12, ry: 0.72, rz: 0.24, re: 75, lx: 0.5, ly: 0.02, lz: 0.3 }],
    win: [{ hw: 14, cw: 8, nw: 4, hy: 0.985, ...LH, rx: -0.06, ry: 0.97, rz: 0.12, re: 60, ...FEET(0.18) }], winMotion: 'flex' },
  broth: { stance: { hy: 0.84, ax: 0.42, bx: -0.42, lx: 0.56, ly: -0.16, rx: 0.42, ry: -0.2, le: 46, re: 52, cl: 2 }, bounce: 0.014, tempo: 0.8, sway: 1.6, ol: true, or: true, trail: 0xffb02e, tools: { wok: 'wok', drink: 'bowl' },
    intro: [{ hw: 6, cw: 4, nw: 4, hy: 0.97, lx: -0.12, ly: -0.52, lz: 0.6, le: 80, rx: 0.12, ry: -0.52, rz: 0.6, re: 80, ...FEET(0.24) }, { hw: 10, cw: 8, nw: 8, hy: 0.88, cl: -8, lx: 0.62, ly: 0.4, lz: 0.06, le: 95, rx: -0.62, ry: 0.4, rz: 0.06, re: 95, ...FEET(0.36) }],
    win: [{ hw: 6, cw: 4, nw: 0, cl: -12, nl: -10, hy: 0.94, lx: -0.12, ly: -0.5, lz: 0.62, le: 80, rx: 0.12, ry: -0.5, rz: 0.62, re: 80, ...FEET(0.26) }], winMotion: 'laugh2' },
  terminus: { stance: { hy: 0.92, ax: 0.36, bx: -0.38, lx: 0.6, ly: 0.02, lz: -0.2, le: 60, rx: 0.5, ry: -0.02, rz: 0.24, re: 66, cl: 10 }, bounce: 0.01, tempo: 0.7, sway: 1.2, ol: true, or: true, trail: 0x6fa0ff, tools: { horn: 'horn' },
    intro: [{ hw: 10, cw: 6, nw: 4, hy: 1, rx: -0.02, ry: 0.6, rz: 0.2, re: 115, ...DOWN_L, ...FEET(0.1) }, { hw: 18, cw: 14, nw: 14, hy: 0.985, ...ARMS, ...FEET(0.2) }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 0.99, ...ARMS, nl: -6, ...FEET(0.2) }] },
  stat: { stance: { hy: 0.95, ax: 0.26, bx: -0.34, lx: 0.56, ly: 0.12, rx: 0.42, ry: 0.12, le: 36, re: 42, cl: 3, by: 0.02 }, bounce: 0.03, tempo: 1.7, sway: 0.8, trail: 0xc8ff2e, tools: { dbl: 'paddles' },
    intro: [{ hw: 18, cw: 16, nw: 14, hy: 0.96, lx: -0.1, ly: -0.2, lz: 0.56, le: 60, rx: 0.12, ry: -0.24, rz: 0.52, re: 60, nl: 20, ...FEET(0.18) }, { hw: 40, cw: 40, nw: 30, hy: 0.9 }],
    win: [{ hw: 16, cw: 12, nw: 6, hy: 0.985, ...LH, rx: 0.02, ry: 0.02, rz: 0.86, re: 40, ...FEET(0.17) }], winMotion: 'wave' },
  suds: { stance: { hy: 0.88, cw: 58, hw: 54, lx: 0.62, ly: -0.02, lz: 0, rx: 0.1, ry: -0.34, rz: -0.1, re: 60, cl: 9, nl: 8 }, bounce: 0.016, tempo: 1, sway: 1, tool: 'mop', trail: 0x7fd0ff,
    intro: [{ hw: 20, cw: 20, nw: 12, hy: 0.93, cl: 10, nl: 8, lx: -0.18, ly: 0.1, lz: 0.62, le: 70, rx: 0.16, ry: -0.5, rz: 0.52, re: 50, ...FEET(0.2) }, { hw: 40, cw: 40, nw: 24, hy: 0.92, lx: 0.3, ly: 0.4, rx: 0.2, ry: -0.3 }],
    win: [{ hw: 14, cw: 14, nw: 8, hy: 0.97, lx: -0.05, ly: 0.52, lz: 0.42, le: 70, rx: 0.1, ry: -0.24, rz: 0.5, re: 50, cl: 2, ...FEET(0.18) }] },
  velvet: { stance: { hy: 0.95, ax: 0.32, bx: -0.34, lx: 0.52, ly: -0.12, rx: 0.36, ry: -0.06, cl: 3, le: 26, re: 30 }, bounce: 0.012, tempo: 0.85, sway: 1.1, trail: 0xff5470,
    intro: [{ hw: 6, cw: 2, nw: 0, hy: 1, lx: -0.3, ly: -0.74, lz: 0.32, le: 60, rx: 0.3, ry: -0.74, rz: 0.36, re: 60, nl: 4, ...FEET(0.17) }, { hw: 24, cw: 18, nw: 12, hy: 0.99, rx: 0.06, ry: 0.06, rz: 0.88, re: 30, ...DOWN_L, ...FEET(0.2) }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 1, lx: -0.2, ly: -0.24, lz: 0.5, le: 70, rx: 0.12, ry: -0.3, rz: 0.46, re: 60, nl: 8, ...FEET(0.17) }], winMotion: 'shrug' },
  sameday: { stance: { hy: 0.82, ax: 0.42, bx: -0.44, cw: 40, hw: 40, lx: 0.5, ly: -0.1, rx: 0.3, ry: 0.12, rz: 0.1, le: 60, re: 80, cl: 10 }, bounce: 0.04, tempo: 1.9, sway: 3.4, trail: 0x36f0ea,
    intro: [{ hw: 6, cw: 4, nw: 0, hy: 0.97, ...LH, rx: -0.2, ry: 0.92, rz: 0.12, re: 70, ...FEET(0.16) }, { hw: 34, cw: 28, nw: 10, hy: 0.84 }],
    win: [{ hw: 6, cw: 2, nw: -4, hy: 0.97, ...LH, rx: 0.06, ry: 0.5, rz: 0.36, re: 100, nt: 9, ...FEET(0.17) }], winMotion: 'twistdance' },
  lullaby: { stance: { hy: 0.9, ax: 0.28, bx: -0.3, lx: 0.5, ly: -0.2, rx: 0.34, ry: -0.16, cl: 4, nl: 10, le: 40, re: 50 }, bounce: 0.036, tempo: 1.875, sway: 2.2, trail: 0xb58bff,
    intro: [{ hw: 12, cw: 8, nw: 4, hy: 0.965, nl: 20, cl: 8, lx: 0.12, ly: -0.8, lz: 0.16, le: 80, rx: -0.12, ry: -0.8, rz: 0.16, re: 80, ...FEET(0.13) }, { hw: 26, cw: 18, nw: 10, hy: 0.94, rx: 0.1, ry: 0.42, rz: 0.12, re: 105, lx: 0.1, ly: -0.24, lz: 0.62, le: 50, ...FEET(0.2) }],
    win: [{ hw: 8, cw: 6, nw: 4, hy: 0.95, rx: -0.12, ry: 0.94, rz: 0.12, re: 70, lx: -0.04, ly: 0.42, lz: 0.12, le: 105, ...FEET(0.18) }], winMotion: 'twistdance' },
  brine: { stance: { hy: 0.86, ax: 0.38, bx: -0.38, lx: 0.52, ly: -0.12, lz: -0.08, rx: 0.4, ry: -0.18, rz: 0.12, cl: 14, le: 50, re: 58 }, bounce: 0.014, tempo: 0.95, sway: 1.5, trail: 0x8fe6ff, tools: { tuna: 'tuna' },
    intro: [{ hw: 8, cw: 4, nw: 4, hy: 0.985, ...HIPS_, cl: -4, ...FEET(0.21) }, { hw: 26, cw: 22, nw: 16, hy: 0.9, lx: 0.34, ly: -0.2, lz: 0.52, le: 60, rx: -0.2, ry: -0.24, rz: 0.56, re: 60, ...FEET(0.3) }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 0.985, ...ARMS, cl: -5, ...FEET(0.22) }], winMotion: 'laugh1' },
  latch: { stance: { hy: 0.94, hw: 24, cw: 18, nw: 34, ax: 0.36, bx: -0.32, lx: 0.7, ly: -0.1, lz: 0, le: 30, rx: -0.2, ry: -0.36, rz: 0.1, re: 70, cl: 2 }, bounce: 0.02, tempo: 1.2, sway: 1.2, trail: 0xffd75e, tools: { wT: 'key', super1: 'key' },
    intro: [{ hw: 12, cw: 6, nw: 6, hy: 0.99, rx: 0.02, ry: 0.06, rz: 0.52, re: 60, ...DOWN_L, ax: 0.1, bx: -0.18, ak: 10, bk: -10 }, { hw: 24, cw: 16, nw: 18, hy: 0.96, lx: 0.5, ly: 0.12, lz: 0.4, le: 60, rx: -0.2, ry: -0.52, rz: -0.2, re: 60, ...FEET(0.22) }],
    win: [{ hw: 12, cw: 4, nw: 4, hy: 0.99, ...LH, rx: -0.1, ry: 0.54, rz: 0.26, re: 115, ax: 0.06, bx: -0.2, ak: 10, bk: -12 }], winMotion: 'bow' },
  bramble: { stance: { hy: 0.94, ax: 0.32, bx: -0.32, cl: 0, lx: 0.66, ly: 0, lz: 0.06, rx: 0.42, ry: -0.2, rz: 0, le: 30, re: 36 }, bounce: 0.012, tempo: 0.9, sway: 1.4, ol: true, or: true, trail: 0x9be36a,
    intro: [{ hw: 10, cw: 6, nw: 6, hy: 0.99, lx: -0.22, ly: -0.28, lz: 0.52, le: 50, rx: 0.2, ry: -0.22, rz: 0.52, re: 50, nl: 12, ...FEET(0.13) }, { hw: 24, cw: 18, nw: 12, hy: 0.965, rx: -0.02, ry: -0.06, rz: 0.84, re: 30, ...LH, ...FEET(0.2) }],
    win: [{ hw: 10, cw: 6, nw: 6, hy: 0.99, rx: 0.3, ry: -0.2, rz: 0.4, re: 60, ...DOWN_L, nl: 6, ...FEET(0.14) }], winMotion: 'wave' },
  dirtnap: { stance: { hy: 0.9, cw: 50, hw: 48, lx: 0.5, ly: -0.12, rx: 0.02, ry: -0.4, rz: -0.06, re: 60, cl: 13, nl: 14 }, bounce: 0.012, tempo: 0.85, sway: 1, tool: 'shovel', trail: 0x9dffb4,
    intro: [{ hw: 16, cw: 10, nw: 8, hy: 0.94, cl: 8, nl: 12, lx: 0.24, ly: 0.36, rx: -0.1, ry: -0.2, ax: 0.14, bx: -0.16 }, { hw: 34, cw: 30, nw: 20, hy: 0.92, lx: 0.4, ly: 0.1, rx: 0, ry: -0.4 }],
    win: [{ hw: 10, cw: 8, nw: 0, hy: 0.95, cl: 6, nl: 10, nt: 6, lx: 0.34, ly: 0.16, rx: 0.3, ry: -0.56, ax: 0.1, bx: -0.18 }] },
  curfew: { stance: { hy: 0.98, hw: 34, cw: 30, nw: 28, ax: 0.24, bx: -0.24, lx: 0.5, ly: -0.1, lz: 0.1, le: 34, rx: -0.3, ry: -0.5, rz: 0.06, re: 60, cl: -2, nl: 6 }, bounce: 0.008, tempo: 0.6, sway: 0.6, trail: 0xffe28a, tools: { wT: 'clockhand', wH: 'clockhand', super2: 'clockhand' },
    intro: [{ hw: 6, cw: 2, nw: 0, hy: 1, lx: -0.12, ly: -0.24, lz: 0.48, le: 60, rx: 0.02, ry: -0.7, rz: -0.3, re: 70, nl: 22, ...FEET(0.11) }, { hw: 14, cw: 10, nw: 6, hy: 1, nl: 2, lx: 0.4, ly: -0.16, lz: 0.5, le: 40, rx: 0.02, ry: -0.7, rz: -0.3, re: 70, ...FEET(0.14) }],
    win: [{ hw: 6, cw: 2, nw: 2, hy: 1, rx: -0.42, ry: -0.06, rz: 0.52, re: 50, lx: 0.02, ly: -0.7, lz: -0.3, le: 70, nl: 6, ...FEET(0.12) }], winMotion: 'laugh1' },
};
