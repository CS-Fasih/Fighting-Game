// Passive abilities: one per fighter, always on.
import { MAX_HP, St, type Fighter, type Hit, type Match } from './types';
import { clamp, emit, gainMeter, heal, idiv, who } from './kit';
import { ROSTER, moveAt } from './roster';

export const BEAT = 32;                                   // Lullaby's beat, in frames
export const onBeat = (f: number) => { const p = f % BEAT; return p <= 4 || p >= BEAT - 4; };

const id = (f: Fighter) => ROSTER[f.c].id;

/** changes the damage of a hit before it lands */
export function traitDamage(s: Match, a: Fighter, d: Fighter, dmg: number, counter: boolean, b: { power: boolean }): number {
  switch (id(a)) {
    case 'velvet': if (counter) { dmg = idiv(dmg * 115, 100); gainMeter(a, 110); emit(s, 'trait', who(a)); } break;
    case 'sameday': if (a.r0 > 0) dmg = idiv(dmg * 118, 100); break;
    case 'lullaby': if (a.r1) { dmg = idiv(dmg * 120, 100); gainMeter(a, 16); } break;
    case 'suds': if (d.wet > 0) dmg = idiv(dmg * 112, 100); break;
    case 'curfew': if (s.cfg.time && s.timer < 1200) dmg = idiv(dmg * 110, 100); break;
  }
  if (id(d) === 'brine' && d.hp * 2 < MAX_HP) dmg = idiv(dmg * 86, 100);
  return dmg;
}

/** after a hit lands */
export function traitHit(s: Match, a: Fighter, d: Fighter, h: Hit, counter: boolean, b: { power: boolean }) {
  switch (id(a)) {
    case 'joule': if (!b.power && a.r0 < 5) { a.r0++; if (a.r0 === 5) emit(s, 'trait', who(a)); } break;
    case 'broth': a.r0 = clamp(a.r0 + 9, 0, 100); if (a.r1 > 0) d.burn = Math.max(d.burn, 60); break;
    case 'stat': heal(s, a, idiv(h.dmg * 28, 100)); break;
    case 'latch': if (b.power) { a.r0++; emit(s, 'key', who(a), 0, 0, a.r0); if (a.r0 >= 3) { a.r0 = 0; d.seal = Math.max(d.seal, 300); emit(s, 'seal', who(d), d.x, d.y); } } break;
    case 'curfew': { const v = Math.min(d.meter, 45); d.meter -= v; gainMeter(a, v >> 1); break; }
  }
  if (id(d) === 'broth') d.r0 = clamp(d.r0 + 6, 0, 100);
}

/** when a hit is blocked */
export function traitDefend(s: Match, a: Fighter, d: Fighter, h: Hit, b: { proj: boolean }) {
  if (id(d) === 'bramble' && !b.proj && a.hp > 12) { a.hp -= 9; a.red = clamp(a.red + 5, 0, MAX_HP - a.hp); emit(s, 'thorns', who(a), a.x, 0, 9); }
}

/** Dirtnap refuses to stay down, once per match */
export function traitFatal(s: Match, d: Fighter): boolean {
  if (id(d) !== 'dirtnap' || d.h0) return false;
  d.h0 = 1; d.pow = Math.max(d.pow, 300); emit(s, 'undead', who(d), d.x, d.y); return true;
}

export function traitTick(s: Match, f: Fighter, o: Fighter) {
  switch (id(f)) {
    case 'broth':
      if (f.r1 > 0) { f.r1--; if (f.r1 === 0) f.r0 = 0; }
      else if (f.r0 >= 100) { f.r1 = 420; emit(s, 'boil', who(f), f.x, 0); }
      else if (f.r0 > 0 && s.f % 24 === 0) f.r0--;
      break;
    case 'terminus': if (f.r0 === 0) { if (++f.r1 >= 270) { f.r1 = 0; f.r0 = 1; emit(s, 'trait', who(f)); } } break;
    case 'sameday': if (f.st === St.DashF || f.st === St.DashB || f.st === St.Side) f.r0 = 34; else if (f.r0 > 0 && f.st !== St.Atk) f.r0--; else if (f.r0 > 0 && f.st === St.Atk && f.mf > 40) f.r0 = 0; break;
    case 'lullaby': if (f.st === St.Atk && f.mf === 1) { f.r1 = onBeat(s.f) ? 1 : 0; if (f.r1) emit(s, 'beat', who(f), f.x, 0); } break;
  }
  void moveAt; void o;
}
