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

const ARMS: PosePart = { lx: 0.32, ly: -0.16, lz: 0.62, le: 40, rx: 0.34, ry: -0.12, rz: -0.6, re: 40 };       // crossed arms
const HIPS_: PosePart = { lx: -0.04, ly: -0.62, lz: -0.3, le: 88, rx: -0.04, ry: -0.62, rz: 0.3, re: 88 };       // hands on hips

export const LOOKS: Record<string, Look> = {
  joule: { stance: {}, bounce: 0.018, tempo: 1.25, sway: 1, trail: 0xff7a2b,
    intro: [{ hw: 10, cw: 8, nw: 8, hy: 0.98, ...HIPS_, ax: 0.14, bx: -0.14 }, { hw: 30, cw: 24, nw: 20, hy: 0.94, rx: 0.3, ry: 0.7, re: 80, lx: 0.4, ly: 0.1 }],
    win: [{ hw: 14, cw: 10, nw: 6, hy: 0.98, rx: 0.1, ry: 0.98, re: 60, lx: -0.04, ly: -0.62, lz: -0.3, le: 88, ax: 0.18, bx: -0.18 }] },
  broth: { stance: { hy: 0.84, ax: 0.42, bx: -0.42, lx: 0.56, ly: -0.16, rx: 0.42, ry: -0.2, le: 46, re: 52, cl: 2 }, bounce: 0.014, tempo: 0.8, sway: 1.6, ol: true, or: true, trail: 0xffb02e, tools: { wok: 'wok', drink: 'bowl' },
    intro: [{ hw: 0, cw: 0, nw: 0, hy: 0.97, lx: 0.1, ly: -0.5, lz: 0.5, rx: 0.1, ry: -0.5, rz: 0.4, ax: 0.2, bx: -0.2 }, { hw: 10, cw: 10, nw: 10, hy: 0.86, cl: -10, lx: -0.1, ly: 0.3, lz: -0.7, le: 90, rx: -0.1, ry: 0.3, rz: 0.7, re: 90, ax: 0.42, bx: -0.42 }],
    win: [{ hw: 6, cw: 4, nw: 0, cl: -12, nl: -10, hy: 0.94, lx: 0.1, ly: -0.55, lz: 0.55, le: 60, rx: 0.1, ry: -0.5, rz: 0.55, re: 60, ax: 0.24, bx: -0.24 }] },
  terminus: { stance: { hy: 0.92, ax: 0.36, bx: -0.38, lx: 0.6, ly: 0.02, lz: -0.2, le: 60, rx: 0.5, ry: -0.02, rz: 0.24, re: 66, cl: 10 }, bounce: 0.01, tempo: 0.7, sway: 1.2, ol: true, or: true, trail: 0x6fa0ff, tools: { horn: 'horn' },
    intro: [{ hw: 10, cw: 6, nw: 4, hy: 1, rx: 0.12, ry: 0.42, rz: -0.36, re: 95, lx: 0, ly: -0.9, ax: 0.1, bx: -0.1 }, { hw: 20, cw: 16, nw: 20, hy: 0.98, ...ARMS, ax: 0.2, bx: -0.2 }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 1, ...ARMS, nl: -6, ax: 0.18, bx: -0.18 }] },
  stat: { stance: { hy: 0.95, ax: 0.26, bx: -0.34, lx: 0.56, ly: 0.12, rx: 0.42, ry: 0.12, le: 36, re: 42, cl: 3, by: 0.02 }, bounce: 0.03, tempo: 1.7, sway: 0.8, trail: 0xc8ff2e, tools: { dbl: 'paddles' },
    intro: [{ hw: 20, cw: 20, nw: 30, hy: 0.95, lx: 0.3, ly: -0.1, lz: 0.45, rx: 0.3, ry: -0.08, rz: -0.4, nl: 22, ax: 0.18, bx: -0.18 }, { hw: 40, cw: 40, nw: 34, hy: 0.9 }],
    win: [{ hw: 16, cw: 14, nw: 10, hy: 0.98, rx: 0.7, ry: 0.2, re: 40, lx: -0.04, ly: -0.62, lz: -0.3, le: 88, ax: 0.16, bx: -0.16 }] },
  suds: { stance: { hy: 0.88, cw: 58, hw: 54, lx: 0.62, ly: -0.02, lz: 0, rx: 0.1, ry: -0.34, rz: -0.1, re: 60, cl: 9, nl: 8 }, bounce: 0.016, tempo: 1, sway: 1, tool: 'mop', trail: 0x7fd0ff,
    intro: [{ hw: 20, cw: 24, nw: 16, hy: 0.86, cl: 22, nl: 14, lx: 0.5, ly: -0.2, rx: 0.4, ry: -0.7, ax: 0.2, bx: -0.2 }, { hw: 40, cw: 40, nw: 24, hy: 0.92, lx: 0.3, ly: 0.4, rx: 0.2, ry: -0.3 }],
    win: [{ hw: 14, cw: 14, nw: 10, hy: 0.97, lx: 0.3, ly: 0.2, rx: 0.3, ry: -0.6, cl: 6, ax: 0.16, bx: -0.16 }] },
  velvet: { stance: { hy: 0.95, ax: 0.32, bx: -0.34, lx: 0.52, ly: -0.12, rx: 0.36, ry: -0.06, cl: 3, le: 26, re: 30 }, bounce: 0.012, tempo: 0.85, sway: 1.1, trail: 0xff5470,
    intro: [{ hw: 6, cw: 2, nw: 0, hy: 1, lx: 0.16, ly: -0.72, lz: 0.42, rx: 0.16, ry: -0.72, rz: -0.36, ax: 0.14, bx: -0.14 }, { hw: 30, cw: 26, nw: 16, hy: 0.99, rx: 0.66, ry: 0.16, re: 20, lx: 0.1, ly: -0.8, ax: 0.2, bx: -0.2 }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 1, lx: 0.2, ly: -0.2, lz: 0.5, le: 50, rx: 0.16, ry: 0.02, rz: -0.5, re: 60, nl: 6, ax: 0.14, bx: -0.14 }] },
  sameday: { stance: { hy: 0.82, ax: 0.42, bx: -0.44, cw: 40, hw: 40, lx: 0.5, ly: -0.1, rx: 0.3, ry: 0.12, rz: 0.1, le: 60, re: 80, cl: 10 }, bounce: 0.04, tempo: 1.9, sway: 3.4, trail: 0x36f0ea,
    intro: [{ hw: 0, cw: 0, nw: 0, hy: 0.96, rx: 0.1, ry: 0.98, re: 80, lx: -0.04, ly: -0.62, lz: -0.3, le: 88, ax: 0.14, bx: -0.14 }, { hw: 30, cw: 26, nw: 10, hy: 0.84 }],
    win: [{ hw: 4, cw: 0, nw: -6, hy: 0.96, rx: 0.3, ry: 0.56, rz: -0.2, re: 95, lx: -0.04, ly: -0.62, lz: -0.3, le: 88, ax: 0.2, ay: 0, bx: -0.1, nt: 10 }] },
  lullaby: { stance: { hy: 0.9, ax: 0.28, bx: -0.3, lx: 0.5, ly: -0.2, rx: 0.34, ry: -0.16, cl: 4, nl: 10, le: 40, re: 50 }, bounce: 0.036, tempo: 1.875, sway: 2.2, trail: 0xb58bff,
    intro: [{ hw: 10, cw: 8, nw: 6, hy: 0.94, nl: 26, lx: 0, ly: -0.95, rx: 0, ry: -0.95, cl: 10, ax: 0.12, bx: -0.12 }, { hw: 26, cw: 20, nw: 14, rx: 0.12, ry: 0.4, rz: -0.12, re: 95, lx: 0.4, ly: -0.1, hy: 0.92 }],
    win: [{ hw: 8, cw: 6, nw: 4, hy: 0.94, rx: 0.1, ry: 0.96, re: 70, lx: 0.12, ly: 0.36, lz: 0.2, le: 95, ax: 0.18, bx: -0.18 }] },
  brine: { stance: { hy: 0.86, ax: 0.38, bx: -0.38, lx: 0.52, ly: -0.12, lz: -0.08, rx: 0.4, ry: -0.18, rz: 0.12, cl: 14, le: 50, re: 58 }, bounce: 0.014, tempo: 0.95, sway: 1.5, trail: 0x8fe6ff, tools: { tuna: 'tuna' },
    intro: [{ hw: 8, cw: 4, nw: 4, hy: 0.98, ...HIPS_, cl: -4, ax: 0.2, bx: -0.2 }, { hw: 30, cw: 30, nw: 20, hy: 0.88, lx: 0.4, ly: -0.1, lz: 0.3, rx: 0.4, ry: -0.05, rz: -0.3 }],
    win: [{ hw: 8, cw: 4, nw: 4, hy: 0.98, ...ARMS, cl: -6, ax: 0.22, bx: -0.22 }] },
  latch: { stance: { hy: 0.94, hw: 24, cw: 18, nw: 34, ax: 0.36, bx: -0.32, lx: 0.7, ly: -0.1, lz: 0, le: 30, rx: -0.2, ry: -0.36, rz: 0.1, re: 70, cl: 2 }, bounce: 0.02, tempo: 1.2, sway: 1.2, trail: 0xffd75e, tools: { wT: 'key', super1: 'key' },
    intro: [{ hw: 6, cw: 0, nw: 6, hy: 0.99, rx: 0.3, ry: 0.2, re: 95, lx: 0, ly: -0.9, ax: 0.06, bx: -0.16 }, { hw: 20, cw: 14, nw: 20, hy: 0.96, lx: 0.5, ly: 0.2, le: 60, rx: -0.2, ry: -0.4 }],
    win: [{ hw: 10, cw: 4, nw: 4, hy: 0.99, rx: 0.26, ry: 0.34, rz: -0.1, re: 95, lx: -0.04, ly: -0.62, lz: -0.3, le: 88, ax: 0.04, bx: -0.2 }] },
  bramble: { stance: { hy: 0.94, ax: 0.32, bx: -0.32, cl: 0, lx: 0.66, ly: 0, lz: 0.06, rx: 0.42, ry: -0.2, rz: 0, le: 30, re: 36 }, bounce: 0.012, tempo: 0.9, sway: 1.4, ol: true, or: true, trail: 0x9be36a,
    intro: [{ hw: 8, cw: 4, nw: 6, hy: 0.99, lx: 0.3, ly: -0.1, lz: 0.42, rx: 0.3, ry: -0.06, rz: -0.36, nl: 14, ax: 0.1, bx: -0.12 }, { hw: 30, cw: 26, nw: 18, hy: 0.96, rx: 0.5, ry: 0.3, re: 70 }],
    win: [{ hw: 8, cw: 6, nw: 6, hy: 0.99, rx: 0.3, ry: 0.26, rz: -0.1, re: 80, lx: 0.1, ly: -0.7, nl: 6, ax: 0.1, bx: -0.14 }] },
  dirtnap: { stance: { hy: 0.9, cw: 50, hw: 48, lx: 0.5, ly: -0.12, rx: 0.02, ry: -0.4, rz: -0.06, re: 60, cl: 13, nl: 14 }, bounce: 0.012, tempo: 0.85, sway: 1, tool: 'shovel', trail: 0x9dffb4,
    intro: [{ hw: 16, cw: 10, nw: 8, hy: 0.94, cl: 8, nl: 12, lx: 0.24, ly: 0.36, rx: -0.1, ry: -0.2, ax: 0.14, bx: -0.16 }, { hw: 34, cw: 30, nw: 20, hy: 0.92, lx: 0.4, ly: 0.1, rx: 0, ry: -0.4 }],
    win: [{ hw: 10, cw: 8, nw: 0, hy: 0.95, cl: 6, nl: 10, nt: 6, lx: 0.34, ly: 0.16, rx: 0.3, ry: -0.56, ax: 0.1, bx: -0.18 }] },
  curfew: { stance: { hy: 0.98, hw: 34, cw: 30, nw: 28, ax: 0.24, bx: -0.24, lx: 0.5, ly: -0.1, lz: 0.1, le: 34, rx: -0.3, ry: -0.5, rz: 0.06, re: 60, cl: -2, nl: 6 }, bounce: 0.008, tempo: 0.6, sway: 0.6, trail: 0xffe28a, tools: { wT: 'clockhand', wH: 'clockhand', super2: 'clockhand' },
    intro: [{ hw: 2, cw: 0, nw: 0, hy: 1, lx: 0.28, ly: -0.2, lz: 0.2, le: 60, rx: -0.2, ry: -0.6, nl: 24, ax: 0.08, bx: -0.08 }, { hw: 12, cw: 8, nw: 6, hy: 1, nl: 2, lx: 0.4, ly: 0, rx: -0.3, ry: -0.5, ax: 0.1, bx: -0.1 }],
    win: [{ hw: 4, cw: 2, nw: 2, hy: 1, rx: 0.36, ry: 0.1, rz: -0.1, re: 70, lx: -0.1, ly: -0.66, lz: -0.2, le: 60, nl: 8, ax: 0.08, bx: -0.1 }] },
};
