import { BTN, M, MAX_HP, MAX_METER, Ph, St, type Fighter, type Hit, type Match, type MatchCfg, type Move, type Obj } from './types';
import { CM, MAX_GAP, Ob, STAGE, U, act, airborne, clamp, emit, foe, gainMeter, iabs, idiv, inPain, mate, rnd, setSt, spawn, who } from './kit';
import { ROSTER, moveIndex, type CmdTable } from './roster';
import { OBJ } from './objects';
import { traitDamage, traitDefend, traitFatal, traitHit, traitTick } from './traits';
import { aiInput, newAi } from './ai';

export const INTRO_FIRST = 190, INTRO_NEXT = 100, KO_LEN = 130, ROUND_END = 170;
const GRAV = 56, JGRAV = 43, BUF = 9;
const SCALE = [100, 100, 86, 76, 66, 57, 50, 44, 38, 33, 29, 26];

// ---------------------------------------------------------------- creating, copying, hashing

function newFighter(c: number, team: number, slot: number): Fighter {
  return {
    c, team, slot, x: 0, y: 0, vx: 0, vy: 0, face: team ? -1 : 1, hp: c < 0 ? 0 : MAX_HP, red: 0, meter: 0, st: St.Bench, sf: 0, mv: -1, mf: 0, hm: 0, res: 0, q: 0,
    stun: 0, stop: 0, combo: 0, cdmg: 0, jug: 0, used: 0, kbv: 0, inp: 0, prev: 0, bP: 0, bK: 0, bH: 0, bS: 0, bX: 0, bT: 0, tapF: 0, tapB: 0, tapD: 0,
    inv: 0, burn: 0, pois: 0, slow: 0, seal: 0, pow: 0, spd: 0, wet: 0, r0: 0, r1: 0, r2: 0, r3: 0, tagCd: 0, airUsed: 0, guardT: 0, hl: 0, hs: 0, n: 0, h0: 0, h1: 0,
  };
}

export function createMatch(cfg: MatchCfg): Match {
  const s: Match = {
    f: 0, rng: (cfg.seed | 0) || 0x5eed, ph: Ph.Intro, pf: 0, round: 1, w0: 0, w1: 0, timer: 0, a0: 0, a1: 0, o: cfg.owner.slice(),
    fs: [0, 1, 2, 3].map((i) => newFighter(cfg.chars[i], i >> 1, i & 1)), ob: [], ai: [0, 1, 2, 3].map(newAi),
    freeze: 0, freezeBy: -1, stopT: 0, stopBy: -1, winner: -1, perfect: 0, hist: new Array(48).fill(0), ev: [], cfg,
  };
  resetRound(s);
  return s;
}

function resetRound(s: Match) {
  s.ph = Ph.Intro; s.pf = 0; s.timer = s.cfg.time * 60; s.a0 = 0; s.a1 = 0; s.freeze = 0; s.stopT = 0; s.stopBy = -1; s.ob.length = 0; s.perfect = 0;
  for (const f of s.fs) {
    if (f.c < 0) continue;
    const meter = f.meter, fresh = newFighter(f.c, f.team, f.slot);
    Object.assign(f, fresh); f.meter = meter;
    f.hp = idiv(MAX_HP * (s.cfg.hp?.[who(f)] ?? 100), 100);
    const on = f.slot === 0;
    f.x = (on ? 115 : 800) * CM * (f.team ? 1 : -1); f.st = on ? St.Intro : St.Bench;
  }
  for (let i = 0; i < 48; i++) s.hist[i] = i % 4 === 0 ? s.fs[0].x : i % 4 === 1 ? s.fs[2].x : MAX_HP;
}

export function copyMatch(dst: Match, src: Match): Match {
  dst.f = src.f; dst.rng = src.rng; dst.ph = src.ph; dst.pf = src.pf; dst.round = src.round; dst.w0 = src.w0; dst.w1 = src.w1; dst.timer = src.timer;
  dst.a0 = src.a0; dst.a1 = src.a1; dst.freeze = src.freeze; dst.freezeBy = src.freezeBy; dst.stopT = src.stopT; dst.stopBy = src.stopBy; dst.winner = src.winner; dst.perfect = src.perfect;
  for (let i = 0; i < 4; i++) { Object.assign(dst.fs[i], src.fs[i]); Object.assign(dst.ai[i], src.ai[i]); dst.o[i] = src.o[i]; }
  while (dst.ob.length < src.ob.length) dst.ob.push({} as Obj);
  dst.ob.length = src.ob.length;
  for (let i = 0; i < src.ob.length; i++) Object.assign(dst.ob[i], src.ob[i]);
  for (let i = 0; i < 48; i++) dst.hist[i] = src.hist[i];
  dst.cfg = src.cfg;
  return dst;
}

/** 32-bit fingerprint; online players compare it to prove both phones run the same fight */
export function hashMatch(s: Match): number {
  let h = 0x811c9dc5 | 0;
  const add = (v: number) => { h = Math.imul(h ^ (v | 0), 0x01000193); };
  add(s.f); add(s.rng); add(s.ph); add(s.pf); add(s.round); add(s.w0); add(s.w1); add(s.timer); add(s.a0); add(s.a1); add(s.freeze); add(s.stopT);
  for (const f of s.fs) { if (f.c < 0) continue; for (const k of HASHED) add(f[k] as number); }
  for (const q of s.ob) { if (q.life <= 0) continue; add(q.k); add(q.x); add(q.y); add(q.vx); add(q.t); add(q.life); }
  return h >>> 0;
}
const HASHED: (keyof Fighter)[] = ['x', 'y', 'vx', 'vy', 'face', 'hp', 'red', 'meter', 'st', 'sf', 'mv', 'mf', 'hm', 'res', 'stun', 'stop', 'combo', 'jug', 'used', 'inv', 'burn', 'pois', 'slow', 'seal', 'pow', 'spd', 'r0', 'r1', 'r2', 'r3'];

// ---------------------------------------------------------------- input

const fwd = (f: Fighter) => (f.face > 0 ? BTN.R : BTN.L);
const bck = (f: Fighter) => (f.face > 0 ? BTN.L : BTN.R);
const holdF = (f: Fighter) => (f.inp & fwd(f)) !== 0 && (f.inp & bck(f)) === 0;
const holdB = (f: Fighter) => (f.inp & bck(f)) !== 0 && (f.inp & fwd(f)) === 0;
const holdD = (f: Fighter) => (f.inp & BTN.D) !== 0;
const holdU = (f: Fighter) => (f.inp & BTN.U) !== 0;

