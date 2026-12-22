import { audio } from '../audio/audio';
import type { FightOpts } from '../game/fight';
import { ROSTER } from '../sim/roster';
import { h } from './dom';
import { STAGE_NAMES, hex, portrait } from './kit';

/** the card shown while a fight loads: two halves, two workers, one clock */
export function versusCard(o: FightOpts) {
  let skip: () => void = () => {}; const skipped = new Promise<void>((r) => { skip = r; }); const team = (t: 0 | 1) => [o.cfg.chars[t * 2], o.cfg.chars[t * 2 + 1]].filter((c) => c >= 0);
  const half = (t: 0 | 1) => { const l = team(t), d = ROSTER[l[0]]; return h('div', { class: 'half ' + (t ? 'r' : 'l') + (l.length > 1 ? ' two' : ''), style: { '--c': hex(d.color), '--a': hex(d.accent) } }, h('i', { class: 'dots' }), l.map((c) => h('img', { src: portrait(ROSTER[c].id), alt: '' })), h('div', { class: 'who' }, l.map((c) => h('b', null, ROSTER[c].name)), h('span', null, o.names[t * 2] ?? d.title))); };
  const el = h('div', { class: 'vs', onclick: () => skip() }, half(0), half(1), h('div', { class: 'mid' }, h('b', null, 'VS')), h('div', { class: 'place' }, STAGE_NAMES[o.cfg.stage]));
  const speak = () => { const a = ROSTER[team(0)[0]].id, b = ROSTER[team(1)[0]].id; const n = audio.say('ann', 'n_' + a), v = audio.say('ann', 'versus', { wait: n + 0.05 }); audio.say('ann', 'n_' + b, { wait: n + v + 0.12 }); };
  return { el, skipped, speak };
}
