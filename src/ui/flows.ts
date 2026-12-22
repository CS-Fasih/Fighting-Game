import type { App } from '../app';
import { audio } from '../audio/audio';
import type { Fight, Tally } from '../game/fight';
import { lookFor, progress, wage, wearing } from '../meta/economy';
import { commit, save, type Setup } from '../meta/save';
import type { Look3D } from '../render/gameView';
import { ROSTER } from '../sim/roster';
import type { MatchCfg } from '../sim/types';
import { arcade } from './arcade';
import { home } from './home';
import { LEVELS } from './kit';
import { report } from './results';
import { select } from './select';
import { setQuit } from './pause';
import { leaveOnline } from './online';
import { training } from './training';

const roll = (n: number) => Math.floor(Math.random() * n);
export const seed = () => 1 + roll(0x7ffffffe);
/** outfits for all four places; the same fighter on both sides never wears the same thing */
export function looksFor(chars: number[], skins: number[]): Look3D[] { const k = skins.slice(); for (const i of [2, 3]) for (const j of [0, 1]) if (chars[i] >= 0 && chars[i] === chars[j] && k[i] === k[j]) k[i] = k[j] === 1 ? 0 : 1; return chars.map((c, i) => (c < 0 ? {} : lookFor(c, k[i] ?? 0))); }

/** book-keeping after every fight against somebody */
export function settle(t: Tally, o: { online?: boolean; arcade?: boolean; level?: number }) {
  const s = save(), st = s.stats; st.fights++; if (t.won) { st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else if (!t.draw) st.streak = 0; st.combo = Math.max(st.combo, t.combo); st.finishers += t.finishers; st.perfects += t.perfects; if (o.online) { st.online++; if (t.won) st.onlineWins++; }
  const pay = wage({ won: t.won, online: !!o.online, arcade: !!o.arcade, level: o.level ?? 3, perfects: t.perfects, combo: t.combo }); const before = s.xp; s.tips += pay.tips; s.xp += pay.xp; s.pass.points += pay.points; commit();
  const done = [...(t.won ? progress('win') : []), ...progress('play'), ...progress('finisher', t.finishers), ...(t.combo >= 7 ? progress('combo') : []), ...progress('counter', t.counters), ...progress('power', t.powers), ...progress('throw', t.throws), ...progress('swap', t.swaps), ...(t.perfects ? progress('perfect') : []), ...progress('wall', t.walls), ...(o.online ? progress('online') : []), ...(o.arcade && t.won ? progress('arcade') : [])]; return { pay, done, before };
}

export function startVersus(app: App, tag: boolean, local: boolean) {
  const s = save(), q: Setup = tag ? s.tag : s.vs, sd = seed(); const n = tag ? 2 : 1, fill = (l: number[], from: number[]) => { const out: number[] = []; for (let i = 0; i < n; i++) { let c = l[i] ?? -1; if (c < 0) do c = roll(12); while (out.includes(c) || from.includes(c)); out.push(c); } return out; }; const a = fill(q.a, []), b = fill(q.b, a);
  const chars = [a[0], a[1] ?? -1, b[0], b[1] ?? -1], cfg: MatchCfg = { chars, owner: [0, 0, 2, 2], ai: [0, 0, local ? 0 : q.lv, 0], rounds: q.rounds, time: q.time, rule: tag ? q.rule : 'one', stage: q.stage < 0 ? roll(12) : q.stage, seed: sd }; app.input.split = local;
  const me = local ? 'Player 1' : s.name || 'You', foe = local ? 'Player 2' : LEVELS[q.lv - 1]; void app.start({ cfg, looks: looksFor(chars, chars.map((c, i) => (c < 0 ? 0 : i < 2 || local ? wearing(ROSTER[c].id) : 0))), names: [me, me, foe, foe], kind: local ? 'local' : 'versus', team: 0, onEnd: (t, f) => {
    const r = local ? null : settle(t, { level: q.lv }); report(app, f, t, r, { title: local ? (t.draw ? 'NOBODY WINS' : t.won ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS') : undefined, buttons: [['Again', () => void app.start({ ...f.o, cfg: { ...cfg, seed: seed() } }, false), 'go'], ['Change', () => void app.leave((x) => select(x, tag ? 'tag' : 'vs'), !local)], ['Home', () => void app.leave(home, !local)]] });
  } });
}

/** what "Leave" in the pause menu does. Called once at the start, because the screens import each other. */
export const installQuit = () => setQuit((app, f) => { audio.hush(); const k = f.o.kind; if (k === 'online') { leaveOnline(app); return; } void app.leave(k === 'arcade' ? arcade : k === 'training' || k === 'lesson' ? training : k === 'show' ? home : (a) => select(a, f.o.cfg.chars[1] >= 0 ? 'tag' : 'vs')); });