function readInput(f: Fighter, raw: number) {
  f.prev = f.inp; f.inp = raw;
  const p = raw & ~f.prev;
  f.bP = p & BTN.P ? BUF : f.bP > 0 ? f.bP - 1 : 0; f.bK = p & BTN.K ? BUF : f.bK > 0 ? f.bK - 1 : 0;
  f.bH = p & BTN.H ? BUF : f.bH > 0 ? f.bH - 1 : 0; f.bS = p & BTN.S ? BUF : f.bS > 0 ? f.bS - 1 : 0;
  f.bX = p & BTN.X ? BUF : f.bX > 0 ? f.bX - 1 : 0; f.bT = p & BTN.T ? BUF : f.bT > 0 ? f.bT - 1 : 0;
  // double taps: forward / back = dash, down = sidestep
  const tap = (bit: number, k: 'tapF' | 'tapB' | 'tapD') => {
    if (p & bit) { if (f[k] > 0) { f.bX = BUF; f[k] = 0; } else f[k] = 13; } else if (f[k] > 0) f[k]--;
  };
  tap(fwd(f), 'tapF'); tap(bck(f), 'tapB'); tap(BTN.D, 'tapD');
}
function clearBuf(f: Fighter) { f.bP = f.bK = f.bH = f.bS = f.bX = f.bT = 0; }

// ---------------------------------------------------------------- moves

export const moveOf = (f: Fighter): Move | null => (f.mv >= 0 ? ROSTER[f.c].moves[f.mv] : null);

export function startMove(s: Match, f: Fighter, i: number) {
  const m = ROSTER[f.c].moves[i];
  if (f.y <= 0 && f.st !== St.Atk) faceFoe(f, foe(s, f));
  f.mv = i; f.mf = 0; f.hm = 0; f.res = 0; f.q = 0; f.n = (f.n + 1) & 0xffff; f.vx = 0;
  setSt(f, St.Atk); clearBuf(f);
  if (m.cost) f.meter -= m.cost;
  if (m.super) { f.meter = 0; s.freeze = 44; s.freezeBy = who(f); f.inv = 14; emit(s, 'super', who(f), f.x, 120 * CM, i, m.name); }
  else emit(s, 'move', who(f), f.x, f.y, i, m.key);
}

function dirOf(f: Fighter): string { return holdU(f) ? 'u' : holdD(f) ? 'd' : holdF(f) ? 'f' : holdB(f) ? 'b' : ''; }

function pick(t: CmdTable, f: Fighter, btn: string, pre: string): number {
  const d = dirOf(f);
  if (pre) { const i = t[pre + btn]; if (i !== undefined) return i; if (pre === 'j') return -1; }
  // down+forward / down+back fall back to down, then to the plain button
  for (const k of [d + btn, (holdF(f) ? 'f' : holdB(f) ? 'b' : '') + btn, btn]) { const i = t[k]; if (i !== undefined) return i; }
  return -1;
}

const overtime = (f: Fighter) => f.hp * 4 <= MAX_HP;

/** try to start something from the buttons in the buffer */
function tryAct(s: Match, f: Fighter, pre = ''): boolean {
  const t = moveIndex(f.c);
  if (f.bH && f.bS && !pre.startsWith('j') && t.HS !== undefined && f.meter >= MAX_METER && !f.seal) { startMove(s, f, t.HS); return true; }
  if (f.bT && !pre && tryTag(s, f, false)) return true;
  if (f.bP && f.bK && !pre.startsWith('j')) { const i = holdB(f) && t.bPK !== undefined ? t.bPK : t.PK; if (i !== undefined) { startMove(s, f, i); return true; } }
  if (f.bS) {
    if (f.seal > 0) { f.bS = 0; emit(s, 'sealed', who(f), f.x, 150 * CM); }
    else {
      const i = pick(t, f, 'S', pre);
      if (i >= 0) { const m = ROSTER[f.c].moves[i]; if ((m.cost ?? 0) <= f.meter) { startMove(s, f, i); return true; } f.bS = 0; emit(s, 'nometer', who(f), f.x, 150 * CM); }
    }
  }
  for (const [b, k] of [[f.bH, 'H'], [f.bK, 'K'], [f.bP, 'P']] as [number, string][]) {
    if (!b) continue;
    const i = pick(t, f, k, pre);
    if (i >= 0) { startMove(s, f, i); return true; }
  }
  return false;
}

function tryDash(s: Match, f: Fighter): boolean {
  if (!f.bX) return false;
  f.bX = 0; f.mv = -1;
  if (holdF(f)) { setSt(f, St.DashF); emit(s, 'dash', who(f), f.x, 0, 1); }
  else if (holdB(f)) { setSt(f, St.DashB); f.inv = Math.max(f.inv, 5); emit(s, 'dash', who(f), f.x, 0, -1); }
  else { setSt(f, St.Side); f.r3 = f.r3 ? 0 : 1; emit(s, 'side', who(f), f.x, 0); }
  return true;
}

// ---------------------------------------------------------------- partner swap

export function canTag(s: Match, f: Fighter): boolean { const p = mate(s, f); return p.c >= 0 && p.hp > 0 && f.tagCd <= 0 && f.y <= 0; }

function tryTag(s: Match, f: Fighter, assault: boolean): boolean {
  if (!canTag(s, f)) { f.bT = 0; return false; }
  const p = mate(s, f), o = foe(s, f);
  p.face = f.face; p.y = 0; p.vy = 0; p.vx = 0; p.combo = p.jug = p.used = 0; p.mv = -1; p.stop = 0; p.inv = 8;
  // the partner runs in from behind; after a launcher they arrive right next to the falling opponent
  const goal = assault ? o.x - f.face * 95 * CM : f.x;
  p.x = clamp(goal - f.face * 230 * CM, -STAGE - 200 * CM, STAGE + 200 * CM);
  p.vx = idiv(goal - p.x, assault ? 12 : 17);
  setSt(p, St.TagIn); p.r2 = p.c >= 0 ? p.r2 : 0; p.guardT = assault ? 12 : 17;
  p.inp = f.inp; p.prev = f.inp; clearBuf(p); p.tagCd = 110;
  setSt(f, St.TagOut); clearBuf(f); f.mv = -1; f.vx = 0; f.tagCd = 60;
  if (f.team) s.a1 = p.slot; else s.a0 = p.slot;
  emit(s, 'tag', who(p), f.x, 100 * CM, assault ? 1 : 0);
  return true;
}

// ---------------------------------------------------------------- per-frame fighter update

function faceFoe(f: Fighter, o: Fighter) { if (o.x !== f.x) f.face = o.x > f.x ? 1 : -1; }

function toNeutral(f: Fighter) { setSt(f, f.y > 0 ? St.Air : holdD(f) ? St.Crouch : St.Idle); f.mv = -1; f.combo = f.jug = f.used = 0; }

function walkSpeed(f: Fighter, back: boolean): number {
  const d = ROSTER[f.c]; let v = back ? d.back : d.walk;
  if (f.spd > 0) v = idiv(v * 135, 100); if (f.wet > 0) v = idiv(v * 55, 100);
  return v;
}

