import { copyMatch, createMatch } from '../sim/engine';
import { Ph, type GameEvent, type Match, type MatchCfg } from '../sim/types';

interface Shot { s: Match; ev: GameEvent[]; /** moving time in frames; the engine's own slow motion is taken out */ c: number }
/** frames shown before and after the last blow */
export const BEFORE = 44, AFTER = 40;

/** Remembers the last moments of a round, so the knockout can be shown once more, slowly and from another side. */
export class Replay {
  private shots: Shot[] = []; private ko = -1; private lastF = -1; private pos = 0; private seen = 0; on = false;
  constructor(private cfg: MatchCfg) {}
  /** call after every live frame */
  record(m: Match, evs: GameEvent[]) {
    if (this.on || m.f === this.lastF) return; const step = Math.max(1, m.f - this.lastF); this.lastF = m.f; if (m.ph === Ph.Intro) { this.shots.length = 0; this.ko = -1; return; }
    const L = this.shots, last = L[L.length - 1]; if (m.ph !== Ph.Fight && m.ph !== Ph.Ko) return; const still = m.ph === Ph.Ko && m.pf < 54; if (still && m.pf % 3 && !evs.length) return; if (this.ko >= 0 && last.c - L[this.ko].c >= AFTER) return;
    let q: Shot; if (this.ko < 0 && L.length > 3 && last.c - L[1].c > BEFORE) q = L.shift()!; else q = { s: createMatch(this.cfg), ev: [], c: 0 };
    copyMatch(q.s, m); q.ev = evs.map((e) => ({ ...e })); q.c = last ? last.c + (still ? 1 : step) : 0; L.push(q); if (this.ko < 0 && m.ph === Ph.Ko) this.ko = L.length - 1;
  }
  get ready() { return this.ko > 6 && this.shots.length > this.ko + 8; }
  start() { this.on = true; this.pos = this.shots[0].c; this.seen = 0; }
  stop() { this.on = false; this.shots.length = 0; this.ko = -1; }
  /** how fast time runs: nearly normal, then very slow around the blow */
  private speed() { const d = this.pos - this.shots[this.ko].c; return d < -12 ? 0.8 : d < -5 ? 0.5 : d < 14 ? 0.24 : 0.55; }
  /** moves on by dt seconds. Returns null when it is over */
  play(dt: number): { cur: Match; prev: Match; alpha: number; dt: number; ev: GameEvent[]; t: number } | null {
    const L = this.shots, v = this.speed(), a0 = L[0].c, a1 = L[L.length - 1].c; this.pos += dt * 60 * v; if (this.pos >= a1) return null; let i = 0; while (i < L.length - 2 && L[i + 1].c <= this.pos) i++;
    const ev: GameEvent[] = []; while (this.seen < i + 1) { this.seen++; ev.push(...L[this.seen].ev); } const A = L[i], B = L[i + 1]; return { cur: B.s, prev: A.s, alpha: Math.max(0, Math.min(1, (this.pos - A.c) / Math.max(1e-3, B.c - A.c))), dt: dt * v, ev, t: (this.pos - a0) / (a1 - a0) };
  }
}
