import { ROSTER } from '../sim/roster';
import type { Move } from '../sim/types';
import { h, icon, scroller, type Ic } from './kit';

// Move list. Directions are written for a fighter on the left side looking right.

const DIR: Record<string, [string, string]> = { f: ['→', 'forward'], b: ['←', 'back'], d: ['↓', 'down'], u: ['↑', 'up'], j: ['↑', 'in the air'] };
/** turns "ffK" into little button pictures */
export function keys(cmd: string): HTMLElement {
  const out: (Node | string)[] = []; const rest = cmd.replace(/^[fbdujwg]+(?=[A-Z])/, (p) => { if (p === 'g') out.push(h('em', null, 'lying down')); else if (p === 'w') out.push(h('em', null, 'getting up')); else if (p === 'j') out.push(h('em', null, 'in the air')); else for (const c of p) if (DIR[c]) out.push(h('kbd', { class: 'd', title: DIR[c][1] }, DIR[c][0])); return ''; });
  rest.split('').forEach((c, i) => { if (i) out.push('+'); out.push(h('kbd', { class: 'b b-' + c }, icon(c as Ic))); }); return h('span', { class: 'keys', 'aria-label': cmd }, out);
}
const group = (m: Move) => (!m.cmd ? '' : m.super ? 'Finisher' : m.cmd.includes('S') ? 'Job powers' : m.cmd.includes('PK') ? 'Throws' : /^[jg]/.test(m.cmd) ? 'Air and floor' : 'Attacks');
/** the ways out of a move: "then P, P" */
function chain(c: number, m: Move, depth = 0): string { if (depth > 3 || !m.next?.length) return ''; const all = ROSTER[c].moves; const n = m.next[0], t = all.find((q) => q.key === n.to); return t ? n.cmd.replace(/^[fbd]+/, '') + (t.next?.length ? chain(c, t, depth + 1) : '') : ''; }
export function moveTable(c: number, pick?: (m: Move) => void): HTMLElement {
  const d = ROSTER[c], sections = ['Job powers', 'Finisher', 'Attacks', 'Throws', 'Air and floor']; const row = (m: Move) => { const nx = chain(c, m); const what = m.desc ?? (m.hits[0]?.launch ? 'Launches. Follow up in the air.' : nx ? 'Combo: keep pressing ' + nx.split('').map((k) => ({ P: 'Punch', K: 'Kick', H: 'Heavy', S: 'Power' })[k] ?? k).join(', ') : m.hits[0]?.lvl === 'L' ? 'Low. Block crouching.' : m.hits[0]?.kd ? 'Knocks down.' : ''); return h(pick ? 'button' : 'div', { class: 'mv', onclick: pick ? () => pick(m) : undefined }, keys(m.cmd), h('span', null, h('b', null, m.name), what ? h('small', null, what) : null), m.super ? h('i', null, String(m.super.dmg)) : m.cost ? h('i', { class: 'cost' }, Math.round(m.cost / 10) + '%') : m.hits[0]?.dmg ? h('i', null, String(m.hits.reduce((a, q) => a + q.dmg, 0))) : null); };
  return scroller(h('div', { class: 'mvs' }, h('div', { class: 'trait' }, h('b', null, d.trait.name), h('p', null, d.trait.desc)), sections.map((s) => { const l = d.moves.filter((m) => group(m) === s); return l.length ? [h('h3', null, s), l.map(row)] : null; })));
}