function updateFighter(s: Match, f: Fighter, o: Fighter) {
  const d = ROSTER[f.c];
  f.sf++;
  if (f.inv > 0) f.inv--;
  switch (f.st) {
    case St.Idle: case St.WalkF: case St.WalkB: case St.Crouch: {
      faceFoe(f, o); f.vx = 0;
      if (f.combo) f.combo = f.jug = f.used = 0;
      if (tryAct(s, f) || tryDash(s, f)) return;
      if (holdU(f)) { setSt(f, St.PreJump); f.r2 = 0; f.vx = holdF(f) ? 1 : holdB(f) ? -1 : 0; return; }
      const want = holdD(f) ? St.Crouch : holdF(f) ? St.WalkF : holdB(f) ? St.WalkB : St.Idle;
      if (want !== f.st) setSt(f, want);
      if (f.st === St.WalkF) f.x += walkSpeed(f, false) * f.face;
      else if (f.st === St.WalkB) f.x -= walkSpeed(f, true) * f.face;
      return;
    }
    case St.DashF: {
      const v = idiv(d.dash * CM, 16) * (f.spd > 0 ? 125 : 100);
      f.x += idiv(v, f.wet > 0 ? 160 : 100) * f.face;
      if (f.sf >= 4 && tryAct(s, f, 'ff')) return;
      if (f.sf >= 15 && !holdF(f)) toNeutral(f);
      else if (f.sf >= 15 && holdD(f)) toNeutral(f);
      else if (f.sf >= 15 && holdU(f)) { setSt(f, St.PreJump); f.vx = 2; }
      return;
    }
    case St.DashB: {
      if (f.sf <= 14) f.x -= idiv(idiv(d.dash * CM * 80, 100), 14) * f.face;
      if (f.sf >= 15 && (tryAct(s, f) || tryDash(s, f))) return;
      if (f.sf >= 20) toNeutral(f);
      return;
    }
    case St.Side: {
      if (f.sf >= 11 && tryAct(s, f)) return;
      if (f.sf >= 22) { faceFoe(f, o); toNeutral(f); }
      return;
    }
    case St.PreJump: {
      if (f.sf >= 4) { const k = f.vx; setSt(f, St.Air); f.vy = 1010; f.vx = k * f.face * (k === 2 ? 210 : 270); f.airUsed = 0; emit(s, 'jump', who(f), f.x, 0); }
      return;
    }
    case St.Air: {
      if (!f.airUsed && tryAct(s, f, 'j')) { f.airUsed = 1; return; }
      f.x += f.vx; f.y += f.vy; f.vy -= GRAV;
      if (f.y <= 0) { f.y = 0; f.vx = 0; f.vy = 0; setSt(f, St.Land); emit(s, 'land', who(f), f.x, 0, 0); }
      return;
    }
    case St.Land: { if (f.sf >= 4) { faceFoe(f, o); toNeutral(f); } return; }
    case St.Atk: updateMove(s, f, o); return;
    case St.BlockS: case St.BlockC: {
      slide(s, f, o);
      if (--f.stun <= 0) toNeutral(f);
      return;
    }
    case St.HitS: case St.HitC: {
      slide(s, f, o);
      if (--f.stun <= 0) toNeutral(f);
      return;
    }
    case St.AirHit: {
      f.x += f.vx; f.y += f.vy; f.vy -= JGRAV - 2 + f.jug * 3;
      const wall = STAGE - d.half * CM;
      if (iabs(f.x) >= wall && f.used & U.Blow && !(f.used & U.Splat) && f.vx * f.x > 0 && iabs(f.vx) > 150 && f.y > 12 * CM) {
        f.used |= U.Splat; f.x = f.x > 0 ? wall : -wall; f.vx = f.vy = 0; setSt(f, St.Splat, 44); emit(s, 'wall', who(f), f.x, f.y + 90 * CM); return;
      }
      if (f.y <= 0) {
        f.y = 0;
        if (f.vy <= -700 && f.used & U.Bound && !(f.used & 512)) { f.used |= 512; f.vy = 830; f.vx = idiv(f.vx, 2); emit(s, 'bounce', who(f), f.x, 0); return; }
        f.vx = idiv(f.vx, 3); f.vy = 0; setSt(f, St.Down); f.inv = 0; emit(s, 'fall', who(f), f.x, 0);
      }
      return;
    }
    case St.Splat: { f.y = Math.max(0, f.y - 55); if (--f.stun <= 0) { setSt(f, St.AirHit); f.vx = -f.face * -30; f.vy = 0; if (f.y <= 0) f.y = 1; } return; }
    case St.Crumple: { if (--f.stun <= 0) { setSt(f, St.Down); f.sf = 8; } return; }
    case St.Frozen: case St.Asleep: case St.Rooted: {
      // mashing wakes you up sooner
      if (f.inp & ~f.prev) f.stun -= 3;
      if (f.y > 0) { f.y = Math.max(0, f.y + f.vy); f.vy -= JGRAV; }
      if (--f.stun <= 0) { f.vy = 0; toNeutral(f); f.inv = 6; }
      return;
    }
    case St.Bubble: {
      if (f.inp & ~f.prev) f.stun -= 3;
      f.y = f.y < 70 * CM ? f.y + 90 : f.y;
      if (--f.stun <= 0) { setSt(f, St.AirHit); f.vx = 0; f.vy = 0; emit(s, 'pop', who(f), f.x, f.y + 90 * CM); }
      return;
    }
    case St.Down: {
      f.x += f.vx; f.vx = idiv(f.vx * 80, 100);
      if (f.sf < 24) return;
      const t = moveIndex(f.c);
      if ((f.bK || f.bH) && t.gK !== undefined) { faceFoe(f, o); startMove(s, f, t.gK); f.inv = 12; f.combo = f.jug = f.used = 0; return; }
      if (holdB(f)) { setSt(f, St.GetUp); f.r2 = -1; f.inv = 24; return; }
      if (holdF(f)) { setSt(f, St.GetUp); f.r2 = 1; f.inv = 20; return; }
      if (holdU(f) || f.bP || f.bX || f.sf > 40) { setSt(f, St.GetUp); f.r2 = 0; f.inv = 20; }
      return;
    }
    case St.GetUp: {
      if (f.r2 && f.sf < 18) f.x += f.face * f.r2 * 620;
      if (f.sf >= 22) { f.r2 = 0; faceFoe(f, o); toNeutral(f); }
      return;
    }
    case St.Grab: {
      const g = moveOf(f)!.grab!;
      if (f.sf >= g.dur + 16) { faceFoe(f, o); toNeutral(f); }
      return;
    }
    case St.TagIn: {
      if (f.sf <= f.guardT) f.x += f.vx;
      if (f.sf >= f.guardT - 2 && tryAct(s, f)) return;
      if (f.sf >= f.guardT + 3) { f.vx = 0; faceFoe(f, o); toNeutral(f); }
      return;
    }
  }
}

