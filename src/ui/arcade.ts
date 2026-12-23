import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { earn, giveFighter, lookFor, ownsFighter, wearing } from '../meta/economy';
import { commit, save, type Run } from '../meta/save';
import { ROSTER, charIndex } from '../sim/roster';
import type { MatchCfg } from '../sim/types';
import { ENDINGS } from './endings';
import { looksFor, seed, settle } from './flows';
import { home } from './home';
import { STAGE_NAMES, back, btn, face, h, hex, icon, modal, num, stepper } from './kit';
import { report } from './results';
import { picker } from './select';

export const ARCADE_LEN = 8; const NIGHTS = ['Quiet night', 'Busy night', 'Full moon'], CURVE = [[1, 1, 1, 2, 2, 2, 3, 3], [2, 2, 3, 3, 4, 4, 5, 5], [4, 5, 5, 6, 6, 7, 7, 8]];
const HOME_STAGE: Record<string, number> = { joule: 0, broth: 1, terminus: 2, stat: 3, suds: 4, velvet: 5, sameday: 6, lullaby: 5, brine: 7, latch: 8, bramble: 9, dirtnap: 10, curfew: 11 };

export function arcade(app: App): Screen { return save().run ? board(app) : setup(app); }

function setup(app: App): Screen {
  const s = save(); const mine = [charIndex(s.main)]; let lv = 1; return picker(app, { title: 'NIGHT SHIFT', mine, stage: 11, onChange: () => { s.main = ROSTER[mine[0]].id; commit(); }, note: 'Seven workers stand between you and the Night Manager. Beat them all and the sun can come up.', bar: [stepper('Tonight', NIGHTS, lv, (v) => v, (_, i) => { lv = i; })], go: 'Start shift', back: () => app.go(home), onGo: () => {
    const c = mine[0], l = ROSTER.map((_, i) => i).filter((i) => i !== c && i !== 12), foes: number[] = []; while (foes.length < 7) foes.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); foes.push(12); s.run = { c, skin: wearing(ROSTER[c].id), lv, at: 0, foes, stages: foes.map((f) => HOME_STAGE[ROSTER[f].id]), seed: seed(), tries: 0 }; commit(); app.go(board);
  } });
}

function board(app: App): Screen {
  const s = save(), r = s.run!; const foe = ROSTER[r.foes[r.at]]; app.lobby.dark = 0.35; void app.lobby.setStage(r.stages[r.at]); app.lobby.cast({ a: { c: r.c, look: lookFor(r.c, r.skin), x: -1.95, face: 1 }, b: { c: r.foes[r.at], look: lookFor(r.foes[r.at], r.foes[r.at] === r.c ? 1 : 0), x: 1.95, face: -1 } }); app.lobby.aim([0, 1.06, 5.5], [0, 1.18, 0], 0);
  const el = h('div', { class: 'scr board' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'NIGHT SHIFT'), h('p', { class: 'fine' }, `${NIGHTS[r.lv]}${r.tries ? `, ${r.tries} ${r.tries === 1 ? 'retry' : 'retries'}` : ''}`), h('div', { class: 'grow' }), h('button', { class: 'chip', onclick: () => modal('Leave this shift?', [h('p', null, 'The night starts again from the first fight. Tips you earned stay yours.')], [['Leave it', () => { s.run = null; commit(); app.go(arcade); }, 'danger'], ['Keep working', null]]) }, icon('x'), h('span', null, 'Start over'))),
    h('div', { class: 'next' }, h('small', null, r.at === 7 ? 'The last one' : `Fight ${r.at + 1} of ${ARCADE_LEN}`), h('h2', null, foe.name), h('p', null, `${foe.job}, ${STAGE_NAMES[r.stages[r.at]]}`), h('blockquote', null, foe.quote.intro[0]), (() => { const b = btn('Clock in', () => fightNext(app), 'go big', 'play'); b.dataset.first = '1'; b.dataset.s = 'punch'; return b; })()),
    h('ol', { class: 'rota' }, r.foes.map((f, i) => h('li', { class: (i < r.at ? 'done' : i === r.at ? 'now' : 'later') + (i === 7 ? ' boss' : ''), style: { '--c': hex(ROSTER[f].color) } }, h('time', null, '12:00'), h('span', { class: 'ph' }, h('img', { src: face(ROSTER[f].id), alt: '' })), h('b', null, i > r.at && i === 7 ? '???' : ROSTER[f].name), i < r.at ? h('em', { class: 'stamp' }, 'Sent home') : null)))); return { el, back: () => app.go(home), music: 'menu' };
}

