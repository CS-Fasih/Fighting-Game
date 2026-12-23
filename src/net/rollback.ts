import { copyMatch, createMatch, hashMatch, setOwner, step } from '../sim/engine';
import { Ph, type GameEvent, type Match, type MatchCfg } from '../sim/types';
import { STEP, type Session } from '../game/session';

// Rollback netcode.
// Your own buttons act at once. The other players' buttons are guessed (people mostly keep doing what they were
// doing a moment ago). When the real ones arrive and a guess was wrong, the fight is rewound to that frame and
// replayed up to now within the same screen refresh.

const KEEP = 256, MASK = KEEP - 1;
export const MAX_ROLLBACK = 10;
/** how many recent inputs of everybody each packet repeats, so lost packets do not matter */
const REPEAT = 14;

export interface NetStats { ping: number; rollback: number; maxRollback: number; delay: number; stalled: boolean; desync: boolean; lost: number; }
interface Cut { frame: number; player: number; owner: number }

export class RollbackSession implements Session {
  cur: Match; prev: Match; alpha = 0; corrected = false; paused = false;
  readonly stats: NetStats = { ping: 0, rollback: 0, maxRollback: 0, delay: 2, stalled: false, desync: false, lost: 0 };
  /** number of the next frame to simulate, starting at 0 */
  frame = 0;
  private inputs: Uint16Array[]; private used: Uint16Array[]; private last: number[]; private states: Match[] = []; private wrong = Infinity;
  private acc = 0; private remoteFrame: number[] = [0, 0, 0, 0]; private remoteAdv: number[] = [0, 0, 0, 0]; private adv = 0; private heard: number[] = [0, 0, 0, 0];
  private played = new Map<number, string[]>(); private cuts: Cut[] = []; private hashes = new Map<number, number>(); private checked = -1; private clock = 0;
  private echo: number[] = [0, 0, 0, 0]; private echoAt: number[] = [0, 0, 0, 0]; private rtt = 0; private buf = new ArrayBuffer(32 + 4 * (5 + REPEAT * 2));
  onDesync: (() => void) | null = null;

  /** humans: the input numbers (0-3) played by people; me: mine */
  constructor(readonly cfg: MatchCfg, readonly me: number, readonly humans: number[], private send: (data: ArrayBuffer) => void, delay = 2) {
    this.cur = createMatch(cfg); this.prev = createMatch(cfg); this.stats.delay = delay;
    this.inputs = [0, 1, 2, 3].map(() => new Uint16Array(KEEP)); this.used = [0, 1, 2, 3].map(() => new Uint16Array(KEEP));
    // nobody can press anything during the first "delay" frames; players who are not human never will
    this.last = [0, 1, 2, 3].map((p) => (humans.includes(p) ? (p === me ? delay - 1 : -1) : Infinity));
    for (let i = 0; i < MAX_ROLLBACK + 4; i++) this.states.push(createMatch(cfg));
  }

  /** last frame for which everybody's real input is known */
  get confirmed(): number { return Math.min(...this.humans.map((p) => (this.cutOf(p) ? Infinity : this.last[p])), this.frame + MAX_ROLLBACK); }
  /** the match is over and nothing that is still on its way can change how it ended */
  get settled(): boolean { return this.cur.ph === Ph.Over && this.confirmed >= this.cur.f - this.cur.pf; }
  private cutOf(p: number) { return this.cuts.find((c) => c.player === p); }

  private inputFor(p: number, f: number): number {
    const c = this.cutOf(p); if (c && f >= c.frame) return 0;
    if (f <= this.last[p]) return this.last[p] === Infinity ? 0 : this.inputs[p][f & MASK];
    return this.last[p] < 0 ? 0 : this.inputs[p][this.last[p] & MASK];            // guess: they keep holding the same buttons
  }

  private simulate(f: number): GameEvent[] {
    copyMatch(this.states[f % this.states.length], this.cur);
    for (const c of this.cuts) if (c.frame === f) { for (let place = 0; place < 4; place++) if (this.cur.o[place] === c.player) setOwner(this.cur, place, c.owner); }
    const inp = [0, 1, 2, 3].map((p) => (this.used[p][f & MASK] = this.inputFor(p, f)));
    copyMatch(this.prev, this.cur); step(this.cur, inp); return this.cur.ev;
  }

  /** events are only shown once, even when their frame is replayed */
  private fresh(f: number, evs: GameEvent[], out: GameEvent[]) {
    let mine = this.played.get(f); if (!mine) { mine = []; this.played.set(f, mine); }
    for (const e of evs) { const k = e.t + e.w + e.b; let seen = false; for (let i = f - 4; i <= f + 4 && !seen; i++) seen = !!this.played.get(i)?.includes(k) && (i !== f || mine.includes(k)); if (!seen || (e.t === 'hit' && !mine.includes(k) && !this.played.get(f - 1)?.includes(k) && !this.played.get(f + 1)?.includes(k))) { mine.push(k); out.push({ ...e }); } }
    this.played.delete(f - 60);
  }