/** knockback along the floor; at the wall the attacker is pushed away instead */
function slide(s: Match, f: Fighter, o: Fighter) {
  if (!f.kbv) return;
  const wall = STAGE - ROSTER[f.c].half * CM;
  const nx = f.x + f.kbv;
  if (iabs(nx) > wall) { const over = iabs(nx) - wall; f.x = nx > 0 ? wall : -wall; if (o.y <= 0 && o.st !== St.Grab) o.x -= (f.kbv > 0 ? 1 : -1) * over; }
  else f.x = nx;
  f.kbv = idiv(f.kbv * 84, 100); if (iabs(f.kbv) < 12) f.kbv = 0;
}

const matchCmd = (f: Fighter, cmd: string): boolean => {
  const b = cmd[cmd.length - 1], d = cmd.length > 1 ? cmd[0] : '';
  const on = b === 'P' ? f.bP : b === 'K' ? f.bK : b === 'H' ? f.bH : f.bS;
  if (!on) return false;
  return d === '' || (d === 'f' ? holdF(f) : d === 'b' ? holdB(f) : d === 'd' ? holdD(f) : holdU(f));
};

function updateMove(s: Match, f: Fighter, o: Fighter) {
  const m = moveOf(f)!; const k = ++f.mf;
  // late second button turns a jab into a throw
  if (k <= 4 && !m.air && f.y <= 0 && (m.cmd.endsWith('P') || m.cmd.endsWith('K')) && m.cmd !== 'PK') {
    const t = moveIndex(f.c); if ((f.bK && m.cmd.endsWith('P')) || (f.bP && m.cmd.endsWith('K'))) { startMove(s, f, holdB(f) && t.bPK !== undefined ? t.bPK : t.PK!); return; }
  }
  if (m.go) for (const [a, b, cm] of m.go) if (k >= a && k <= b) f.x += idiv(cm * CM, b - a + 1) * f.face;
  if (m.hop && k === m.hop[0]) { f.vx = m.hop[1] * f.face; f.vy = m.hop[2]; f.y = Math.max(f.y, 1); emit(s, 'jump', who(f), f.x, 0); }
  if (f.y > 0) {
    f.x += f.vx; f.y += f.vy; f.vy -= GRAV;
    if (f.y <= 0) { f.y = 0; f.vx = 0; f.vy = 0; if (m.air) { setSt(f, St.Land); f.mv = -1; emit(s, 'land', who(f), f.x, 0, 1); return; } emit(s, 'land', who(f), f.x, 0, 1); }
  }
  const fn = m.on?.[k]; if (fn) fn(s, f, o);
  if (f.st !== St.Atk || f.mf !== k) return;                          // a script moved us somewhere else

  // throws
  if (m.grab && k >= m.hits[0].at && k < m.hits[0].at + m.hits[0].len && !f.res) {
    const gap = (o.x - f.x) * f.face - ROSTER[o.c].half * CM;
    const open = o.y <= 0 && !o.inv && !inPain(o) && o.st !== St.BlockS && o.st !== St.BlockC && o.st !== St.Down && o.st !== St.GetUp && o.st !== St.Grab && o.st !== St.Grabbed && o.st !== St.PreJump && o.st !== St.TagIn && o.st !== St.Cine;
    const duck = o.st === St.Crouch || (o.st === St.Atk && isLow(o));
    if (open && !duck && !(o.st === St.Side && o.sf >= 3 && o.sf <= 15) && gap <= (m.grabReach ?? 60) * CM && gap > -40 * CM) {
      f.res = 1; setSt(f, St.Grab); setSt(o, St.Grabbed); o.mv = -1; o.vx = o.vy = o.kbv = 0; f.kbv = 0; o.combo = o.jug = o.used = 0; o.face = -f.face;
      emit(s, 'grab', who(f), (f.x + o.x) / 2 | 0, 120 * CM, f.mv); return;
    }
  }

  // strings
  if (m.next) for (let i = 0; i < m.next.length; i++) {
    const nx = m.next[i];
    if (!f.q && k <= nx.till && k >= nx.from - 14 && matchCmd(f, nx.cmd)) { f.q = i + 1; clearBuf(f); }
  }
  if (f.q) { const nx = m.next![f.q - 1]; if (k >= nx.from && (!nx.onHit || f.res === 1 || f.res === 3)) { startMove(s, f, moveIndex(f.c)['>' + nx.to]); return; } if (nx.onHit && k > nx.till) f.q = 0; }

  // cancels: light normals into powers, anything that lands into the finisher, launchers into the partner
  if (f.res && f.y <= 0) {
    const landed = f.res === 1 || f.res === 3, first = m.hits[0];
    const t = moveIndex(f.c);
    if (landed && !m.super && f.bH && f.bS && f.meter >= MAX_METER && t.HS !== undefined && !f.seal) { startMove(s, f, t.HS); return; }
    if (landed && m.tagc && f.bT && tryTag(s, f, true)) return;
    if (m.sc && f.bS && first && k <= first.at + first.len + 12 && !f.seal) { const i = pick(t, f, 'S', ''); if (i >= 0 && (ROSTER[f.c].moves[i].cost ?? 0) <= f.meter) { startMove(s, f, i); return; } }
  }
  if (k >= m.total) { if (f.y > 0) { setSt(f, St.Air); f.mv = -1; f.airUsed = 1; } else { faceFoe(f, o); toNeutral(f); } }
}

const isLow = (f: Fighter) => { const m = moveOf(f); return !!m?.low && f.mf >= m.low[0] && f.mf <= m.low[1]; };
const crouching = (f: Fighter) => f.st === St.Crouch || f.st === St.BlockC || f.st === St.HitC || (f.st === St.Atk && isLow(f));

// ---------------------------------------------------------------- hitting things

/** 0 = not guarding, 1 = high guard, 2 = low guard */
function guard(f: Fighter, open = false): number {
  const ok = f.st === St.Idle || f.st === St.WalkB || f.st === St.Crouch || f.st === St.BlockS || f.st === St.BlockC;
  if (!ok || f.y > 0 || (open && f.team === 1 && !holdB(f))) return 0;
  if (f.st !== St.BlockS && f.st !== St.BlockC && holdF(f)) return 0;
  return holdD(f) || f.st === St.Crouch ? 2 : 1;
}

function connects(a: { x: number; face: number }, d: Fighter, h: Hit): boolean {
  const def = ROSTER[d.c];
  const dx = (d.x - a.x) * a.face;
  if (dx < -45 * CM || dx - def.half * CM > h.reach * CM) return false;
  if (d.inv > 0 || d.st === St.Bench || d.st === St.Grab || d.st === St.Grabbed || d.st === St.Cine || d.st === St.GetUp) return false;
  if (d.st === St.TagOut && d.sf > 7) return false;
  if (d.st === St.Down) return !!h.otg && d.sf < 30;
  if (d.st === St.Side && d.sf >= 3 && d.sf <= 15 && !h.track) return false;
  if (d.y > 0) return d.y <= (h.hi ?? (h.lvl === 'H' ? 175 : h.lvl === 'M' ? 135 : 34)) * CM && d.y >= (h.lo ?? 0) * CM;
  if (h.lvl === 'H' && crouching(d) && d.st !== St.HitC) return false;
  return true;
}

