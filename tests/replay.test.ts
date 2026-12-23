import { describe, expect, it } from 'vitest';
import { Replay } from '../src/game/replay';
import { copyMatch, createMatch, step } from '../src/sim/engine';
import { Ph, type GameEvent, type MatchCfg } from '../src/sim/types';

const cfg: MatchCfg = { chars: [0, -1, 1, -1], owner: [0, 0, 2, 2], ai: [6, 0, 4, 0], rounds: 1, time: 60, rule: 'one', stage: 0, seed: 11 };
function fight(every = 1) { const m = createMatch(cfg), r = new Replay(cfg); let pack: GameEvent[] = [], ko = -1; for (let i = 0; i < 9000 && m.ph !== Ph.RoundEnd; i++) { step(m, [0, 0, 0, 0]); pack.push(...m.ev.map((e) => ({ ...e }))); if (m.ev.some((e) => e.t === 'ko')) ko = m.f; if (i % every === every - 1) { r.record(m, pack); pack = []; } } return { m, r, ko }; }

describe('knockout replay', () => {
  it('shows the last blow again, slower than it happened, and ends by itself', () => {
    const { r, ko } = fight(); expect(ko).toBeGreaterThan(0); expect(r.ready).toBe(true); r.start(); let n = 0, saw = false, first = -1, last = -1; for (; n < 2000; n++) { const q = r.play(1 / 60); if (!q) break; if (first < 0) first = q.prev.f; expect(q.cur.f).toBeGreaterThanOrEqual(last); last = q.cur.f; expect(q.alpha).toBeGreaterThanOrEqual(0); expect(q.alpha).toBeLessThanOrEqual(1); if (q.ev.some((e) => e.t === 'ko')) saw = true; }
    expect(saw).toBe(true); expect(first).toBeLessThan(ko); expect(last).toBeGreaterThan(ko); expect(n / 60).toBeGreaterThan(2); expect(n / 60).toBeLessThan(5);
  });
  it('also works when the phone only draws every second frame', () => { const { r } = fight(2); expect(r.ready).toBe(true); r.start(); let n = 0; while (r.play(1 / 30) && n < 1000) n++; expect(n / 30).toBeGreaterThan(1.8); expect(n / 30).toBeLessThan(5.5); });
  it('leaves the real fight alone', () => { const a = fight().m, b = createMatch(cfg); while (b.ph !== Ph.RoundEnd) step(b, [0, 0, 0, 0]); expect(a.f).toBe(b.f); expect(a.fs[0].x).toBe(b.fs[0].x); expect(a.fs[2].hp).toBe(b.fs[2].hp); const c = createMatch(cfg); copyMatch(c, a); expect(c.f).toBe(a.f); });
  it('starts over with every round', () => { const { r } = fight(); r.start(); r.stop(); expect(r.ready).toBe(false); });
});
