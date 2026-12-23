import { describe, expect, it } from 'vitest';
import { Pace, sharpness } from '../src/render/pace';

/** plays some seconds on a phone that needs time(scale) seconds for a picture */
function run(time: (scale: number, i: number) => number, seconds = 40, h = 360, dpr = 2) {
  const p = new Pace(), full = sharpness('low', h, dpr); p.limit('low', h, full); let t = 0, heavy = 0, lowest = 1, i = 0, sizes = 0;
  while (t < seconds) { const dt = time(p.scale, i++); t += dt; const r = p.frame(dt); if (r === 'heavy') heavy++; if (r === 'size') sizes++; lowest = Math.min(lowest, p.scale); }
  return { end: p.scale, rows: Math.round(h * full * p.scale), lowest: Math.round(h * full * lowest), heavy, sizes };
}

describe('sharp picture', () => {
  it('draws every real pixel of a small phone screen, even on the weakest level', () => { for (const q of ['low', 'medium', 'high'] as const) expect(360 * sharpness(q, 360, 2)).toBe(720); });
  it('draws at least 800 rows on larger screens', () => { for (const q of ['low', 'medium', 'high'] as const) expect(Math.round(411 * sharpness(q, 411, 2.625))).toBeGreaterThanOrEqual(800); expect(Math.round(411 * sharpness('high', 411, 2.625))).toBeGreaterThan(1070); });
  it('a phone that keeps up stays sharp', () => { const r = run(() => 1 / 60); expect(r.rows).toBe(720); expect(r.sizes).toBe(0); });
  it('long pauses while something loads do not cost sharpness', () => { const r = run((_, i) => (i % 9 === 0 ? 0.09 : 1 / 60)); expect(r.rows).toBe(720); expect(r.sizes).toBe(0); });
  it('when fewer pixels do not help, the sharp picture comes back for good', () => { const r = run(() => 1 / 30, 120); expect(r.rows).toBe(720); expect(r.lowest).toBe(648); expect(r.sizes).toBe(2); expect(r.heavy).toBeGreaterThan(0); });
  it('when they do help, some are saved, but never so many that it looks blurred', () => { const r = run((s) => 0.012 + 0.03 * s * s, 60); expect(r.rows).toBeGreaterThanOrEqual(580); expect(r.rows).toBeLessThan(590); expect(r.lowest).toBeGreaterThanOrEqual(580); });
  it('saves no more than it needs', () => { const r = run((s) => 0.022 * s * s + 0.001, 60); expect(r.rows).toBe(648); });
});