export interface Blow { face: number; remain: number; proj: boolean; power: boolean; x: number; }

/** returns 1 hit, 2 blocked, 3 counter hit, 4 absorbed by armour, 5 parried */
export function strike(s: Match, a: Fighter, d: Fighter, h: Hit, b: Blow): number {
  const A = ROSTER[a.c], D = ROSTER[d.c];
  const wd = who(d), hy = d.y + (h.lvl === 'L' ? 22 : h.lvl === 'M' ? 98 : 142) * CM;
  const fx = h.fx ?? (h.dmg >= 90 ? 'heavy' : 'hit');
  const hx = d.x - b.face * idiv(D.half * CM, 2);

  // parry stances
  const dm = moveOf(d);
  if (d.st === St.Atk && dm?.parry && d.mf >= dm.parry.from && d.mf <= dm.parry.till && !h.unblock) {
    if (!b.proj) { setSt(a, St.HitS, 40); a.kbv = 0; a.mv = -1; a.stop = 8; }
    emit(s, 'parry', wd, hx, hy, 0, dm.parry.to);
    startMove(s, d, moveIndex(d.c)['>' + dm.parry.to]); d.stop = 8; d.inv = 8; return 5;
  }

  const g = h.unblock ? 0 : guard(d, s.cfg.open);
  const blocked = d.y <= 0 && ((g === 1 && h.lvl !== 'L') || (g === 2 && h.lvl === 'L'));
  const stop = h.stop ?? (h.dmg >= 90 ? 11 : h.dmg >= 60 ? 8 : 6);

  if (blocked) {
    const cr = g === 2;
    setSt(d, cr ? St.BlockC : St.BlockS, Math.max(5, b.remain + h.ob)); d.mv = -1; d.guardT = 12;
    d.kbv = (h.bkb ?? 95) * b.face; d.stop = Math.max(4, stop - 2); if (!b.proj) a.stop = d.stop;
    if (b.power) d.hp = Math.max(1, d.hp - idiv(h.dmg * 8, 100));
    gainMeter(a, 14); gainMeter(d, 9);
    traitDefend(s, a, d, h, b);
    emit(s, 'block', wd, hx, hy, h.dmg, fx); return 2;
  }

  // armour: soak the damage, keep going (lows and throws beat it)
  const arm = d.st === St.Atk && dm?.armor && d.mf >= dm.armor[0] && d.mf <= dm.armor[1] && h.lvl !== 'L' && !h.unblock;
  const passive = !arm && D.id === 'terminus' && d.r0 > 0 && (d.st === St.WalkF || d.st === St.DashF) && h.lvl !== 'L' && h.dmg < 110;
  const counter = d.st === St.Atk && !arm && !!dm && d.mf < (dm.hits.length ? dm.hits[dm.hits.length - 1].at + dm.hits[dm.hits.length - 1].len : dm.total);
  const punish = d.st === St.Atk && !counter && !arm;

  const hurting = inPain(d) || d.st === St.Down;
  d.combo = hurting ? d.combo + 1 : 1; if (d.combo === 1) { d.cdmg = 0; d.jug = 0; d.used = 0; }
  let dmg = idiv(h.dmg * A.power, 100);
  dmg = idiv(dmg * SCALE[Math.min(d.combo - 1, SCALE.length - 1)], 100);
  if (counter) dmg = idiv(dmg * 120, 100); if (overtime(a)) dmg = idiv(dmg * 112, 100); if (a.pow > 0) dmg = idiv(dmg * 118, 100);
  dmg = traitDamage(s, a, d, dmg, counter, b);
  dmg = idiv(dmg * 100, D.hp);
  if (arm || passive) dmg = idiv(dmg * 65, 100);
  dmg = Math.max(1, dmg);

  gainMeter(a, idiv(dmg * (overtime(a) ? 75 : 52), 100)); gainMeter(d, idiv(dmg * 34, 100));
  d.hp -= dmg; d.red = clamp(d.red + idiv(dmg * 45, 100), 0, MAX_HP - Math.max(0, d.hp)); d.cdmg += dmg;
  if (d.hp <= 0 && traitFatal(s, d)) d.hp = 60;
  d.hl = h.lvl === 'H' ? 0 : h.lvl === 'M' ? 1 : 2; d.hs = dmg >= 80 ? 2 : dmg >= 45 ? 1 : 0;
  if (!b.proj) a.stop = stop; d.stop = stop;

  if ((arm || passive) && d.hp > 0) { if (passive) d.r0 = 0; emit(s, 'armor', wd, hx, hy, dmg); return 4; }

  emit(s, counter ? 'counter' : 'hit', wd, hx, hy, dmg, fx);
  if (punish) emit(s, 'punish', wd, hx, hy);
  if (b.power && h.dmg >= 90) emit(s, 'heavy', wd, hx, hy, dmg, fx);

  const flying = d.y > 0 || d.st === St.AirHit || d.st === St.Splat || d.st === St.Bubble;
  d.mv = -1; d.vx = 0; d.kbv = 0; d.pois = d.pois; d.inv = 0;
  if (!hurting) faceFoe(d, a);

  if (d.hp <= 0) {
    d.hp = 0; setSt(d, St.Ko); d.vy = flying ? 620 : 700; d.vx = b.face * 230; if (d.y <= 0) d.y = 1; d.stop = 16; if (!b.proj) a.stop = 16;
    emit(s, 'ko', wd, hx, hy, who(a)); return counter ? 3 : 1;
  }

  if (flying || d.st === St.Down) {
    d.jug++;
    const damp = d.jug > 5 ? Math.max(35, 100 - (d.jug - 5) * 14) : 100;
    d.vx = (h.jx ?? 165) * b.face; d.vy = idiv((h.jy ?? 470) * damp, 100); if (d.y <= 0) d.y = 1;
    if (h.blow) { d.used |= U.Blow; d.vx = 430 * b.face; d.vy = 330; }
    if (h.launch && !h.bound) { d.vy = idiv(h.launch[1] * damp * 80, 10000); d.vx = h.launch[0] * b.face; }
    if (h.bound && !(d.used & U.Bound)) { d.used |= U.Bound; d.vy = -760; d.vx = 60 * b.face; }
    setSt(d, St.AirHit);
  } else if (h.launch || (counter && h.ch === 'launch')) {
    const [lx, ly] = h.launch ?? [150, 960];
    // straight up rather than away, half as sensitive to weight as a normal throw-back, and the attacker recovers early: air combos are meant to be found
    setSt(d, St.AirHit); d.vx = idiv(lx, 2) * b.face; d.vy = idiv(ly * 212, 100 + D.weight); d.y = 1; d.jug = 1; emit(s, 'launch', wd, hx, hy);
    if (!b.proj && a.st === St.Atk && a.mv >= 0) { const m = ROSTER[a.c].moves[a.mv]; if (!m.super) a.mf = Math.max(a.mf, m.total - 17); }
  } else if (h.blow) {
    setSt(d, St.AirHit); d.used |= U.Blow; d.vx = 540 * b.face; d.vy = 400; d.y = 1; d.jug = 1;
  } else if ((h.crumple || (counter && h.ch === 'crumple')) && !(d.used & U.Crumple)) {
    d.used |= U.Crumple; setSt(d, St.Crumple, h.crumple ?? 58);
  } else if (h.kd) {
    setSt(d, St.AirHit); d.vx = 150 * b.face; d.vy = 330; d.y = 1; d.jug = 2;
  } else {
    setSt(d, crouching(d) || h.lvl === 'L' ? St.HitC : St.HitS, Math.max(9, b.remain + h.oh + (counter ? 6 : 0)));
    d.kbv = (h.kb ?? 105) * b.face;
  }
  if (h.pull) { const to = a.x + b.face * h.pull * CM; if ((d.x - to) * b.face > 0) { d.x = to; } }
  traitHit(s, a, d, h, counter, b);
  if (h.status) h.status(s, a, d);
  return counter ? 3 : 1;
}

