import { describe, expect, it } from 'vitest';
import { LESSONS, type LessonState } from '../src/game/lessons';
import { createMatch, step } from '../src/sim/engine';
import { act } from '../src/sim/kit';
import { ROSTER } from '../src/sim/roster';
import { BTN, MAX_METER, Ph, St, type Match } from '../src/sim/types';

// A player who does exactly what the lesson says has to be able to finish it, whichever fighter they picked.
const toward = (s: Match) => (s.fs[2].x > act(s, 0).x ? BTN.R : BTN.L), away = (s: Match) => (toward(s) === BTN.R ? BTN.L : BTN.R), gap = (s: Match) => Math.abs(s.fs[2].x - act(s, 0).x) / 10000;
const close = (s: Match, d: number, then: number) => (gap(s) > d ? toward(s) : then); const every = (s: Match, n: number, len = 2) => s.f % n < len;
const PLAYER: ((s: Match) => number)[] = [
  (s) => (s.f % 160 < 80 ? BTN.L : BTN.R),
  (s) => close(s, 0.85, every(s, 40) ? BTN.P : 0),
  (s) => (act(s, 0).st === St.Atk ? (every(s, 7) ? BTN.P : 0) : close(s, 0.8, every(s, 7) ? BTN.P : 0)),
  (s) => away(s),
  (s) => away(s) | BTN.D,
  (s) => close(s, 0.75, every(s, 60) ? BTN.P | BTN.K : 0),
  (s) => (every(s, 70) ? BTN.X : 0),
  (s) => { const d = s.fs[2]; if (d.st === St.AirHit) return every(s, 7) ? BTN.P : d.y > 0 && gap(s) > 0.8 ? toward(s) : 0; return close(s, 0.8, every(s, 90, 4) ? BTN.D | BTN.H : 0); },
  (s) => { const t = Math.floor(s.f / 100) % 4; return every(s, 100, 4) ? BTN.S | [0, toward(s), BTN.D, away(s)][t] : 0; },
  (s) => close(s, 0.9, every(s, 60) ? BTN.H | BTN.S : 0),
  (s) => (every(s, 90) ? BTN.T : 0),
];

describe('first day lessons', () => {
  it('has a scripted player for every lesson', () => expect(PLAYER.length).toBe(LESSONS.length));
  for (const d of ROSTER) it(`${d.name} can finish all of them`, () => {
    const c = ROSTER.indexOf(d), foe = c === 5 ? 1 : 5, mate = [0, 1, 3].find((i) => i !== c && i !== foe)!;
    LESSONS.forEach((l, n) => {
      const s = createMatch({ chars: [c, mate, foe, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one', stage: 12, seed: 11 + n, training: true, open: true }); const st: LessonState = { count: 0, t: 0, x0: s.fs[0].x, seen: new Set() }; let f = 0;
      for (; f < 60 * 60 && st.count < l.goal; f++) { const a = act(s, 0); if (l.full && a.st !== St.Atk && a.st !== St.Cine) a.meter = MAX_METER; const on = s.ph === Ph.Fight; step(s, [on ? PLAYER[n](s) : 0, 0, on ? l.dummy(s) : 0, 0]); if (s.ph === Ph.Fight) l.check(s, s.ev, st); }
      expect(st.count, `${d.name}: "${l.title}" stopped at ${st.count} of ${l.goal} after ${Math.round(f / 60)} s`).toBeGreaterThanOrEqual(l.goal);
    });
  });
});
