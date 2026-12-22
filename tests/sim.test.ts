import { describe, expect, it } from 'vitest';
import { copyMatch, createMatch, hashMatch, step } from '../src/sim/engine';
import { ROSTER, moveIndex } from '../src/sim/roster';
import { BTN, MAX_HP, Ph, St, type MatchCfg } from '../src/sim/types';
import { CM, act } from '../src/sim/kit';

const cfg = (o: Partial<MatchCfg> = {}): MatchCfg => ({ chars: [0, -1, 1, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 2, time: 60, rule: 'one', stage: 0, seed: 1234, ...o });
const NONE = [0, 0, 0, 0];
const toFight = (s: ReturnType<typeof createMatch>) => { while (s.ph !== Ph.Fight) step(s, NONE); return s; };

describe('roster', () => {
  it('has thirteen fighters, each with four powers, a finisher, a passive and plenty of moves', () => {
    expect(ROSTER.length).toBe(13);
    for (const d of ROSTER) {
      const t = moveIndex(d.moves ? ROSTER.indexOf(d) : 0);
      for (const c of ['P', 'K', 'H', 'S', 'fS', 'dS', 'bS', 'HS', 'PK', 'dH', 'jK', 'ffK', 'gK', 'dK']) expect(t[c], `${d.id} ${c}`).toBeDefined();
      expect(d.moves.length, d.id).toBeGreaterThanOrEqual(28); expect(d.trait.desc.length).toBeGreaterThan(10);
      expect(new Set(d.moves.map((m) => m.key)).size, d.id).toBe(d.moves.length);
      for (const m of d.moves) for (const h of m.hits) { expect(h.at + h.len, `${d.id} ${m.key}`).toBeLessThanOrEqual(m.total + 1); for (const v of [h.at, h.len, h.reach, h.dmg, h.oh, h.ob]) expect(Number.isInteger(v)).toBe(true); }
    }
    const names = ROSTER.flatMap((d) => d.moves.filter((m) => m.cmd.includes('S')).map((m) => m.name)); expect(new Set(names).size).toBe(names.length);
  });
});

describe('fight rules', () => {
  const near = (o: Partial<MatchCfg> = {}) => { const s = toFight(createMatch(cfg(o))); s.fs[0].x = -42 * CM; s.fs[2].x = 42 * CM; return s; };
  const run = (s: ReturnType<typeof createMatch>, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(s, [a, 0, b, 0]); };
  it('jab hits someone walking forward and is blocked by someone standing still', () => {
    const s = near(); step(s, [BTN.P, 0, BTN.L, 0]); run(s, 12, 0, BTN.L); expect(s.fs[2].hp).toBeLessThan(MAX_HP);
    const q = near(); step(q, [BTN.P, 0, 0, 0]); run(q, 12); expect(q.fs[2].hp).toBe(MAX_HP); expect(q.fs[2].st).toBe(St.BlockS);
  });
  it('highs miss crouching opponents, lows beat standing guard', () => {
    const s = near(); step(s, [BTN.P, 0, BTN.D, 0]); run(s, 14, 0, BTN.D); expect(s.fs[2].hp).toBe(MAX_HP); expect(s.fs[2].st).toBe(St.Crouch);
    const q = near(); step(q, [BTN.D | BTN.K, 0, 0, 0]); run(q, 20); expect(q.fs[2].hp).toBeLessThan(MAX_HP);
    const z = near(); step(z, [BTN.D | BTN.K, 0, BTN.D, 0]); run(z, 20, 0, BTN.D); expect(z.fs[2].hp).toBe(MAX_HP);
  });
  it('launcher sends opponents into the air and strings combo', () => {
    const s = near(); step(s, [BTN.D | BTN.H, 0, BTN.L, 0]); run(s, 26, 0, BTN.L); expect(s.fs[2].y).toBeGreaterThan(0); expect(s.fs[2].st).toBe(St.AirHit);
    const q = near(); let best = 0; for (let i = 0; i < 75; i++) { step(q, [i % 6 === 0 ? BTN.P : 0, 0, BTN.L, 0]); best = Math.max(best, q.fs[2].combo); } expect(best).toBeGreaterThanOrEqual(3);
  });
  it('throws grab standing guard and can be broken', () => {
    const s = near(); step(s, [BTN.P | BTN.K, 0, 0, 0]); run(s, 90); expect(s.fs[2].hp).toBeLessThan(MAX_HP);
    const q = near(); step(q, [BTN.P | BTN.K, 0, 0, 0]); run(q, 16); expect(q.fs[2].st).toBe(St.Grabbed); step(q, [0, 0, BTN.P, 0]); run(q, 60); expect(q.fs[2].hp).toBe(MAX_HP);
  });
  it('sidestep dodges linear attacks', () => {
    const s = near(); step(s, [BTN.K, 0, 0, 0]); run(s, 5); step(s, [0, 0, BTN.X, 0]); run(s, 14); expect(s.fs[2].hp).toBe(MAX_HP); expect(s.fs[2].st === St.Side || s.fs[2].st === St.Idle).toBe(true);
  });
  it('finisher needs a full meter and plays its cinematic', () => {
    const s = near(); step(s, [BTN.H | BTN.S, 0, BTN.L, 0]); expect(s.freeze).toBe(0);
    const q = near(); q.fs[0].meter = 1000; step(q, [BTN.H | BTN.S, 0, BTN.L, 0]); expect(q.freeze).toBeGreaterThan(0); run(q, 260, 0, BTN.L); expect(q.fs[2].hp).toBeLessThan(MAX_HP - 200); expect(q.fs[0].meter).toBeLessThan(300);
  });
});

describe('tag team', () => {
  const team = () => toFight(createMatch(cfg({ chars: [0, 3, 1, 5], owner: [0, 1, 2, 3] })));
  it('swaps partners, who recover red health on the bench', () => {
    const s = team(); s.fs[0].hp = 500; s.fs[0].red = 300;
    step(s, [BTN.T, 0, 0, 0]); expect(act(s, 0).slot).toBe(1);
    for (let i = 0; i < 240; i++) step(s, NONE);
    expect(s.fs[0].st).toBe(St.Bench); expect(s.fs[0].hp).toBeGreaterThan(550);
  });
  it('gives control to the partner\'s own player', () => {
    const s = team(); step(s, [BTN.T, 0, 0, 0]); for (let i = 0; i < 30; i++) step(s, NONE);
    const x = act(s, 0).x; for (let i = 0; i < 20; i++) step(s, [BTN.L, 0, 0, 0]); expect(act(s, 0).x).toBe(x);
    for (let i = 0; i < 20; i++) step(s, [0, BTN.L, 0, 0]); expect(act(s, 0).x).toBeLessThan(x);
  });
  it('last one standing rule lets the partner fight on', () => {
    const s = toFight(createMatch(cfg({ chars: [0, 3, 1, 5], owner: [0, 0, 2, 2], rule: 'all' }))); s.fs[0].hp = 0;
    for (let i = 0; i < 140; i++) step(s, NONE); expect(s.ph).toBe(Ph.Fight); expect(act(s, 0).slot).toBe(1);
  });
});

describe('determinism', () => {
  it('same inputs, same fight; rewinding and replaying changes nothing', () => {
    const mk = () => createMatch(cfg({ chars: [6, 9, 11, 12], ai: [6, 0, 6, 0], seed: 99 })), a = mk(), b = mk(), save = mk();
    let r = 7; const rand = () => (r = (r * 1103515245 + 12345) & 0x7fffffff);
    for (let i = 0; i < 6000; i++) {
      const inp = [rand() & 1023, rand() & 1023, rand() & 1023, rand() & 1023];
      step(a, inp);
      if (i % 5 === 0) { copyMatch(save, b); step(b, NONE); step(b, NONE); copyMatch(b, save); }      // roll back
      step(b, inp);
      if (hashMatch(a) !== hashMatch(b)) throw new Error(`desync at ${i}`);
    }
    expect(hashMatch(a)).toBe(hashMatch(b));
  });
  it('state only ever holds whole numbers', () => {
    for (let k = 0; k < 13; k++) {
      const s = createMatch(cfg({ chars: [k, -1, (k + 5) % 13, -1], ai: [7, 0, 7, 0], seed: k + 1 }));
      for (let i = 0; i < 4000; i++) { step(s, NONE); if (i % 40 === 0) { for (const f of s.fs) for (const [n, v] of Object.entries(f)) if (!Number.isInteger(v)) throw new Error(`${ROSTER[f.c]?.id} ${n}=${v} frame ${i}`); for (const q of s.ob) for (const [n, v] of Object.entries(q)) if (!Number.isInteger(v)) throw new Error(`object ${q.k} ${n}=${v}`); } }
    }
  });
});