function meleeHits(s: Match, a: Fighter, d: Fighter): (() => void) | null {
  const m = moveOf(a);
  if (a.st !== St.Atk || !m || m.grab || a.stop > 0) return null;
  for (let i = 0; i < m.hits.length; i++) {
    const h = m.hits[i];
    if (a.hm & (1 << i) || a.mf < h.at || a.mf >= h.at + h.len) continue;
    const targets = [d]; const leaving = mate(s, d); if (leaving.c >= 0 && leaving.st === St.TagOut) targets.push(leaving);
    for (const t of targets) {
      if (!connects(a, t, h)) continue;
      return () => {
        a.hm |= 1 << i;
        const r = strike(s, a, t, h, { face: a.face, remain: m.total - a.mf, proj: false, power: m.cmd.includes('S') || !!m.super, x: a.x });
        if (r === 5) return;
        if (r !== 4) a.res = r;
        if (r === 2) { if (h.bkb === undefined && h.ob < -8) a.x -= 0; }
        if (m.super && (r === 1 || r === 3) && t.hp > 0) {
          setSt(a, St.Cine); setSt(t, St.Cine); a.stop = t.stop = 0; t.y = 0; a.y = 0; t.vx = t.vy = 0; t.mv = -1; a.guardT = Math.min(t.combo - 1, 8);
          t.x = clamp(a.x + a.face * 120 * CM, -STAGE + 40 * CM, STAGE - 40 * CM); emit(s, 'cine', who(a), a.x, 100 * CM, a.mv);
        }
        if ((r === 1 || r === 3) && m.onHit) m.onHit(s, a, t);
        if (m.onTouch) m.onTouch(s, a, t);
      };
    }
  }
  return null;
}

/** finisher cinematic: damage arrives in ticks while the camera has its fun */
function updateCine(s: Match, a: Fighter, d: Fighter) {
  const m = moveOf(a); if (!m?.super) { toNeutral(a); return; }
  const c = m.super, every = idiv(c.dur - 24, c.hits);
  a.sf++; d.sf++;
  if (a.sf > 14 && a.sf <= 14 + every * c.hits && (a.sf - 14) % every === 0) {
    const n = (a.sf - 14) / every, last = n === c.hits;
    const pct = Math.max(45, 100 - a.guardT * 9);
    let v = idiv(idiv(idiv(c.dmg * ROSTER[a.c].power, 100) * pct, 100) * (last ? 40 : idiv(60, c.hits - 1)), 100);
    if (overtime(a)) v = idiv(v * 112, 100); v = Math.max(1, idiv(v * 100, ROSTER[d.c].hp));
    d.hp -= v; d.cdmg += v; d.combo++; d.red = clamp(d.red + idiv(v * 30, 100), 0, MAX_HP - Math.max(0, d.hp));
    if (d.hp <= 0 && !last) d.hp = 1; if (d.hp <= 0 && traitFatal(s, d)) d.hp = 60;
    emit(s, 'cinehit', who(d), d.x, 110 * CM, last ? 2 : 1, c.fx);
  }
  if (a.sf >= c.dur) {
    a.mv = -1; faceFoe(a, d); setSt(a, St.Idle); d.used |= U.Blow; d.jug = 6; d.y = 1; d.vx = a.face * 420; d.vy = 520;
    if (d.hp <= 0) { d.hp = 0; setSt(d, St.Ko); emit(s, 'ko', who(d), d.x, 100 * CM, who(a)); } else setSt(d, St.AirHit);
  }
}

function updateGrab(s: Match, a: Fighter, d: Fighter) {
  const m = moveOf(a)!, g = m.grab!;
  if (d.st !== St.Grabbed) return;
  d.sf = a.sf;
  if (a.sf <= g.tech && (d.bP || d.bK || (g.tech < 10 && d.bH)) && a.sf > 1) {
    setSt(a, St.HitS, 20); setSt(d, St.HitS, 20); a.kbv = -a.face * 170; d.kbv = a.face * 170; a.mv = -1; clearBuf(d); clearBuf(a);
    emit(s, 'tech', who(d), idiv(a.x + d.x, 2), 120 * CM); return;
  }
  const wall = STAGE - ROSTER[d.c].half * CM;
  d.x = clamp(a.x + a.face * 58 * CM, -wall, wall);
  if (a.sf === g.dur) {
    let dmg = idiv(g.dmg * ROSTER[a.c].power, ROSTER[d.c].hp); if (overtime(a)) dmg = idiv(dmg * 112, 100);
    if (g.side) { a.face = -a.face; d.x = clamp(a.x + a.face * 60 * CM, -wall, wall); d.face = -a.face; }
    d.hp -= dmg; d.combo = 1; d.cdmg = dmg; d.jug = 3; d.used = U.Blow; d.red = clamp(d.red + idiv(dmg * 45, 100), 0, MAX_HP - Math.max(0, d.hp));
    gainMeter(a, idiv(dmg, 2)); gainMeter(d, idiv(dmg, 3)); a.stop = d.stop = 9;
    if (d.hp <= 0 && traitFatal(s, d)) d.hp = 60;
    d.y = 1; d.vx = g.vx * a.face; d.vy = g.vy; setSt(d, d.hp <= 0 ? St.Ko : St.AirHit); if (d.hp <= 0) d.hp = 0;
    emit(s, 'slam', who(d), d.x, 40 * CM, dmg, g.fx ?? 'heavy'); if (d.hp <= 0) emit(s, 'ko', who(d), d.x, 60 * CM, who(a));
    if (g.onEnd && d.hp > 0) g.onEnd(s, a, d);
  }
}

// ---------------------------------------------------------------- objects