function fightNext(app: App) {
  const s = save(), r = s.run as Run, foe = r.foes[r.at], lv = CURVE[r.lv][r.at], chars = [r.c, -1, foe, -1]; const cfg: MatchCfg = { chars, owner: [0, 0, 2, 2], ai: [0, 0, lv, 0], rounds: 2, time: 60, rule: 'one', stage: r.stages[r.at], seed: seed() }; app.input.split = false;
  void app.start({ cfg, looks: looksFor(chars, [r.skin, 0, 0, 0]), names: [s.name || 'You', null, ROSTER[foe].title, null], kind: 'arcade', team: 0, onEnd: (t, f) => {
    const res = settle(t, { arcade: true, level: lv }); if (t.won) { r.at++; commit(); if (r.at >= ARCADE_LEN) { report(app, f, t, res, { title: 'THE CLOCK MOVES', buttons: [['See the sunrise', () => void app.leave(ending), 'go']] }); return; } report(app, f, t, res, { buttons: [['Next', () => void app.leave(board, true), 'go'], ['Home', () => void app.leave(home, true)]] }); }
    else { r.tries++; commit(); report(app, f, t, res, { buttons: [['Try again', () => { cfg.seed = seed(); void app.start({ ...f.o, cfg }, false); }, 'go'], ['Leave', () => void app.leave(board)]] }); }
  } });
}

export function ending(app: App): Screen {
  const s = save(), r = s.run!, d = ROSTER[r.c], best = s.arcade[d.id] ?? 0, first = !best, up = r.lv + 1 > best; let bonus = first ? 500 : up ? 300 : 100; const boss = r.lv === 2 && !ownsFighter('curfew'); s.run = null; if (up) s.arcade[d.id] = r.lv + 1; earn(bonus); if (boss) giveFighter('curfew'); commit(); const L = app.lobby; L.dark = 0; L.dawn = 0; void L.setStage(0); L.cast({ me: { c: r.c, look: lookFor(r.c, r.skin), x: 0.95, z: 1.1, face: 1, pose: 'win' } }); L.aim([-2.7, 0.95, 4.6], [2.6, 1.5, -0.4], -0.1, true); audio.sfx('unlock', 0.9, { wait: 5.2 }); audio.sfx('cheer', 0.4, { wait: 5.4 });
  const el = h('div', { class: 'scr ending', style: { '--c': hex(d.color) } }, h('div', { class: 'tale' }, h('h1', null, 'GOOD MORNING'), h('p', null, ENDINGS[d.id]), h('p', { class: 'pay' }, icon('tip'), h('b', null, `+${num(bonus)} tips`), h('span', null, first ? ` for ${d.name}'s first sunrise` : up ? ` for a harder night` : ' overtime pay')), boss ? h('p', { class: 'pay' }, icon('user'), h('b', null, 'CURFEW joins your crew')) : null, (() => { const b = btn('Go home', () => app.go(home), 'go big'); b.dataset.first = '1'; return b; })())); let t = 0;
  // the sun really comes up: about seven seconds from night to morning
  return { el, back: () => app.go(home), music: 'menu', leave: () => { L.dawn = 0; }, tick: (dt) => { if (!L.ready) return; t += dt; const k = Math.min(1, Math.max(0, (t - 0.7) / 7)), e = k * k * (3 - 2 * k), q = Math.min(1, t / 11); L.dawn = e; L.aim([-2.7 + 0.5 * q, 0.95 + 0.2 * q, 4.6 - 0.2 * q], [2.6, 1.5, -0.4], -0.1, true); } };
}