  tick(dt: number, input: () => number[]): GameEvent[] {
    const out: GameEvent[] = []; this.corrected = false; this.clock += dt;
    // whoever runs ahead slows down a touch, so both phones share the waiting fairly
    let lead = 0; for (const p of this.humans) if (p !== this.me && !this.cutOf(p)) lead = Math.max(lead, (this.advantage(p) - this.remoteAdv[p]) / 2);
    this.adv += (lead - this.adv) * 0.08; const scale = 1 - Math.max(-0.03, Math.min(0.12, this.adv * 0.03));
    this.acc = Math.min(this.acc + dt * scale, STEP * 6);
    let ran = false;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      if (this.frame - this.confirmed > MAX_ROLLBACK) { this.stats.stalled = true; this.push(); break; }      // too far ahead: wait for news
      this.stats.stalled = false;
      const f = this.frame + this.stats.delay; if (this.last[this.me] < f) { const v = input()[0]; for (let k = this.last[this.me] + 1; k <= f; k++) this.inputs[this.me][k & MASK] = v; this.last[this.me] = f; }
      if (this.wrong < this.frame) this.rewind(out);
      this.fresh(this.frame, this.simulate(this.frame), out); this.frame++; ran = true; this.push(); this.check();
    }
    if (!ran && this.wrong < this.frame) this.rewind(out);
    this.alpha = Math.min(1, this.acc / STEP); return out;
  }

  private rewind(out: GameEvent[]) {
    const from = this.wrong, n = this.frame - from; this.wrong = Infinity; copyMatch(this.cur, this.states[from % this.states.length]); const list: GameEvent[] = [];
    for (let f = from; f < this.frame; f++) this.fresh(f, this.simulate(f), list); for (const e of list) out.push(e);
    this.stats.rollback = this.stats.rollback * 0.9 + n * 0.1; this.stats.maxRollback = Math.max(this.stats.maxRollback, n); this.corrected = true;
  }

  private advantage(p: number) { return this.frame - (this.remoteFrame[p] + (this.rtt / 2) * 60 + (this.clock - this.heard[p]) * 60); }

  /** packet: type, sender, my frame, my advantage, echo stamps, then recent inputs of every player I know about */
  private push() {
    const v = new DataView(this.buf); let o = 0; v.setUint8(o++, 1); v.setUint8(o++, this.me); v.setUint32(o, this.frame); o += 4; let a = 0; for (const p of this.humans) if (p !== this.me) a = this.advantage(p); v.setInt8(o++, Math.max(-100, Math.min(100, Math.round(a * 2))));
    const stamp = Math.round(this.clock * 1000) & 0xffff; v.setUint16(o, stamp); o += 2; for (let p = 0; p < 4; p++) { v.setUint16(o, this.echo[p] ? (this.echo[p] + Math.round((this.clock - this.echoAt[p]) * 1000)) & 0xffff : 0); o += 2; }
    const ch = this.checked; v.setInt32(o, ch); o += 4; v.setUint32(o, ch >= 0 ? this.hashes.get(ch) ?? 0 : 0); o += 4;
    const cnt = o++; let n = 0; for (const p of this.humans) { const l = this.last[p]; if (l < 0 || l === Infinity) continue; const c = Math.min(REPEAT, l + 1); v.setUint8(o++, (p << 4) | c); v.setUint32(o, l - c + 1); o += 4; for (let i = l - c + 1; i <= l; i++) { v.setUint16(o, this.inputs[p][i & MASK]); o += 2; } n++; } v.setUint8(cnt, n);
    this.send(this.buf.slice(0, o));
  }

  receive(data: ArrayBuffer) {
    const v = new DataView(data); if (v.byteLength < 24 || v.getUint8(0) !== 1) return; let o = 1; const from = v.getUint8(o++); if (from > 3 || from === this.me || !this.humans.includes(from)) return;
    const fr = v.getUint32(o); o += 4; const ad = v.getInt8(o++) / 2; if (fr >= this.remoteFrame[from]) { this.remoteFrame[from] = fr; this.heard[from] = this.clock; this.remoteAdv[from] = ad; }
    this.echo[from] = v.getUint16(o) || 1; this.echoAt[from] = this.clock; o += 2; const back = v.getUint16(o + this.me * 2); o += 8; if (back) { const r = ((Math.round(this.clock * 1000) & 0xffff) - back + 0x10000) & 0xffff; if (r < 5000) { this.rtt += (r / 1000 - this.rtt) * (this.rtt ? 0.1 : 1); this.stats.ping = Math.round(this.rtt * 1000); } }
    const cf = v.getInt32(o); o += 4; const ch = v.getUint32(o); o += 4; if (cf >= 0 && this.hashes.has(cf) && this.hashes.get(cf) !== ch && !this.stats.desync) { this.stats.desync = true; this.onDesync?.(); }
    const n = v.getUint8(o++);
    for (let k = 0; k < n; k++) {
      const h = v.getUint8(o++), p = h >> 4, c = h & 15, start = v.getUint32(o); o += 4;
      for (let i = 0; i < c; i++, o += 2) { const f = start + i; if (p === this.me || f !== this.last[p] + 1) continue; this.learn(p, f, v.getUint16(o)); }
    }
  }
  private learn(p: number, f: number, bits: number) {
    const guess = f < this.frame ? this.used[p][f & MASK] : -1; this.inputs[p][f & MASK] = bits; this.last[p] = f; const c = this.cutOf(p); if (c && f >= c.frame) return;
    if (guess >= 0 && guess !== bits) this.wrong = Math.min(this.wrong, f);
  }

  /** every second, compare fingerprints of a frame nobody can change any more */
  private check() {
    const c = Math.min(this.confirmed, this.frame - 1), f = Math.floor(c / 30) * 30; if (f <= this.checked || f <= 0 || this.frame - f >= this.states.length || this.wrong <= f) return;
    this.hashes.set(f, hashMatch(this.states[f % this.states.length])); this.checked = f; this.hashes.delete(f - 600);
  }

  lastHeard(p: number) { return this.clock - this.heard[p]; }
  lastFrom(p: number) { return this.last[p]; }
  /** a player is gone: from this frame on their place belongs to someone else (their partner) */
  cut(player: number, frame: number, owner: number) {
    if (this.cutOf(player)) return; this.cuts.push({ player, frame, owner }); if (frame < this.frame) this.wrong = Math.min(this.wrong, Math.max(frame, this.frame - this.states.length + 1));
  }
}
