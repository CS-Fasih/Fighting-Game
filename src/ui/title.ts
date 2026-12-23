import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { save } from '../meta/save';
import { h } from './kit';
import { crewScene } from './crewScene';
import { home } from './home';
import { opening } from './opening';
import { welcome } from './training';

export function title(app: App): Screen {
  crewScene(app, true);
  let going = false; const punch = () => { if (going) return; going = true; audio.unlock(); audio.music('menu'); el.classList.add('punched'); window.setTimeout(() => { audio.sfx('punch', 1); }, 230); window.setTimeout(() => audio.say('ann', 'title'), 560); window.setTimeout(() => (save().stats.fights || save().lessons ? app.go(home) : app.go(save().seen.includes('opening') ? welcome : opening(welcome))), 1250); };
  const el = h('div', { class: 'scr title', onclick: punch }, h('img', { class: 'logo', src: './assets/ui/logo.svg', alt: 'FIGHT SHIFT' }), h('div', { class: 'puncher' }, h('div', { class: 'timecard' }, h('b', null, 'NIGHT CREW'), h('span', null, 'IN'), h('em', null, '12:00 AM')), h('button', { class: 'clockb', 'data-first': '1', 'data-s': 'move' }, h('i'), h('span', null, 'PUNCH IN'))), h('p', { class: 'tag' }, 'The sun is late. Nobody clocks out.'));
  return { el };
}
