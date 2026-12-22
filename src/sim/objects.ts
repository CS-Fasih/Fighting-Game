// Projectiles, traps and zones. For these, "oh" and "ob" are plain stun lengths in frames.
import { St, type Fighter, type Hit, type Match, type Obj } from './types';
import { CM, Ob, clamp, emit, iabs, idiv, inPain, slip, spawn, statusBubble, statusFreeze, statusRoot, who } from './kit';

export interface ObjDef {
  name: string;
  /** half width and height range in cm */
  w: number; lo: number; hi: number;
  hit?: Hit; from?: number; grav?: number; flying?: boolean; dies?: boolean;
  tick?: (s: Match, q: Obj, own: Fighter, d: Fighter) => void;
  after?: (s: Match, q: Obj, own: Fighter, d: Fighter, r: number) => void;
}

const over = (q: Obj, d: Fighter, w: number) => iabs(d.x - q.x) <= w * CM;
const grounded = (d: Fighter) => d.y <= 0 && d.st !== St.Down && d.st !== St.GetUp && d.st !== St.Bench && d.st !== St.TagIn && d.st !== St.TagOut && d.st !== St.Grabbed && d.st !== St.Grab && d.st !== St.Cine && d.st !== St.Ko && d.inv <= 0;

const boom = (s: Match, q: Obj, own: Fighter) => { q.life = 0; const b = spawn(s, own, Ob.Blast, { at: q.x, life: 9 }); if (b) b.y = q.y; emit(s, 'boom', who(own), q.x, q.y + 30 * CM); };

