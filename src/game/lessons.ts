import { act } from '../sim/kit';
import { ROSTER } from '../sim/roster';
import { BTN, M, St, type GameEvent, type Match } from '../sim/types';
import { h } from '../ui/dom';

export interface LessonState { count: number; t: number; x0: number; seen: Set<number>; }
export interface Lesson { title: string; text: (by: 'touch' | 'keys' | 'pad') => (Node | string)[]; goal: number; full?: boolean; dummy: (s: Match) => number; check: (s: Match, evs: GameEvent[], st: LessonState) => void; }

type Btn = 'P' | 'K' | 'H' | 'S' | 'X' | 'T' | 'F' | 'dir';
const NAMES: Record<Btn, [string, string, string]> = { P: ['PUNCH', 'J', 'X'], K: ['KICK', 'K', 'A'], H: ['HEAVY', 'U', 'Y'], S: ['POWER', 'I', 'B'], X: ['DODGE', 'L', 'RB'], T: ['SWAP', 'O', 'LB'], F: ['FINISH', 'Y', 'RT'], dir: ['the stick', 'A and D', 'the stick'] };
const k = (by: 'touch' | 'keys' | 'pad', b: Btn) => h('kbd', { class: 'k k-' + b }, NAMES[b][by === 'touch' ? 0 : by === 'keys' ? 1 : 2]);
const near = (s: Match) => (s.fs[2].x > act(s, 0).x ? BTN.L : BTN.R), away = (s: Match) => (s.fs[2].x > act(s, 0).x ? BTN.R : BTN.L), gap = (s: Match) => Math.abs(s.fs[2].x - act(s, 0).x) / M;
/** the dummy walks up and does one attack now and then */
const attacker = (bits: number) => (s: Match) => { const d = s.fs[2]; if (d.st === St.Atk) return 0; if (gap(s) > 1.05) return near(s); return s.f % 95 < 3 ? bits : 0; };
const hits = (evs: GameEvent[]) => evs.filter((e) => (e.t === 'hit' || e.t === 'counter') && e.w >= 2).length; const mine = (evs: GameEvent[], t: string) => evs.filter((e) => e.t === t && e.w < 2).length;

export const LESSONS: Lesson[] = [
  { title: 'Walk', text: (b) => ['Move with ', k(b, 'dir'), '. Tap a direction twice to dash.'], goal: 3, dummy: () => 0, check: (s, _, st) => { const x = act(s, 0).x; st.count += Math.abs(x - st.x0) / M; st.x0 = x; } },
  { title: 'Hit something', text: (b) => ['Walk up to the dummy. ', k(b, 'P'), ' is fast, ', k(b, 'K'), ' reaches further, ', k(b, 'H'), ' hurts most.'], goal: 6, dummy: () => 0, check: (_, e, st) => { st.count += hits(e); } },
  { title: 'Combo', text: (b) => ['Keep tapping ', k(b, 'P'), ' without stopping. Hits that connect cannot be blocked.'], goal: 2, dummy: () => 0, check: (s, e, st) => { if (hits(e) && s.fs[2].combo === 3) st.count++; } },
  { title: 'Block', text: (b) => ['The dummy hits back. Hold ', k(b, 'dir'), ' away from it to block. Standing still blocks too, but only while you do nothing.'], goal: 3, dummy: attacker(BTN.K), check: (_, e, st) => { st.count += mine(e, 'block'); } },
  { title: 'Block low', text: (b) => ['Now it goes for your legs. Hold ', k(b, 'dir'), ' down and away.'], goal: 3, dummy: attacker(BTN.K | BTN.D), check: (s, e, st) => { if (mine(e, 'block') && act(s, 0).st === St.BlockC) st.count++; } },
  { title: 'Throw', text: (b) => ['The dummy blocks everything. Stand close and press ', k(b, 'P'), ' and ', k(b, 'K'), ' together.'], goal: 2, dummy: (s) => away(s), check: (_, e, st) => { st.count += mine(e, 'grab'); } },
  { title: 'Dodge', text: (b) => ['Press ', k(b, 'X'), ' to step around an attack.'], goal: 3, dummy: attacker(BTN.P), check: (_, e, st) => { st.count += mine(e, 'side'); } },
  { title: 'Launch', text: (b) => ['Hold ', k(b, 'dir'), ' down and press ', k(b, 'H'), '. While the dummy is in the air, keep hitting it.'], goal: 2, dummy: () => 0, check: (s, e, st) => { const d = s.fs[2]; if (hits(e) && d.combo === 2 && d.y > 0) st.count++; } },
  { title: 'Job powers', text: (b) => ['Press ', k(b, 'S'), ' alone, then with ', k(b, 'dir'), ' forward, down and back. Each one is different.'], goal: 3, full: true, dummy: () => 0, check: (s, e, st) => { for (const q of e) if (q.t === 'move' && q.w < 2 && ROSTER[s.fs[q.w].c].moves[q.a]?.cmd.includes('S') && !st.seen.has(q.a)) { st.seen.add(q.a); st.count++; } } },
  { title: 'Finisher', text: (b) => ['Your power bar is full. Get close and press ', k(b, 'F'), b === 'touch' ? '.' : '. (Heavy and Power together also works.)'], goal: 1, full: true, dummy: () => 0, check: (_, e, st) => { st.count += mine(e, 'cine'); } },
  { title: 'Shift change', text: (b) => ['In tag fights a partner waits off-screen. Press ', k(b, 'T'), ' to trade places. The one who rests heals.'], goal: 2, dummy: () => 0, check: (_, e, st) => { st.count += mine(e, 'tag'); } },
];
