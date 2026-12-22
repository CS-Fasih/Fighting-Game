import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { charIndex, ROSTER } from '../sim/roster';
import { CARD, LEVEL_XP, cardReady, level, lookFor, newDay, passWaiting, punch, rankName, task, wearing } from '../meta/economy';
import { save } from '../meta/save';
import { ARCADE_LEN, arcade } from './arcade';
import { crew } from './crew';
import { h, icon, face, modal, portrait, refreshTips, tips, toast, type Ic } from './kit';
import { online } from './online';
import { select } from './select';
import { settings } from './settings';
import { nightPass, shop } from './shop';
import { training } from './training';

export function home(app: App): Screen {
  newDay(); const s = save(), c = charIndex(s.main), d = ROSTER[c]; app.lobby.dark = 0; void app.lobby.setStage(0); app.lobby.cast({ me: { c, look: lookFor(c, wearing(d.id)), x: 0, face: 1 } }); app.lobby.aim([0.15, 1.02, 4.05], [0, 1.0, 0], 0.235);
  const card = (cls: string, t: string, sub: string, art: string[], go: () => void, stamp = '') => h('button', { class: 'card ' + cls, onclick: go }, h('span', { class: 'art' }, art.map((i) => h('img', { src: portrait(i), alt: '' }))), h('b', null, t), h('p', null, sub), stamp ? h('em', { class: 'stamp' }, stamp) : null);
  const tab = (t: string, ic: Ic, go: () => void, n = 0) => h('button', { class: 'tab', onclick: go }, icon(ic), h('span', null, t), n ? h('i', { class: 'dot' }, String(n)) : null); const left = s.missions.filter((m) => !m.done).length;
  const first = card('c-night', 'NIGHT SHIFT', s.run ? 'Your shift is not over yet' : 'Seven workers, then the boss', ['curfew'], () => app.go(arcade), s.run ? `${s.run.at} of ${ARCADE_LEN}` : Object.keys(s.arcade).length ? 'Beaten' : ''); first.dataset.first = '1'; const nm = h('b', null, s.name || 'Unsigned card'); const el = h('div', { class: 'scr home' },
    h('div', { class: 'hometop' }, h('button', { class: 'badgecard', onclick: () => app.go(crew) }, h('img', { src: face(d.id), alt: '' }), h('span', null, nm, h('small', null, `${rankName()}, level ${level()}`), h('i', { class: 'xp' }, h('u', { style: { width: ((s.xp % LEVEL_XP) / LEVEL_XP) * 100 + '%' } })))), h('div', { class: 'grow' }), tips(), h('button', { class: 'sq', 'aria-label': 'Daily punch card', onclick: () => daily(app) }, icon('gift'), cardReady() ? h('i', { class: 'dot' }, '!') : null), h('button', { class: 'sq', 'aria-label': 'Settings', onclick: () => app.go(settings) }, icon('gear'))),
    h('button', { class: 'nameplate', onclick: () => app.go(crew) }, h('b', null, d.name), h('span', null, d.job)),
    h('div', { class: 'rack' }, first,
      card('c-vs', 'VERSUS', 'Computer or a friend', ['stat', 'velvet'], () => app.go((a) => select(a, 'vs'))), card('c-tag', 'TAG TEAM', 'Two each. Swap any time', ['broth', 'sameday'], () => app.go((a) => select(a, 'tag'))),
      card('c-net', 'ONLINE', 'Real people, 1v1 and 2v2', ['joule'], () => app.go(online)), card('c-gym', 'BREAK ROOM', 'Lessons and practice', ['dirtnap'], () => app.go(training)),
      h('nav', null, tab('Crew', 'user', () => app.go(crew)), tab('Shop', 'bag', () => app.go(shop)), tab('Night pass', 'star', () => app.go(nightPass), passWaiting()), tab('Today', 'check', () => today(app), left))));
  document.addEventListener('name', () => { nm.textContent = save().name; }, { once: true });
  return { el, music: 'menu', enter: () => { app.lobby.cheer('me'); if (cardReady() && s.stats.fights) window.setTimeout(() => { if (app.screen?.el === el) daily(app); }, 500); } };
}

/** daily reward: a punch card with seven rows */
export function daily(app: App) {
  const s = save(), ready = cardReady(), at = s.card % 7; const rows = CARD.map((v, i) => h('li', { class: i < at || (!ready && at === 0 && s.card > 0) ? 'got' : i === at && ready ? 'now' : '' }, h('span', null, `Night ${i + 1}`), h('b', null, `${v} tips`), h('i')));
  const m = modal('Punch card', [h('p', null, ready ? 'One punch a day. The seventh night pays best. Missing a day does not reset the card.' : 'Already punched today. Come back tomorrow.'), h('ol', { class: 'punchcard' }, rows)], ready ? [['Punch', () => { const v = punch(); audio.sfx('punch', 1); audio.sfx('coin', 0.8, { wait: 0.3 }); rows[at].className = 'got just'; refreshTips(document); document.querySelectorAll('.sq .dot').forEach((e) => e.remove()); toast(`+${v} tips`, 'tip'); window.setTimeout(() => m.close(), 1100); return true; }, 'go']] : [['OK', null]], 'pc'); void app;
}
export function today(app: App) {
  const s = save(); modal('Today\'s tasks', [h('ul', { class: 'tasks' }, s.missions.map((m) => { const t = task(m.id); return h('li', { class: m.done ? 'done' : '' }, h('span', null, t.text), h('i', { class: 'xp' }, h('u', { style: { width: (m.have / t.goal) * 100 + '%' } })), h('em', null, m.done ? 'Done' : `${m.have}/${t.goal}`), h('b', null, `${t.tips} tips`)); })), h('p', { class: 'fine' }, 'New tasks every day. Each one also moves your night pass.')], [['OK', null]]); void app;
}