export const OBJ: ObjDef[] = [];
OBJ[Ob.Bolt] = { name: 'bolt', w: 24, lo: -16, hi: 18, flying: true, hit: { at: 1, len: 1, lvl: 'H', reach: 0, dmg: 62, oh: 24, ob: 17, kb: 130, fx: 'volt', stop: 7 } };
OBJ[Ob.Soup] = { name: 'soup', w: 58, lo: 0, hi: 20, tick: (s, q, own, d) => { if (q.t % 20 === 0 && over(q, d, 70) && grounded(d)) { d.burn = Math.max(d.burn, 48); emit(s, 'sizzle', who(d), d.x, 0); } } };
OBJ[Ob.Shock] = { name: 'shock', w: 26, lo: 0, hi: 34, flying: false, hit: { at: 1, len: 1, lvl: 'L', reach: 0, dmg: 60, oh: 24, ob: 18, kd: true, jy: 420, fx: 'heavy' } };
OBJ[Ob.Bubble] = { name: 'bubble', w: 34, lo: -34, hi: 34, flying: true, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 28, oh: 30, ob: 14, fx: 'water', stop: 4, status: (s, a, d) => { statusBubble(s, d, 82); d.wet = 240; } } };
OBJ[Ob.Sign] = {
  name: 'sign', w: 30, lo: 0, hi: 60,
  tick: (s, q, own, d) => {
    const moving = d.st === St.WalkF || d.st === St.WalkB || d.st === St.DashF || d.st === St.DashB || d.st === St.Atk || d.st === St.Land || d.st === St.HitS || d.st === St.Side;
    if (q.t > 24 && over(q, d, 34) && grounded(d) && moving && !(d.st === St.HitS && d.combo > 6)) { slip(s, d); d.hp = Math.max(1, d.hp - 30); d.cdmg = 30; d.wet = 200; d.inv = 0; q.life = 0; emit(s, 'gone', who(own), q.x, 0, Ob.Sign); }
  },
};
OBJ[Ob.Parcel] = { name: 'parcel', w: 30, lo: -10, hi: 40, grav: 34, tick: (s, q, own, d) => { if (q.t > 6 && ((over(q, d, 34 + 26) && iabs(q.y - d.y - 60 * CM) < 90 * CM && d.inv <= 0 && d.st !== St.Down && d.st !== St.GetUp) || q.life <= 2)) boom(s, q, own); } };
OBJ[Ob.Blast] = { name: 'blast', w: 88, lo: -40, hi: 150, dies: false, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 78, oh: 26, ob: 18, launch: [70, 860], jy: 640, jx: 60, fx: 'fire', stop: 9, track: true } };
OBJ[Ob.Wave] = { name: 'wave', w: 30, lo: -26, hi: 30, flying: true, hit: { at: 1, len: 1, lvl: 'H', reach: 0, dmg: 50, oh: 23, ob: 17, kb: 170, fx: 'sound', stop: 6 } };
OBJ[Ob.Speaker] = {
  name: 'speaker', w: 26, lo: 0, hi: 80,
  tick: (s, q, own) => { if (inPain(own)) { q.life = 0; emit(s, 'gone', who(own), q.x, 0, Ob.Speaker); return; } if (q.t % 64 === 40) { const p = spawn(s, own, Ob.Pulse, { at: q.x, life: 7 }); if (p) p.y = 40 * CM; emit(s, 'pulse', who(own), q.x, 40 * CM); } },
};
OBJ[Ob.Pulse] = { name: 'pulse', w: 92, lo: -40, hi: 90, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 26, oh: 20, ob: 14, kb: 150, fx: 'sound', stop: 4, track: true } };
OBJ[Ob.Ice] = {
  name: 'ice', w: 72, lo: 0, hi: 10,
  tick: (s, q, own, d) => { if (q.t < 14 || !over(q, d, 80) || !grounded(d)) return; d.wet = Math.max(d.wet, 20); if (d.st === St.DashF || d.st === St.DashB || d.st === St.HitS) { slip(s, d); d.hp = Math.max(1, d.hp - 24); d.cdmg += 24; } },
};
OBJ[Ob.Door] = { name: 'door', w: 34, lo: 0, hi: 70, from: 32, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 70, oh: 26, ob: 20, launch: [30, 1040], jy: 720, jx: 20, fx: 'gold' } };
OBJ[Ob.Thorn] = { name: 'thorn', w: 16, lo: -8, hi: 8, flying: true, hit: { at: 1, len: 1, lvl: 'H', reach: 0, dmg: 25, oh: 20, ob: 14, kb: 60, fx: 'leaf', stop: 3, jy: 360 } };
OBJ[Ob.Vines] = {
  name: 'vines', w: 80, lo: 0, hi: 20,
  tick: (s, q, own, d) => { if (q.t < 20 || !over(q, d, 88) || !grounded(d)) return; d.wet = Math.max(d.wet, 12); if (q.t % 30 === 0) d.pois = Math.max(d.pois, 45); },
};
OBJ[Ob.Pollen] = { name: 'pollen', w: 78, lo: 0, hi: 170, from: 6, tick: (s, q, own, d) => { if (over(q, d, 90) && d.y < 150 * CM && d.st !== St.Bench) d.pois = Math.max(d.pois, 200); }, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 22, oh: 30, ob: 20, kb: 60, fx: 'leaf', stop: 4 }, dies: false };
OBJ[Ob.Hand] = { name: 'hand', w: 30, lo: 0, hi: 60, from: 26, hit: { at: 1, len: 1, lvl: 'L', reach: 0, dmg: 54, oh: 30, ob: 20, jy: 560, fx: 'ghost', status: (s, a, d) => statusRoot(s, d, 46) } };
OBJ[Ob.Ghost] = {
  name: 'ghost', w: 28, lo: -40, hi: 50, from: 16,
  tick: (s, q, own, d) => { const v = 115; const dir = d.x > q.x ? 1 : -1; if (q.t % 2 === 0) q.vx = clamp(q.vx + dir * 14, -v, v); q.y = 95 * CM + ((q.t >> 3) & 1) * 400; if (inPain(own) && q.t > 10) { q.life = 0; } },
  hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 48, oh: 32, ob: 20, crumple: 44, fx: 'ghost', stop: 8 },
};
OBJ[Ob.Clock] = { name: 'clock', w: 32, lo: -30, hi: 32, flying: true, hit: { at: 1, len: 1, lvl: 'M', reach: 0, dmg: 40, oh: 28, ob: 18, kb: 40, fx: 'time', stop: 8, status: (s, a, d) => { d.slow = Math.max(d.slow, 170); emit(s, 'slowed', who(d), d.x, 110 * CM); } } };
OBJ[Ob.Splash] = { name: 'splash', w: 40, lo: 0, hi: 60 };
void statusFreeze; void idiv;
