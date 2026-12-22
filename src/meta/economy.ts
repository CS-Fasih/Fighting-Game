import { ROSTER, charIndex } from '../sim/roster';
import type { Look3D } from '../render/gameView';
import { commit, save, today, type Mission } from './save';

// Prices and rewards. Tips are the only currency: you earn them by fighting and can buy more, but they only
// buy fighters and outfits. Nothing for sale makes anybody stronger, and nothing is hidden behind chance.

export interface Skin { name: string; price: number; pass?: boolean; }
export const SKINS: Skin[] = [{ name: 'On Shift', price: 0 }, { name: 'Late Shift', price: 900 }, { name: 'Day Off', price: 2400 }, { name: 'Golden Hour', price: 0, pass: true }];
export function lookFor(c: number, skin: number): Look3D { const id = ROSTER[c]?.id; if (!id) return {}; return skin === 1 ? { tex: `./assets/fighters/${id}_late.webp` } : skin === 2 ? { model: id + '_off' } : skin === 3 ? { gold: true } : {}; }

export const FIGHTER_PRICE: Record<string, number> = { terminus: 2000, suds: 2000, brine: 2000, lullaby: 2600, bramble: 2600, latch: 3200, curfew: 6000 };
/** two fighters you do not own are free to try every day */
export function guests(): string[] { const n = Math.floor(Date.parse(today() + 'T12:00:00Z') / 864e5), l = ROSTER.map((d) => d.id).filter((i) => i !== 'curfew' && FIGHTER_PRICE[i]); return [l[n % l.length], l[(n * 3 + 1) % l.length]]; }
export const ownsFighter = (id: string) => save().owned.includes(id);
export const canPlay = (id: string) => ownsFighter(id) || guests().includes(id);
export const ownsSkin = (id: string, n: number) => n === 0 || save().skins.includes(`${id}:${n}`);
export const wearing = (id: string) => { const n = save().wear[id] ?? 0; return ownsSkin(id, n) ? n : 0; };

export function pay(n: number): boolean { const s = save(); if (s.tips < n) return false; s.tips -= n; commit(); return true; }
export function earn(n: number) { save().tips += Math.round(n); commit(); }
export function giveFighter(id: string) { const s = save(); if (!s.owned.includes(id)) s.owned.push(id); commit(); }
export function giveSkin(id: string, n: number) { const s = save(), k = `${id}:${n}`; if (!s.skins.includes(k)) s.skins.push(k); commit(); }

// ---------- seniority: your level
export const LEVEL_XP = 300;
export const level = (xp = save().xp) => 1 + Math.floor(xp / LEVEL_XP);
export const RANKS = ['Trainee', 'Temp', 'Part-timer', 'Regular', 'Night Crew', 'Team Lead', 'Supervisor', 'Shift Boss', 'Old Hand', 'Legend of the Night'];
export const rankName = (l = level()) => RANKS[Math.min(RANKS.length - 1, Math.floor((l - 1) / 4))];

// ---------- daily punch card
export const CARD = [120, 160, 200, 260, 320, 400, 700];
export const cardReady = () => save().cardDay !== today();
export function punch(): number { const s = save(); if (!cardReady()) return 0; const v = CARD[s.card % 7]; s.card++; s.cardDay = today(); s.tips += v; commit(); return v; }

// ---------- daily tasks
export interface Task { id: string; text: string; goal: number; tips: number; }
export const TASKS: Task[] = [
  { id: 'win', text: 'Win 3 fights', goal: 3, tips: 150 }, { id: 'play', text: 'Finish 5 fights', goal: 5, tips: 140 }, { id: 'finisher', text: 'Land 3 finishers', goal: 3, tips: 150 }, { id: 'combo', text: 'Land a combo of 7 hits', goal: 1, tips: 150 }, { id: 'counter', text: 'Land 8 counter hits', goal: 8, tips: 130 },
  { id: 'power', text: 'Hit with 15 job powers', goal: 15, tips: 130 }, { id: 'throw', text: 'Throw opponents 5 times', goal: 5, tips: 130 }, { id: 'swap', text: 'Swap partners 6 times', goal: 6, tips: 140 }, { id: 'perfect', text: 'Win a round untouched', goal: 1, tips: 180 }, { id: 'wall', text: 'Send opponents into the wall 4 times', goal: 4, tips: 130 }, { id: 'online', text: 'Finish 2 online fights', goal: 2, tips: 180 }, { id: 'arcade', text: 'Win 4 Night Shift fights', goal: 4, tips: 160 },
];
export const task = (id: string) => TASKS.find((t) => t.id === id)!;
export function newDay() {
  const s = save(), t = today(); if (s.day === t && s.missions.length) return; let r = 0; for (const c of t) r = (r * 31 + c.charCodeAt(0)) >>> 0; const l = [...TASKS], out: Mission[] = [];
  while (out.length < 3) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; out.push({ id: l.splice((r >>> 8) % l.length, 1)[0].id, have: 0, done: false }); } s.day = t; s.missions = out; s.adsToday = 0; commit();
}
/** returns tasks that were completed by this */
export function progress(id: string, n = 1): Task[] { const s = save(), out: Task[] = []; for (const m of s.missions) if (m.id === id && !m.done) { m.have = Math.min(task(id).goal, m.have + n); if (m.have >= task(id).goal) { m.done = true; s.tips += task(id).tips; s.pass.points += 60; out.push(task(id)); } } if (out.length) commit(); return out; }

