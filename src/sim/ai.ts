// Computer opponent. It presses the same buttons a player would and only knows what a player could see:
// it needs reaction time, guesses, and on lower levels it makes honest mistakes. It is part of the simulation,
// so online matches with computer partners stay in sync too.
import { BTN, MAX_METER, Ph, St, type AiMem, type Fighter, type Match, type Move } from './types';
import { CM, Ob, clamp, foe, iabs, inPain, mate, rnd, who } from './kit';
import { ROSTER, moveIndex } from './roster';
import { OBJ } from './objects';

export const newAi = (): AiMem => ({ plan: 0, t: 0, hold: 0, dir: 0, seen: -1, cool: 30, step: 0 });

//                    lvl 1   2   3   4   5   6   7   8
const REACT =        [30, 26, 23, 20, 17, 15, 12, 10];
const BLOCK =        [18, 34, 48, 60, 71, 80, 88, 93];
const LOWBLOCK =     [8, 16, 28, 40, 54, 66, 78, 86];
const COMBO =        [20, 38, 55, 68, 80, 90, 96, 99];
const PUNISH =       [10, 24, 42, 58, 72, 84, 93, 97];
const COOL =         [58, 44, 33, 25, 19, 14, 10, 7];
const TECH =         [6, 14, 26, 38, 50, 62, 74, 82];

const P = { None: 0, Hold: 1, DashAtk: 2, JumpAtk: 3, Guard: 4, Fail: 5 };

interface Known { m: Move; cmd: string; reach: number; at: number; w: number }
const BOOK: Known[][] = ROSTER.map((d) => d.moves.filter((m) => m.cmd && !m.air && !m.cmd.startsWith('ff') && m.cmd !== 'gK' && m.cmd !== 'HS').map((m) => {
  const h = m.hits[0]; let go = 0;
  for (const [a, b, cm] of m.go ?? []) go += h ? (cm * clamp(h.at - a + 1, 0, b - a + 1)) / (b - a + 1) : cm;
  const reach = m.grab ? (m.grabReach ?? 56) - d.half + go : (h ? h.reach : 0) - d.half + go;
  const w = m.grab ? (m.cmd === 'PK' ? 12 : m.cmd === 'bPK' ? 4 : 14) : m.use === 'poke' ? 26 : m.use === 'long' || m.use === 'charge' ? 13 : m.tagc ? 7 : m.cmd === 'dP' ? 10 : m.armor ? 5 : m.use ? 0 : 9;
  return { m, cmd: m.cmd, reach: Math.floor(reach), at: h ? h.at : 20, w };
}));

const fw = (f: Fighter) => (f.face > 0 ? BTN.R : BTN.L);
const bw = (f: Fighter) => (f.face > 0 ? BTN.L : BTN.R);

function bits(f: Fighter, cmd: string): number {
  if (cmd === 'HS') return BTN.H | BTN.S;
  let v = 0;
  for (const c of cmd) v |= c === 'P' ? BTN.P : c === 'K' ? BTN.K : c === 'H' ? BTN.H : c === 'S' ? BTN.S : c === 'f' ? fw(f) : c === 'b' ? bw(f) : c === 'd' ? BTN.D : c === 'u' ? BTN.U : 0;
  return v;
}

const free = (f: Fighter) => f.st === St.Idle || f.st === St.WalkF || f.st === St.WalkB || f.st === St.Crouch;
const ATTACKS = BTN.P | BTN.K | BTN.H | BTN.S | BTN.X | BTN.T;

export function aiInput(s: Match, f: Fighter, level: number, m: AiMem): number {
  if (s.ph !== Ph.Fight) return 0;
  const out = think(s, f, clamp(level, 1, 8) - 1, m);
  // buttons need to be let go before they can be pressed again
  return out & ATTACKS && f.inp & out & ATTACKS ? out & ~ATTACKS : out;
}

