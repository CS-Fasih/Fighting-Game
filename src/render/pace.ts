import type { Quality } from './device';

// How sharp the picture is. The game draws the real pixels of the screen, so the fighters are never stretched up from a
// small picture. Only if a phone cannot keep up, and only if it really helps, a few pixels are saved.

/** most rows of pixels worth drawing, and the fewest that still look clear */
const ROWS: Record<Quality, [number, number]> = { high: [1200, 720], medium: [1000, 660], low: [800, 580] };
/** pixels drawn per point of the page, for a screen that is h points high with `dpr` real pixels per point */
export const sharpness = (q: Quality, h: number, dpr: number) => Math.min(dpr, Math.max(ROWS[q][0] / h, LEAST[q]));
const LEAST: Record<Quality, number> = { high: 1.75, medium: 1.4, low: 1 };

const LESS = 0.9, WINDOW = 45, SLOW = 0.0215;
/** Watches the frame rate of a fight. Fewer pixels only help when the graphics chip is the narrow place; if they do not, the sharp picture comes back. */
export class Pace {
  /** share of the pixels that a measurement before the fight has allowed, see tune() in gameView.ts */
  full = 1; floor = 0; private less = 1; private times: number[] = []; private skip = 30; private late = 0; private before = 0; private useless = false;
  get scale() { return Math.max(this.floor, this.full * this.less); }
  /** another level, screen or place: look again. What was learned about the phone stays */
  rest() { this.times.length = 0; this.skip = 30; this.late = 0; this.before = 0; }
  /** full: the pixel ratio without savings, h: height of the page in points */
  limit(q: Quality, h: number, full: number) { this.floor = Math.min(1, ROWS[q][1] / (h * full)); }
  /** one more picture took dt seconds. 'size': the picture has a new size, 'heavy': fewer pixels do not help any further */
  frame(dt: number): 'size' | 'heavy' | null {
    if (this.skip > 0) { this.skip--; return null; } this.times.push(dt); if (this.times.length < WINDOW) return null;
    // single long pauses come from loading, not from drawing
    const l = this.times.sort((a, b) => a - b).slice(0, Math.floor(WINDOW * 0.8)), t = l.reduce((a, b) => a + b, 0) / l.length; this.times = [];
    if (this.before) { const gain = this.before / t; this.before = 0; if (gain < 1.06) { this.less /= LESS; this.useless = true; this.skip = 20; return 'size'; } }
    if (t <= SLOW) { this.late = 0; return null; } if (++this.late < 2) return null; this.late = 0; if (this.useless || this.scale <= this.floor) return 'heavy';
    this.before = t; this.less *= LESS; this.skip = 20; return 'size';
  }
}
