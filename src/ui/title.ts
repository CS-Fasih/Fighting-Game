import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { charIndex } from '../sim/roster';
import { lookFor, wearing } from '../meta/economy';
import { save } from '../meta/save';
import { h } from './kit';
import { home } from './home';
import { welcome } from './training';

export function title(app: App): Screen {
  const me = save().main; const p = (id: string) => ({ c: charIndex(id), look: lookFor(charIndex(id), wearing(id)) }); const crew = [me, ...['velvet', 'broth', 'sameday', 'joule', 'dirtnap'].filter((i) => i !== me)];
  app.lobby.dark = 0; void app.lobby.setStage(0); app.lobby.cast({ a: { ...p(crew[0]), x: 0.1, z: 0.7, face: 1, pose: 'win' }, b: { ...p(crew[1]), x: 1.0, z: -1.15, face: -1 }, c: { ...p(crew[2]), x: 1.72, z: -0.35, face: -1 } }); app.lobby.aim([0.35, 0.72, 4.6], [0.3, 1.12, 0], -0.17, true);
  let going = false; const punch = () => { if (going) return; going = true; audio.unlock(); audio.music('menu'); el.classList.add('punched'); window.setTimeout(() => { audio.sfx('punch', 1); }, 230); window.setTimeout(() => audio.say('ann', 'title'), 560); window.setTimeout(() => (save().stats.fights || save().lessons ? app.go(home) : app.go(welcome)), 1250); };
  const el = h('div', { class: 'scr title', onclick: punch }, h('img', { class: 'logo', src: './assets/ui/logo.svg', alt: 'FIGHT SHIFT' }), h('div', { class: 'puncher' }, h('div', { class: 'timecard' }, h('b', null, 'NIGHT CREW'), h('span', null, 'IN'), h('em', null, '12:00 AM')), h('button', { class: 'clockb', 'data-first': '1', 'data-s': 'move' }, h('i'), h('span', null, 'PUNCH IN'))), h('p', { class: 'tag' }, 'The sun is late. Nobody clocks out.'));
  return { el };
}