function think(s: Match, f: Fighter, L: number, m: AiMem): number {
  const o = foe(s, f), D = ROSTER[f.c], O = ROSTER[o.c], t = moveIndex(f.c), book = BOOK[f.c];
  const gap = Math.floor((iabs(o.x - f.x)) / CM) - D.half - O.half;
  const chance = (p: number) => rnd(s, 100) < p;
  if (m.cool > 0) m.cool--;

  // --- being hit, thrown, stuck
  if (f.st === St.Grabbed) { if (f.sf === 2) m.dir = chance(TECH[L]) ? 1 : 0; return m.dir && f.sf === 7 ? BTN.P : 0; }
  if (f.st === St.Frozen || f.st === St.Asleep || f.st === St.Bubble || f.st === St.Rooted) return s.f % (13 - L) === 0 ? BTN.P : 0;
  if (f.st === St.Down) {
    if (f.sf === 23) { const r = rnd(s, 100); m.dir = r < 40 ? BTN.U : r < 62 ? bw(f) : r < 74 ? fw(f) : r < 74 + 5 + L * 2 && gap < 90 ? BTN.K : 0; }
    return f.sf >= 24 ? m.dir : 0;
  }
  if (inPain(f)) { m.plan = P.None; m.cool = Math.max(m.cool, 4); return o.st === St.Atk ? guardFor(s, f, o, L) : 0; }

  // --- our own attack is running: strings, cancels, partner combos
  if (f.st === St.Atk && f.mv >= 0) {
    const mv = D.moves[f.mv];
    const landed = f.res === 1 || f.res === 3;
    if (landed && f.meter >= MAX_METER && !mv.super && f.mf >= (mv.hits[0]?.at ?? 0) + 2 && chance(4 + L * 5)) return BTN.H | BTN.S;
    if (landed && mv.tagc && L >= 3 && mate(s, f).c >= 0 && mate(s, f).hp > 0 && chance(L * 3)) return BTN.T;
    if (mv.next && f.res && !f.q) {
      const nx = mv.next, lastF = nx[0].from;
      if (f.mf === lastF - 1) {
        const go = landed ? chance(COMBO[L]) : chance(30 + L * 3);
        if (go) { let i = rnd(s, nx.length); if (!landed && O.moves) { /* on block prefer lows and mids that open people up */ const low = nx.findIndex((q) => q.cmd[0] === 'd'); if (low >= 0 && chance(45)) i = low; } return bits(f, nx[i].cmd); }
      }
    }
    if (mv.sc && landed && f.mf === (mv.hits[0]?.at ?? 0) + 4 && !(mv.next && chance(70)) && chance(COMBO[L] / 2)) { const k = book.find((b) => b.cmd === 'fS' && b.reach >= gap); if (k) return bits(f, 'fS'); }
    return 0;
  }

  // --- opponent is in the air after a launcher: keep them there
  if (o.st === St.AirHit && free(f) && o.jug < 7) {
    if (m.step === 0) m.step = chance(COMBO[L]) ? 1 : -1;
    if (m.step > 0) {
      const h = Math.floor(o.y / CM);
      if (gap > 46) return fw(f) | (gap > 95 && !(f.inp & BTN.X) ? BTN.X : 0);
      if (h < 135) { const key = o.jug >= 3 && t[D.juggle[2]] !== undefined ? D.juggle[2] : 'P'; const k = key.length > 1 && t[key] !== undefined ? key : 'P'; return bits(f, k); }
      return 0;
    }
  } else if (o.st !== St.AirHit) m.step = 0;

  // --- partner swap when hurt and safe
  const p = mate(s, f);
  if (p.c >= 0 && p.hp > 0 && f.tagCd === 0 && free(f) && gap > 130 && o.st !== St.Atk && f.red > 120 && f.hp < p.hp + 60 && f.hp < 640 && chance(3 + L)) return BTN.T;

  // --- see an attack coming
  if (o.st === St.Atk && o.mv >= 0) {
    const om = O.moves[o.mv];
    if (m.seen !== o.n) {
      m.seen = o.n;
      const h = om.hits[0]; const hitAt = h ? h.at : 0;
      let go = 0; for (const [a, b, cm] of om.go ?? []) { void a; void b; go += cm; }
      const threat = h && (om.grab ? gap <= (om.grabReach ?? 56) + go + 12 : gap + D.half <= h.reach + go + 16);
      if (threat && free(f)) {
        const visible = hitAt >= REACT[L];
        const low = h.lvl === 'L';
        if (om.grab) { m.plan = visible || chance(25 + L * 4) ? P.Guard : P.Fail; m.hold = BTN.D; m.t = 24; if (m.plan === P.Fail) m.t = 0; }
        else if (visible && t.S !== undefined && D.moves[t.S].parry && chance(L * 4)) return bits(f, 'S');
        else if (visible && t.bS !== undefined && D.moves[t.bS].parry && chance(L * 4)) return bits(f, 'bS');
        else if (visible && !h.track && L >= 3 && chance(6 + L * 2)) return BTN.X;
        else if (chance(low ? (visible ? LOWBLOCK[L] : LOWBLOCK[L] / 3) : BLOCK[L])) { m.plan = P.Guard; m.hold = low ? BTN.D | bw(f) : visible && h.lvl === 'H' && L >= 4 && chance(L * 4) ? BTN.D : bw(f); m.t = Math.max(6, om.hits[om.hits.length - 1].at + om.hits[om.hits.length - 1].len); }
        else { m.plan = P.Fail; m.hold = chance(60) ? fw(f) : low ? 0 : fw(f); m.t = hitAt + 2; }
      }
    }
    // the opponent's move is over its active part: punish it
    const last = om.hits[om.hits.length - 1];
    if (last && o.mf >= last.at + last.len && free(f) && (o.res === 2 || !o.res)) {
      const left = om.total - o.mf;
      if (m.plan === P.Guard || m.plan === P.None) {
        if (left >= 4 && chance(PUNISH[L] / 4 + 4)) { const k = punish(book, gap, left); if (k) { m.plan = P.None; m.t = 0; m.cool = 10; return bits(f, k.cmd); } }
      }
    }
  }
  // projectiles and traps
  if (free(f)) for (const q of s.ob) {
    if (q.life <= 0 || s.fs[q.own].team === f.team) continue;
    const def = OBJ[q.k], dx = (q.x - f.x) * f.face / CM;
    if (def.flying && dx > -20) {
      const eta = q.vx ? Math.floor((iabs(q.x - f.x) - 30 * CM) / Math.max(60, iabs(q.vx))) : 99;
      if (eta < 24 && eta >= 0 && m.seen !== 100000 + q.t * 0 + q.k) { m.seen = 100000 + q.k; if (chance(BLOCK[L])) { const r = rnd(s, 10); if (r < 2 && gap > 120) { m.plan = P.Hold; m.hold = BTN.U | fw(f); m.t = 3; } else if (r < 5 && def.hit?.lvl === 'H') { m.plan = P.Guard; m.hold = BTN.D; m.t = eta + 12; } else { m.plan = P.Guard; m.hold = bw(f); m.t = eta + 14; } } }
    }
    if ((q.k === Ob.Hand || q.k === Ob.Door) && dx > -60 && dx < 60 && q.t === Math.min(30, REACT[L]) && chance(LOWBLOCK[L])) { m.plan = P.Hold; m.hold = q.k === Ob.Hand ? BTN.D | bw(f) : bw(f); m.t = 26; }
  }

  // --- carry on with the current plan
  if (m.plan === P.DashAtk) {
    if (f.st === St.DashF) { const k = book.length && t.ffK !== undefined && m.dir ? 'K' : 'P'; const mv = D.moves[t['ff' + k]]; const r = mv.hits[0].reach - D.half + 40; if (f.sf >= 5 && gap <= r) { m.plan = P.None; m.cool = 20; return fw(f) | bits(f, k); } if (f.sf > 40) m.plan = P.None; return fw(f); }
    if (free(f) && m.t-- > 0) return fw(f) | BTN.X; m.plan = P.None;
  }
  if (m.plan === P.JumpAtk) {
    if (f.st === St.Air) { if (f.vy < 260 && gap < 70 && !f.airUsed) { m.plan = P.None; return m.dir ? BTN.H : BTN.K; } return fw(f); }
    if (f.st === St.PreJump) return BTN.U | fw(f);
    if (m.t-- > 0) return BTN.U | fw(f); m.plan = P.None;
  }
  if (m.t > 0 && m.plan !== P.None) { m.t--; if (m.t === 0) { const was = m.plan; m.plan = P.None; if (was === P.Fail) m.cool = 0; } return m.hold; }
  if (!free(f)) return 0;
  // thinking time between ideas; standing still guards against highs and mids
  if (m.cool > 0) return m.dir && gap > 30 ? (m.dir > 0 ? fw(f) : bw(f)) : 0;

  // --- pick an idea
  m.cool = 2 + rnd(s, COOL[L]); m.dir = 0;
  const r = rnd(s, 100), aggressive = 40 + L * 5 + (o.hp < 250 ? 10 : 0) + (inPain(o) ? 20 : 0);
  if (o.st === St.Down || o.st === St.GetUp) {
    if (gap > 80) { m.dir = 1; return fw(f); }
    if (r < 35) { m.plan = P.Hold; m.hold = 0; m.t = 14; return 0; }
  }
  // finisher when it can reach
  if (f.meter >= MAX_METER && t.HS !== undefined && !f.seal) { const mv = D.moves[t.HS]; const reach = mv.hits[0].reach - D.half + 40; if (gap <= reach && (o.st === St.Atk || o.st === St.Land || chance(3 + L)) && chance(12 + L * 5)) return BTN.H | BTN.S; }

  // support powers
  if (gap > 150 && !f.seal) for (const k of book) {
    const u = k.m.use; if (!u || (k.m.cost ?? 0) > f.meter) continue;
    if (u === 'heal' && ((k.cmd === 'dS' && D.id === 'curfew') ? f.hp < 600 && f.red > 60 : f.red > 130) && chance(22)) return bits(f, k.cmd);
    if (u === 'buff' && f.pow === 0 && chance(9 + L)) return bits(f, k.cmd);
    if (u === 'trap' && chance(12) && !s.ob.some((q) => q.life > 0 && q.own === who(f) && q.k !== Ob.Bolt)) return bits(f, k.cmd);
    if (u === 'proj' && chance(16 + L)) return bits(f, k.cmd);
  }

  if (gap > 170) {
    if (r < 40) { m.plan = P.DashAtk; m.dir = rnd(s, 2); m.t = 4; return fw(f) | BTN.X; }
    if (r < 48) { m.plan = P.JumpAtk; m.dir = rnd(s, 2); m.t = 3; return BTN.U | fw(f); }
    m.plan = P.Hold; m.hold = r < 90 ? fw(f) : 0; m.t = 8 + rnd(s, 22); return m.hold;
  }
  if (r >= aggressive + 25) {   // step back, wait, sidestep
    const k = rnd(s, 10);
    if (k < 3) { m.plan = P.Hold; m.hold = bw(f); m.t = 8 + rnd(s, 16); return m.hold; }
    if (k < 5) return bw(f) | BTN.X;
    if (k < 6) return BTN.X;
    m.plan = P.Hold; m.hold = k < 7 ? BTN.D | bw(f) : 0; m.t = 6 + rnd(s, 18); return m.hold;
  }
  // choose an attack that reaches, preferring ones that only just do
  let total = 0; const opts: Known[] = [];
  for (const k of book) {
    if (!k.w || k.reach < gap || k.reach > gap + 130 || (k.m.cost ?? 0) > f.meter || (f.seal && k.cmd.includes('S'))) continue;
    if (k.m.grab && o.st === St.Crouch) continue;
    total += k.w; opts.push(k);
  }
  if (!opts.length || r > 88) {
    if (gap > 45) { if (chance(26)) { m.plan = P.DashAtk; m.dir = rnd(s, 2); m.t = 4; return fw(f) | BTN.X; } if (chance(7)) { m.plan = P.JumpAtk; m.dir = rnd(s, 2); m.t = 3; return BTN.U | fw(f); } }
    m.plan = P.Hold; m.hold = fw(f); m.t = 6 + rnd(s, 12); return m.hold;
  }
  let w = rnd(s, total);
  for (const k of opts) { w -= k.w; if (w < 0) return bits(f, k.cmd); }
  return 0;
}

/** strongest thing that connects before the opponent recovers */
function punish(book: Known[], gap: number, left: number): Known | null {
  let best: Known | null = null, score = -1;
  for (const k of book) {
    if (!k.m.hits.length || k.reach < gap || k.at > left || (k.m.cost ?? 0) > 0) continue;
    const v = (k.m.tagc ? 200 : 0) + k.m.hits[0].dmg + (k.m.grab ? -100 : 0);
    if (v > score) { score = v; best = k; }
  }
  return best;
}

/** while stuck in block: guess the height of the next hit */
function guardFor(s: Match, f: Fighter, o: Fighter, L: number): number {
  const om = ROSTER[o.c].moves[o.mv]; const h = om?.hits[0];
  if (!h) return 0;
  return h.lvl === 'L' && (h.at >= REACT[L] - 4 || rnd(s, 100) < LOWBLOCK[L] / 3) ? BTN.D | bw(f) : bw(f);
}
