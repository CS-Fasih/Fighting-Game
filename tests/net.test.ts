import { describe, expect, it } from 'vitest';
import { RollbackSession } from '../src/net/rollback';
import { hashMatch } from '../src/sim/engine';
import { BTN, Ph, type MatchCfg } from '../src/sim/types';

const base: MatchCfg = { chars: [0, -1, 6, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 2, time: 60, rule: 'one', stage: 0, seed: 77 };

/** fake internet: latency, jitter, loss, reordering */
class Wire {
  t = 0; q: { at: number; to: number; d: ArrayBuffer }[] = []; r = 12345; sent = 0; bytes = 0;
  constructor(private ms: number, private jitter: number, private loss: number) {}
  rand() { this.r = (this.r * 1103515245 + 12345) & 0x7fffffff; return this.r / 0x7fffffff; }
  send(to: number, d: ArrayBuffer) { this.sent++; this.bytes += d.byteLength; if (this.rand() < this.loss) return; this.q.push({ at: this.t + this.ms + this.rand() * this.jitter, to, d }); }
}

function play(cfg: MatchCfg, humans: number[], net: [number, number, number], seconds: number, drop?: { player: number; at: number }, watch?: (t: number, S: Map<number, RollbackSession>) => void) {
  const w = new Wire(...net); let r = 99; const rand = () => (r = (r * 48271) % 0x7fffffff) / 0x7fffffff;
  const S = new Map(humans.map((p) => [p, new RollbackSession(cfg, p, humans, (d) => { for (const q of humans) if (q !== p) w.send(q, d); }, 2)])); const held = new Map(humans.map((p) => [p, 0])); let bad = 0; const gone = new Set<number>(); let cutDone = false;
  for (const s of S.values()) s.onDesync = () => bad++;
  let stalls = 0, frames = 0; const evs = new Map(humans.map((p) => [p, [] as string[]]));
  for (let i = 0; i < seconds * 120; i++) {
    w.t += 1000 / 120; w.q.sort((a, b) => a.at - b.at); while (w.q.length && w.q[0].at <= w.t) { const m = w.q.shift()!; if (!gone.has(m.to)) S.get(m.to)!.receive(m.d); }
    if (drop && w.t / 1000 > drop.at) gone.add(drop.player);
    if (drop && !cutDone && w.t / 1000 > drop.at + 1.2) { cutDone = true; const rest = humans.filter((p) => !gone.has(p)); const f = Math.max(...rest.map((p) => S.get(p)!.lastFrom(drop.player))); for (const p of rest) S.get(p)!.cut(drop.player, f + 1, drop.player ^ 1); }
    for (const p of humans) { if (gone.has(p)) continue; const s = S.get(p)!; if (rand() < 0.05) held.set(p, Math.floor(rand() * 16) | (rand() < 0.6 ? [BTN.P, BTN.K, BTN.H, BTN.S, BTN.X, BTN.T][Math.floor(rand() * 6)] : 0)); for (const e of s.tick(1 / 120, () => [held.get(p)!])) evs.get(p)!.push(e.t); frames++; if (s.stats.stalled) stalls++; }
    watch?.(w.t / 1000, S);
  }
  return { S, bad, w, stalls: stalls / frames, evs, gone };
}
/** compare both sides at the last frame everybody has confirmed */
function same(S: Map<number, RollbackSession>, skip = new Set<number>()) {
  const l = [...S.entries()].filter(([p]) => !skip.has(p)).map(([, s]) => s); const f = Math.floor((Math.min(...l.map((s) => Math.min(s.confirmed, s.frame - 1)))) / 30) * 30;
  const h = l.map((s) => (s as any).hashes.get(f)); return { f, ok: h[0] !== undefined && h.every((x) => x === h[0]) };
}

describe('online play', () => {
  it('two players stay in sync over a good connection (30 ms)', () => { const r = play(base, [0, 2], [15, 5, 0], 40); const c = same(r.S); expect(r.bad).toBe(0); expect(c.ok).toBe(true); expect(c.f).toBeGreaterThan(2200); expect(r.stalls).toBeLessThan(0.002); });
  it('and over a bad mobile connection (150 ms, jitter, 8% loss)', () => { const r = play(base, [0, 2], [70, 30, 0.08], 40); const c = same(r.S); expect(r.bad).toBe(0); expect(c.ok).toBe(true); expect(c.f).toBeGreaterThan(2100); expect(r.stalls).toBeLessThan(0.03); expect(r.S.get(0)!.stats.maxRollback).toBeLessThanOrEqual(11); });
  it('four players, two against two', () => { const r = play({ ...base, chars: [0, 3, 1, 5], owner: [0, 1, 2, 3] }, [0, 1, 2, 3], [45, 20, 0.04], 40); const c = same(r.S); expect(r.bad).toBe(0); expect(c.ok).toBe(true); expect(c.f).toBeGreaterThan(2100); });
  it('two friends against computer opponents', () => { const r = play({ ...base, chars: [0, 3, 1, 5], owner: [0, 1, 2, 2], ai: [0, 0, 6, 0] }, [0, 1], [40, 20, 0.03], 40); expect(r.bad).toBe(0); expect(same(r.S).ok).toBe(true); });
  it('when a partner drops out, the other player takes over both fighters and everyone stays in sync', () => {
    const r = play({ ...base, chars: [0, 3, 1, 5], owner: [0, 1, 2, 3], rounds: 3 }, [0, 1, 2, 3], [40, 15, 0.03], 40, { player: 1, at: 9 }); expect(r.bad).toBe(0); const c = same(r.S, r.gone); expect(c.ok).toBe(true); expect(c.f).toBeGreaterThan(1500); expect(r.S.get(0)!.cur.o[1]).toBe(0);
  });
  it('both phones know the result soon after the last round, even on a slow line', () => {
    const over = new Map<number, number>(), known = new Map<number, number>(); const r = play({ ...base, rounds: 1, time: 20 }, [0, 2], [75, 30, 0.08], 60, undefined, (t, S) => { for (const [p, s] of S) { if (s.cur.ph === Ph.Over && !over.has(p)) over.set(p, t); if (s.settled && !known.has(p)) known.set(p, t); } });
    expect(over.size).toBe(2); expect(known.size).toBe(2); for (const [p, t] of known) expect(t - over.get(p)!).toBeLessThan(0.6); expect(r.S.get(0)!.cur.winner).toBe(r.S.get(2)!.cur.winner);
  });
  it('uses little data', () => { const r = play(base, [0, 2], [30, 10, 0], 20); expect(r.w.bytes / 20 / 2 / 1024).toBeLessThan(8); });
  it('shows each knockout once even when frames are replayed', () => { const r = play({ ...base, chars: [7, -1, 5, -1] }, [0, 2], [80, 30, 0.05], 60); const a = r.evs.get(0)!.filter((t) => t === 'fight').length, b = r.evs.get(2)!.filter((t) => t === 'fight').length; expect(Math.abs(a - b)).toBeLessThanOrEqual(1); expect(r.S.get(0)!.cur.ph).toBeGreaterThanOrEqual(Ph.Intro); void hashMatch; });
});