function updateObjects(s: Match) {
  for (const q of s.ob) {
    if (q.life <= 0) continue;
    const def = OBJ[q.k], own = s.fs[q.own], d = foe(s, own);
    if (s.stopT > 0 && s.stopBy !== own.team) continue;
    q.t++; q.life--;
    q.x += q.vx; q.y += q.vy; if (def.grav) { q.vy -= def.grav; if (q.y <= 0 && q.vy < 0) { q.y = 0; q.vy = 0; q.vx = 0; } }
    if (def.tick) def.tick(s, q, own, d);
    if (q.life <= 0) { emit(s, 'gone', q.own, q.x, q.y, q.k); continue; }
    if (iabs(q.x) > STAGE + 60 * CM) { q.life = 0; continue; }
    if (def.flying) for (const p of s.ob) if (p !== q && p.life > 0 && OBJ[p.k].flying && s.fs[p.own].team !== own.team && iabs(p.x - q.x) < 40 * CM && iabs(p.y - q.y) < 60 * CM) {
      p.life = q.life = 0; emit(s, 'clash', q.own, q.x, q.y);
    }
    if (q.life <= 0 || !def.hit || q.t < (def.from ?? 1) || q.n <= 0) continue;
    const dx = iabs(d.x - q.x) - ROSTER[d.c].half * CM;
    if (dx > def.w * CM) continue;
    const top = d.y + (crouching(d) ? 95 : ROSTER[d.c].tall) * CM;
    if (q.y + def.hi * CM < d.y || q.y + def.lo * CM > top) continue;
    if (d.inv > 0 || d.st === St.Down || d.st === St.GetUp || d.st === St.Grabbed || d.st === St.Grab || d.st === St.Cine || d.st === St.Bench || d.st === St.TagIn) continue;
    if (d.st === St.Side && d.sf >= 3 && d.sf <= 15 && !def.hit.track) continue;
    const face = q.vx ? (q.vx > 0 ? 1 : -1) : d.x >= q.x ? 1 : -1;
    // reflectors send flying things back
    const dm = moveOf(d);
    if (def.flying && d.st === St.Atk && dm?.parry?.proj && d.mf >= dm.parry.from && d.mf <= dm.parry.till) {
      q.own = who(d); q.vx = -idiv(q.vx * 130, 100); q.life = Math.max(q.life, 70); q.st = -q.st; emit(s, 'reflect', who(d), q.x, q.y); continue;
    }
    q.n--; const r = strike(s, own, d, def.hit, { face, remain: 0, proj: true, power: true, x: q.x });
    if (def.after) def.after(s, q, own, d, r);
    if (q.n <= 0 && def.dies !== false) { q.life = 0; emit(s, 'gone', q.own, q.x, q.y, q.k); }
  }
}

// ---------------------------------------------------------------- the frame

function pushApart(s: Match, a: Fighter, b: Fighter) {
  const solid = (f: Fighter) => f.st !== St.Down && f.st !== St.GetUp && f.st !== St.TagIn && f.st !== St.Grabbed && f.st !== St.Grab && f.st !== St.Cine && f.st !== St.Ko;
  const min = (ROSTER[a.c].half + ROSTER[b.c].half) * CM - 4 * CM;
  if (solid(a) && solid(b) && a.y < 95 * CM && b.y < 95 * CM) {
    const dx = b.x - a.x, over = min - iabs(dx);
    if (over > 0) { const dir = dx === 0 ? (a.team ? -1 : 1) : dx > 0 ? 1 : -1; const h = (over + 1) >> 1; a.x -= dir * h; b.x += dir * h; }
  }
  for (const [f, o] of [[a, b], [b, a]] as [Fighter, Fighter][]) {
    const w = STAGE - ROSTER[f.c].half * CM;
    if (f.st !== St.TagIn && iabs(f.x) > w) { const over = iabs(f.x) - w, sg = f.x > 0 ? 1 : -1; f.x = sg * w; if (solid(f) && solid(o) && iabs(o.x - f.x) < min && o.y < 95 * CM) o.x = clamp(f.x - sg * min, -STAGE, STAGE); void over; }
  }
  // the camera cannot stretch forever
  const gap = iabs(a.x - b.x);
  if (gap > MAX_GAP && a.st !== St.TagIn && b.st !== St.TagIn) { const h = (gap - MAX_GAP + 1) >> 1, dir = b.x > a.x ? 1 : -1; a.x += dir * h; b.x -= dir * h; }
}

function tickStatus(s: Match, f: Fighter) {
  if (f.slow > 0) f.slow--; if (f.seal > 0) f.seal--; if (f.pow > 0) f.pow--; if (f.spd > 0) f.spd--; if (f.wet > 0) f.wet--; if (f.tagCd > 0) f.tagCd--;
  const live = f.st !== St.Cine && f.st !== St.Grabbed && f.st !== St.Ko;
  if (f.burn > 0) { f.burn--; if (live && f.burn % 12 === 0 && f.hp > 1) { const v = Math.min(4, f.hp - 1); f.hp -= v; f.red = clamp(f.red + (v >> 1), 0, MAX_HP - f.hp); emit(s, 'dot', who(f), f.x, f.y + 110 * CM, 0, 'fire'); } }
  if (f.pois > 0) { f.pois--; if (live && f.pois % 15 === 0 && f.hp > 1) { const v = Math.min(4, f.hp - 1); f.hp -= v; f.red = clamp(f.red + v, 0, MAX_HP - f.hp); emit(s, 'dot', who(f), f.x, f.y + 110 * CM, 0, 'leaf'); } }
}

function endRound(s: Match, winner: number) {
  s.ph = Ph.Ko; s.pf = 0; s.winner = winner; s.stopT = 0;
  if (winner === 0 || winner === 2) s.w0++; if (winner === 1 || winner === 2) s.w1++;
}

