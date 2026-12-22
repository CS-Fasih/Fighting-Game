import type { App } from '../app';
import type { Fight } from '../game/fight';
import { ROSTER } from '../sim/roster';
import { act } from '../sim/kit';
import { btn, h, scroller } from './kit';
import { moveTable } from './moves';
import { settingsPanel } from './settings';

export function pauseMenu(app: App, f: Fight, close: () => void) {
  const side = h('div', { class: 'paper pside' }); const c = act(f.cur, f.o.team).c; const show = (n: Node) => { side.replaceChildren(n); }; const online = !!f.o.online;
  const el = h('div', { class: 'pausem' }, h('div', { class: 'pmain' }, h('h1', { class: 'neon' }, online ? 'STILL ON THE CLOCK' : 'ON A BREAK'), online ? h('p', { class: 'warn' }, 'The fight goes on while you are here.') : null, (() => { const b = btn('Back to work', close, 'go big', 'play'); b.dataset.first = '1'; return b; })(), btn('Moves', () => show(moveTable(c)), '', 'P'), btn('Settings', () => show(scroller(settingsPanel(app, true))), '', 'gear'), f.o.kind === 'versus' || f.o.kind === 'local' || f.o.kind === 'training' ? btn('Start over', () => { close(); if (f.o.again) f.o.again(); else void app.start({ ...f.o }, false); }, '', 'swap') : null, btn(online ? 'Give up and leave' : 'Leave', () => { app.locked = true; quit(); }, 'quiet', 'x')), side);
  const quit = () => { close(); app.locked = true; onQuit?.(app, f); }; show(moveTable(c)); void ROSTER; return { el, close };
}
let onQuit: ((app: App, f: Fight) => void) | null = null;
/** what happens when a fight is left early depends on how it was started */
export const setQuit = (f: (app: App, fight: Fight) => void) => { onQuit = f; };
