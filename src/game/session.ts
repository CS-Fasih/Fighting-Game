import { copyMatch, createMatch, step } from '../sim/engine';
import type { GameEvent, Match, MatchCfg } from '../sim/types';

/** What the screen needs from a running fight, whether it is offline or online. */
export interface Session {
  cur: Match; prev: Match;
  /** how far we are between prev and cur, 0..1 */
  alpha: number;
  /** true when a late network packet changed what was already drawn */
  corrected: boolean;
  /** run as many frames as the clock asks for; returns what happened in them */
  tick(dt: number, input: () => number[]): GameEvent[];
  paused: boolean;
}

export const STEP = 1 / 60;

export class LocalSession implements Session {
  cur: Match; prev: Match; alpha = 0; corrected = false; paused = false; private acc = 0; speed = 1;
  constructor(cfg: MatchCfg) { this.cur = createMatch(cfg); this.prev = createMatch(cfg); }
  tick(dt: number, input: () => number[]): GameEvent[] {
    if (this.paused) return []; const out: GameEvent[] = []; this.acc = Math.min(this.acc + dt * this.speed, STEP * 5);
    while (this.acc >= STEP) { this.acc -= STEP; copyMatch(this.prev, this.cur); step(this.cur, input()); for (const e of this.cur.ev) out.push({ ...e }); }
    this.alpha = this.acc / STEP; return out;
  }
}
