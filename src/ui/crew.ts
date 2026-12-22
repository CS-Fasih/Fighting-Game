import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { FightSounds } from '../audio/fightSounds';
import { FIGHTER_PRICE, SKINS, canPlay, giveSkin, guests, lookFor, ownsFighter, ownsSkin, pay, wearing } from '../meta/economy';
import { commit, save } from '../meta/save';
import { ROSTER, charIndex } from '../sim/roster';
import { ENDINGS } from './endings';
import { home } from './home';
import { back, btn, clear, face, h, hex, icon, modal, num, pips, price, put, refreshTips, scroller, statBlock, tips, toast } from './kit';
import { moveTable } from './moves';
import { unlock } from './select';
import { nightPass, shop } from './shop';
import { practice } from './training';

let last = -1;
/** meet the fighters: story, moves you can watch, outfits */
export function crew(app: App, start?: number, tab0: 'Story' | 'Moves' | 'Outfits' = 'Story'): Screen {
  let c = typeof start === 'number' ? start : last >= 0 ? last : charIndex(save().main), tab = tab0, skin = wearing(ROSTER[c].id); const free = guests(); const paper = h('div', { class: 'paper info' }), under = h('div', { class: 'under' }), tabs = h('div', { class: 'tabs' }); const sounds = new FightSounds(true);
  const cast = () => app.lobby.cast({ me: { c, look: lookFor(c, skin), x: 0, face: 1 } }); const HOME = [0, 1, 2, 3, 4, 5, 6, 5, 7, 8, 9, 10, 11];
  const faces = h('div', { class: 'crewlist' }, ROSTER.map((d, i) => h('button', { class: 'face', style: { '--c': hex(d.color) }, 'aria-label': d.name, 'data-s': 'move', onclick: () => { c = last = i; skin = wearing(d.id); audio.say('ann', 'n_' + d.id, { vol: 0.8 }); void app.lobby.setStage(HOME[i]); draw(); app.lobby.cheer('me'); } }, h('img', { src: face(d.id), alt: '' }), h('i', { class: 'lk' }, icon('lock')))));
  const outfit = (n: number) => {
    const d = ROSTER[c], s = SKINS[n], own = ownsSkin(d.id, n), worn = wearing(d.id) === n; const act = () => { skin = n; cast(); if (own) { save().wear[d.id] = n; commit(); } draw(); };
    return h('div', { class: 'fit' + (skin === n ? ' on' : '') }, h('button', { class: 'pic s' + n, style: { '--c': hex(d.color) }, 'aria-label': 'Try ' + s.name, onclick: act }, h('img', { src: face(d.id), alt: '' })), h('span', null, h('b', null, s.name), h('small', null, n === 0 ? 'Work clothes' : n === 1 ? 'Same uniform, other colours' : n === 2 ? 'What they wear at home' : 'Solid gold, night pass only')), own ? (worn ? h('em', null, 'Wearing') : btn('Wear', act)) : s.pass ? btn('Night pass', () => app.go(nightPass), 'quiet') : btn(price(s.price), () => { skin = n; cast(); if (save().tips < s.price) { modal(s.name, [h('p', null, `This outfit costs ${num(s.price)} tips and you have ${num(save().tips)}.`)], [['Get more tips', () => app.go(shop), 'go'], ['Not now', null]]); return; } modal(`${s.name} for ${d.name}`, [h('p', { class: 'lead' }, price(s.price))], [['Buy', () => { if (!pay(s.price)) return; giveSkin(d.id, n); save().wear[d.id] = n; commit(); audio.sfx('unlock'); toast(`${d.name} wears ${s.name}`, 'bag'); draw(); }, 'go'], ['Not now', null]]); draw(); }, 'gold'));
  };
  const draw = () => {
    const d = ROSTER[c]; [...faces.children].forEach((e, i) => { e.classList.toggle('on', i === c); e.classList.toggle('lock', !canPlay(ROSTER[i].id)); }); cast(); clear(tabs); for (const t of ['Story', 'Moves', 'Outfits'] as const) tabs.append(h('button', { class: t === tab ? 'on' : '', onclick: () => { tab = t; if (t !== 'Outfits') skin = wearing(d.id); draw(); } }, t)); clear(paper); el.style.setProperty('--c', hex(d.color));
    if (tab === 'Story') paper.append(scroller(h('div', { class: 'story' }, h('h2', null, d.name), h('p', { class: 'job' }, `${d.title}. ${d.job}.`), h('p', null, d.bio), h('dl', { class: 'facts' }, h('dt', null, 'Fights with'), h('dd', null, d.style), h('dt', null, 'Works at'), h('dd', null, d.home), h('dt', null, 'Hard to learn'), h('dd', null, pips(d.difficulty, 3))), statBlock(c), h('blockquote', null, d.quote.win[0]), save().arcade[d.id] ? h('p', { class: 'tale2' }, h('b', null, 'After the sunrise. '), ENDINGS[d.id]) : null)));
    else if (tab === 'Moves') paper.append(h('p', { class: 'fine' }, 'Tap a move to watch it.'), moveTable(c, (m) => { skin = wearing(d.id); app.lobby.demo('me', d.moves.indexOf(m)); })); else paper.append(h('div', { class: 'fits' }, SKINS.map((_, i) => outfit(i))));
    clear(under); put(under, h('b', null, d.name), canPlay(d.id) ? h('div', null, save().main === d.id ? h('em', null, icon('check'), 'Your main') : btn('Make main', () => { save().main = d.id; commit(); toast(`${d.name} is on your time card`, 'check'); draw(); }), btn('Practice', () => practice(app, c), '', 'P')) : btn(h('span', null, 'Hire for ', price(FIGHTER_PRICE[d.id])), () => unlock(app, c, draw), 'gold'), free.includes(d.id) && !ownsFighter(d.id) ? h('small', null, 'Free to try today') : d.id === 'curfew' && !ownsFighter(d.id) ? h('small', null, 'Or beat Night Shift on Full moon') : null); refreshTips(el);
  };
  const el = h('div', { class: 'scr crew' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'THE CREW'), h('div', { class: 'grow' }), tips()), faces, under, h('div', { class: 'ipan' }, tabs, paper)); app.lobby.dark = 0; void app.lobby.setStage(HOME[c]); app.lobby.aim([0.1, 1.05, 4.7], [0, 0.92, 0], 0.085); app.lobby.onDemo = (e, s) => sounds.events(e.filter((q) => q.t !== 'super'), s); draw();
  return { el, back: () => app.go(home), leave: () => { app.lobby.onDemo = null; }, music: 'menu' };
}