/** advance the fight by one frame (1/60 s). inputs: button bits of the four possible players */
export function step(s: Match, inputs: ArrayLike<number>) {
  s.ev.length = 0; s.f++; s.pf++;
  const A = act(s, 0), B = act(s, 1);
  const raw = (f: Fighter) => { const o = s.o[who(f)]; return s.cfg.ai[o] ? aiInput(s, f, s.cfg.ai[o], s.ai[o]) : inputs[o] & 1023; };

  if (s.ph === Ph.Intro) {
    const len = s.round === 1 ? INTRO_FIRST : INTRO_NEXT;
    if (s.pf === 1) emit(s, 'round', 0, 0, 0, s.round);
    readInput(A, inputs[s.o[who(A)]] & 1023); readInput(B, inputs[s.o[who(B)]] & 1023); clearBuf(A); clearBuf(B); A.sf++; B.sf++;
    if (s.pf >= len) { s.ph = Ph.Fight; s.pf = 0; setSt(A, St.Idle); setSt(B, St.Idle); emit(s, 'fight', 0); }
    return;
  }
  if (s.ph === Ph.Over) { for (const f of [A, B]) f.sf++; return; }
  if (s.ph === Ph.RoundEnd) {
    A.sf++; B.sf++;
    for (const f of [A, B]) if (f.st === St.Ko || f.st === St.AirHit) fall(f);
    if (s.pf >= ROUND_END) {
      const need = s.cfg.rounds;
      if (s.w0 >= need || s.w1 >= need) { s.ph = Ph.Over; s.pf = 0; s.winner = s.w0 >= need && s.w1 >= need ? 2 : s.w0 >= need ? 0 : 1; emit(s, 'over', s.winner); }
      else { s.round++; resetRound(s); }
    }
    return;
  }
  if (s.ph === Ph.Ko) {
    // slow motion for the last blow
    if (s.pf < 54 && s.pf % 3) return;
    for (const f of [A, B]) { f.sf++; if (f.stop > 0) f.stop = 0; if (f.st === St.Ko || f.st === St.AirHit || f.y > 0) fall(f); else if (f.st === St.Atk && f.mf < (moveOf(f)?.total ?? 0)) f.mf++; }
    if (s.pf >= KO_LEN) {
      s.ph = Ph.RoundEnd; s.pf = 0;
      for (const f of [A, B]) if (f.hp > 0 && (s.winner === f.team || s.winner === 2)) { f.y = 0; setSt(f, St.Win); f.mv = -1; } else if (f.st !== St.Ko) { f.y = 0; f.mv = -1; setSt(f, s.winner === 2 ? St.Win : St.Crouch); }
      s.perfect = s.winner < 2 && act(s, s.winner).hp >= MAX_HP && (mate(s, act(s, s.winner)).c < 0 || mate(s, act(s, s.winner)).hp >= MAX_HP) ? 1 : 0;
      emit(s, 'win', s.winner, 0, 0, s.perfect);
    }
    return;
  }

  // ---- fighting ----
  if (s.freeze > 0) { s.freeze--; readInput(A, raw(A)); readInput(B, raw(B)); return; }
  if (s.timer > 0) s.timer--;
  readInput(A, raw(A)); readInput(B, raw(B));
  // a waiting partner can call for the swap
  for (const f of [A, B]) { const p = mate(s, f); if (p.c >= 0 && s.o[who(p)] !== s.o[who(f)] && !s.cfg.ai[s.o[who(p)]]) { const r = inputs[s.o[who(p)]] & 1023; if (r & ~p.inp & BTN.T && p.hp > 0) emit(s, 'call', who(p)); p.inp = r; } }

  if (s.f % 10 === 0) { const i = (idiv(s.f, 10) % 12) * 4; s.hist[i] = A.x; s.hist[i + 1] = B.x; s.hist[i + 2] = A.hp; s.hist[i + 3] = B.hp; }

  if (s.stopT > 0) s.stopT--;
  const frozenOut = (f: Fighter) => s.stopT > 0 && s.stopBy !== f.team;
  for (const [f, o] of [[A, B], [B, A]] as [Fighter, Fighter][]) {
    if (frozenOut(f)) continue;
    tickStatus(s, f); traitTick(s, f, o);
    if (f.stop > 0) { f.stop--; continue; }
    if (f.slow > 0 && s.f & 1 && f.st !== St.AirHit) continue;
    if (f.st === St.Cine && moveOf(f)?.super) { updateCine(s, f, o); continue; }
    if (f.st === St.Cine) continue;
    updateFighter(s, f, o);
    if (f.st === St.Grab) updateGrab(s, f, o);
  }
  for (const f of s.fs) {
    if (f.c < 0) continue;
    if (f.st === St.TagOut) { f.sf++; f.x -= f.face * 780; f.y = Math.max(0, f.y + (f.sf < 9 ? 520 : -300)); if (f.sf >= 26) { setSt(f, St.Bench); f.y = 0; f.x = 800 * CM * (f.team ? 1 : -1); } }
    else if (f.st === St.Bench && f.hp > 0) { f.sf++; if (f.tagCd > 0) f.tagCd--; f.burn = f.pois = 0; if (s.f % 3 === 0 && f.red > 0) { f.red--; f.hp++; } if (s.f % 8 === 0) gainMeter(f, 1); }
  }

  pushApart(s, A, B);
  const ha = frozenOut(A) ? null : meleeHits(s, A, B), hb = frozenOut(B) ? null : meleeHits(s, B, A);
  if (ha && hb) { if (rnd(s, 2)) { ha(); if (B.st === St.Atk) hb(); } else { hb(); if (A.st === St.Atk) ha(); } }     // trades are settled by a coin flip
  else { ha?.(); hb?.(); }
  updateObjects(s);

  if (s.cfg.training) for (const f of [A, B]) if (f.hp <= 0 || (!inPain(f) && f.st !== St.Down && f.hp < MAX_HP && f.sf > 40)) { if (f.hp <= 0) { f.hp = 1; if (f.st === St.Ko) setSt(f, St.AirHit); } else { f.hp = Math.min(MAX_HP, f.hp + 12); f.red = 0; } }

  // ---- is it over? ----
  const dead = [A, B].map((f) => f.hp <= 0);
  for (const f of [A, B]) if (f.hp <= 0 && f.st !== St.Ko) { setSt(f, St.Ko); f.vy = 500; f.vx = -f.face * 160; f.y = Math.max(1, f.y); }
  if (dead[0] || dead[1]) {
    if (s.cfg.rule === 'all') {
      for (const f of [A, B]) if (f.hp <= 0) {
        const p = mate(s, f);
        if (p.c >= 0 && p.hp > 0) {
          f.sf++; fall(f);
          if (f.sf === 1) emit(s, 'down1', who(f));
          if (f.sf >= 70) { f.tagCd = 0; f.y = 0; f.st = St.Idle; const w = tryTag(s, f, false); if (w) { setSt(f, St.Bench); f.x = 800 * CM * (f.team ? 1 : -1); } }
          dead[f.team] = false;
        }
      }
    }
    if (dead[0] || dead[1]) { endRound(s, dead[0] && dead[1] ? 2 : dead[0] ? 1 : 0); return; }
  }
  if (s.cfg.time && s.timer <= 0) {
    const sum = (t: number) => Math.max(0, s.fs[t * 2].hp) + (s.fs[t * 2 + 1].c >= 0 ? Math.max(0, s.fs[t * 2 + 1].hp) : 0);
    const a = sum(0), b = sum(1); emit(s, 'timeup', 0); endRound(s, a === b ? 2 : a > b ? 0 : 1); s.pf = 60;
  }
}

function fall(f: Fighter) {
  if (f.y > 0 || f.vy > 0) { f.x = clamp(f.x + f.vx, -STAGE + 30 * CM, STAGE - 30 * CM); f.y += f.vy; f.vy -= JGRAV; if (f.y <= 0) { f.y = 0; f.vy = f.vy < -520 ? 260 : 0; f.vx = idiv(f.vx, 2); if (f.vy) f.y = 1; } }
}

/** hand a place over to another player, e.g. when a partner drops out online */
export function setOwner(s: Match, place: number, input: number) { s.o[place] = input; }

export { spawn, Ob, foe, act, mate, who, M };