// ---------- night pass
export const PASS_STEP = 100;
export type Reward = { tips?: number; skin?: [string, number]; fighter?: string };
const F = (t: number): Reward => ({ tips: t }), S = (id: string, n: number): Reward => ({ skin: [id, n] });
export const PASS: { free: Reward | null; plus: Reward }[] = [
  { free: F(100), plus: S('joule', 3) }, { free: null, plus: F(200) }, { free: F(100), plus: F(200) }, { free: S('broth', 1), plus: F(250) }, { free: null, plus: S('stat', 2) }, { free: F(150), plus: F(250) }, { free: null, plus: F(250) }, { free: F(150), plus: S('velvet', 2) }, { free: null, plus: F(300) }, { free: S('dirtnap', 1), plus: { fighter: 'suds' } },
  { free: null, plus: F(300) }, { free: F(200), plus: F(300) }, { free: null, plus: S('sameday', 2) }, { free: F(200), plus: F(300) }, { free: null, plus: F(350) }, { free: S('velvet', 1), plus: S('dirtnap', 2) }, { free: null, plus: F(350) }, { free: F(250), plus: F(350) }, { free: null, plus: F(350) }, { free: { fighter: 'brine' }, plus: S('brine', 3) },
  { free: null, plus: F(400) }, { free: F(250), plus: S('broth', 2) }, { free: null, plus: F(400) }, { free: F(300), plus: F(400) }, { free: null, plus: { fighter: 'lullaby' } }, { free: S('sameday', 1), plus: F(450) }, { free: null, plus: S('lullaby', 2) }, { free: F(350), plus: F(500) }, { free: null, plus: F(600) }, { free: F(1000), plus: S('curfew', 3) },
];
export const passTier = () => Math.min(PASS.length, Math.floor(save().pass.points / PASS_STEP));
export const rewardText = (r: Reward) => (r.tips ? `${r.tips} tips` : r.skin ? `${ROSTER[charIndex(r.skin[0])].name}: ${SKINS[r.skin[1]].name}` : `Fighter: ${ROSTER[charIndex(r.fighter!)].name}`);
export function claim(i: number, plus: boolean): Reward | null {
  const s = save(), list = plus ? s.pass.gotP : s.pass.got, r = plus ? PASS[i].plus : PASS[i].free; if (!r || i >= passTier() || list.includes(i) || (plus && !s.pass.premium)) return null; list.push(i);
  if (r.tips) s.tips += r.tips; if (r.skin) { if (ownsSkin(...r.skin)) s.tips += 600; else giveSkin(...r.skin); } if (r.fighter) { if (ownsFighter(r.fighter)) s.tips += 1000; else giveFighter(r.fighter); } commit(); return r;
}
export const passWaiting = () => { const s = save(), t = passTier(); let n = 0; for (let i = 0; i < t; i++) { if (PASS[i].free && !s.pass.got.includes(i)) n++; if (s.pass.premium && !s.pass.gotP.includes(i)) n++; } return n; };

/** pay for one fight */
export function wage(o: { won: boolean; online: boolean; arcade: boolean; level: number; perfects: number; combo: number }): { tips: number; xp: number; points: number; lines: [string, number][] } {
  const lines: [string, number][] = [[o.won ? 'Won the fight' : 'Showed up', o.won ? 60 : 25]]; if (o.won && o.level >= 5) lines.push(['Tough opponent', 5 * (o.level - 3)]); if (o.perfects) lines.push(['Perfect shift', 20 * o.perfects]); if (o.combo >= 6) lines.push([`${o.combo}-hit combo`, Math.min(40, o.combo * 3)]); if (o.online) lines.push(['Online bonus', o.won ? 30 : 15]);
  const tips = lines.reduce((a, l) => a + l[1], 0); return { tips, xp: o.won ? 60 : 30, points: o.won ? 32 : 18, lines };
}
