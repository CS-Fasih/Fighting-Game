// Small tools shared by the engine and the movesets.
import { M, St, MAX_HP, MAX_METER, type Fighter, type Match, type Obj } from './types';

export const CM = M / 100;
export const STAGE = 540 * CM;          // half width of the arena
export const MAX_GAP = 470 * CM;        // both fighters always fit on screen

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const idiv = (a: number, b: number) => (a / b) | 0;
export const iabs = (v: number) => (v < 0 ? -v : v);

/** xorshift32: the only source of chance in the game, stored in the match state */
export function rnd(s: Match, n: number): number {
  let x = s.rng | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  s.rng = x | 0;
  return (x >>> 0) % n;
}

export function emit(s: Match, t: string, w: number, x = 0, y = 0, a = 0, b = '') { s.ev.push({ t, w, x, y, a, b }); }

export const who = (f: Fighter) => f.team * 2 + f.slot;
export const act = (s: Match, team: number): Fighter => s.fs[team * 2 + (team ? s.a1 : s.a0)];
export const foe = (s: Match, f: Fighter): Fighter => act(s, 1 - f.team);
export const mate = (s: Match, f: Fighter): Fighter => s.fs[f.team * 2 + (1 - f.slot)];

export const airborne = (f: Fighter) => f.y > 0 || f.st === St.AirHit || f.st === St.Air;
export const inPain = (f: Fighter) =>
  f.st === St.HitS || f.st === St.HitC || f.st === St.AirHit || f.st === St.Splat || f.st === St.Crumple || f.st === St.Frozen ||
  f.st === St.Asleep || f.st === St.Bubble || f.st === St.Rooted;

export function setSt(f: Fighter, st: number, stun = 0) { f.st = st; f.sf = 0; f.stun = stun; }

export function gainMeter(f: Fighter, n: number) { f.meter = clamp(f.meter + n, 0, MAX_METER); }

export function heal(s: Match, f: Fighter, n: number) {
  const v = Math.min(n, f.red, MAX_HP - f.hp);
  if (v > 0) { f.hp += v; f.red -= v; emit(s, 'heal', who(f), f.x, 110 * CM, v); }
}

/** Object kinds: projectiles, traps and zones. */
export const Ob = {
  Bolt: 0, Soup: 1, Shock: 2, Bubble: 3, Sign: 4, Parcel: 5, Wave: 6, Speaker: 7, Ice: 8, Door: 9,
  Thorn: 10, Vines: 11, Pollen: 12, Hand: 13, Ghost: 14, Clock: 15, Blast: 16, Splash: 17, Pulse: 18,
} as const;

export function spawn(s: Match, f: Fighter, k: number, o: { x?: number; y?: number; vx?: number; vy?: number; life?: number; n?: number; solo?: boolean; at?: number }): Obj | null {
  const w = who(f);
  if (o.solo) for (const q of s.ob) if (q.k === k && q.own === w && q.life > 0) q.life = 0;
  let slot = s.ob.find((q) => q.life <= 0);
  if (!slot) { if (s.ob.length >= 14) return null; slot = { k: 0, own: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, n: 0, st: 0 }; s.ob.push(slot); }
  slot.k = k; slot.own = w;
  slot.x = o.at !== undefined ? o.at : f.x + (o.x ?? 60) * CM * f.face;
  slot.x = clamp(slot.x, -STAGE, STAGE);
  slot.y = (o.y ?? 0) * CM; slot.vx = (o.vx ?? 0) * f.face; slot.vy = o.vy ?? 0;
  slot.t = 0; slot.life = o.life ?? 90; slot.n = o.n ?? 1; slot.st = f.face;
  emit(s, 'spawn', w, slot.x, slot.y, k);
  return slot;
}

export const countOb = (s: Match, own: number, k: number) => { let n = 0; for (const q of s.ob) if (q.life > 0 && q.k === k && q.own === own) n++; return n; };

/** status effects used by powers; each can only happen once per combo so nobody gets locked down forever */
export const U = { Bound: 1, Splat: 2, Blow: 4, Freeze: 8, Sleep: 16, Bubble: 32, Slip: 64, Crumple: 128, Root: 256 } as const;

export function statusFreeze(s: Match, d: Fighter, frames: number) {
  if (d.used & U.Freeze || d.hp <= 0) return; d.used |= U.Freeze; setSt(d, St.Frozen, frames); d.vx = 0; d.vy = 0; d.kbv = 0; emit(s, 'freeze', who(d), d.x, d.y, frames);
}
export function statusSleep(s: Match, d: Fighter, frames: number) {
  if (d.used & U.Sleep || d.hp <= 0 || d.y > 0) return; d.used |= U.Sleep; setSt(d, St.Asleep, frames); d.vx = 0; d.kbv = 0; emit(s, 'sleep', who(d), d.x, d.y, frames);
}
export function statusRoot(s: Match, d: Fighter, frames: number) {
  if (d.used & U.Root || d.hp <= 0 || d.y > 0) return; d.used |= U.Root; setSt(d, St.Rooted, frames); d.vx = 0; d.kbv = 0; emit(s, 'root', who(d), d.x, d.y, frames);
}
export function statusBubble(s: Match, d: Fighter, frames: number) {
  if (d.used & U.Bubble || d.hp <= 0) return; d.used |= U.Bubble; setSt(d, St.Bubble, frames); d.vx = 0; d.vy = 0; d.kbv = 0; emit(s, 'bubble', who(d), d.x, d.y, frames);
}
export function slip(s: Match, d: Fighter) {
  if (d.used & U.Slip || d.hp <= 0 || d.y > 0) return; d.used |= U.Slip; setSt(d, St.AirHit); d.vy = 520; d.vx = d.face * -40; d.combo = Math.max(1, d.combo); d.jug = 1; emit(s, 'slip', who(d), d.x, 0);
}
