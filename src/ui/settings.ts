import type { App } from '../app';
import { openPrivacyForm, privacyForm } from '../meta/ads';
import { commit, save, wipe } from '../meta/save';
import { restore } from '../meta/shop';
import { SERVER } from '../net/online';
import { CREDITS, PRIVACY } from './legal';
import { back, btn, h, modal, say, scroller, slider, stepper, toast, toggle } from './kit';
import { opening } from './opening';
import { home } from './home';

export function settingsPanel(app: App, short = false): HTMLElement {
  const s = save().set, on = () => { commit(); app.applySettings(); }; const Q = ['auto', 'low', 'medium', 'high'] as const;
  return h('div', { class: 'sets' },
    h('section', null, h('h3', null, 'Sound'), slider('Music', s.music, 0, 1, (v) => { s.music = v; on(); }), slider('Effects', s.sfx, 0, 1, (v) => { s.sfx = v; on(); }), slider('Voices', s.voice, 0, 1, (v) => { s.voice = v; on(); })),
    h('section', null, h('h3', null, 'Touch buttons'), slider('Size', s.size, 0.75, 1.3, (v) => { s.size = v; on(); }), slider('Visibility', s.opacity, 0.25, 1, (v) => { s.opacity = v; on(); }), toggle('Stick stays in one place', s.fixed, (v) => { s.fixed = v; on(); }), toggle('Left-handed', s.swap, (v) => { s.swap = v; on(); }, 'Buttons on the left, stick on the right'), toggle('Vibration', s.haptics, (v) => { s.haptics = v; on(); })),
    h('section', null, h('h3', null, 'Picture'), stepper('Quality', [...Q], Q.indexOf(s.quality), (v) => ({ auto: 'Automatic', low: 'Low: saves battery', medium: 'Medium', high: 'High' })[v], (v) => { s.quality = v; on(); }), toggle('Replay the knockout', s.replay, (v) => { s.replay = v; on(); }), toggle('Show frame rate', s.fps, (v) => { s.fps = v; on(); })),
    short ? null : h('section', null, h('h3', null, 'Your card'), h('div', { class: 'two' }, btn('Change name', () => askName()), btn('Restore purchases', async () => { const n = await restore(); toast(n ? `${n} restored` : 'Nothing to restore', 'bag'); }), btn('Privacy', () => legal('Privacy', PRIVACY)), btn('Credits', () => legal('Credits', CREDITS)), btn('Watch the opening', () => app.go(opening(home))), privacyForm ? btn('Ad choices', () => void openPrivacyForm()) : null, btn('Delete my data', () => erase(app), 'danger'))));
}
const legal = (t: string, blocks: [string, string][]) => modal(t, [scroller(h('div', { class: 'legal' }, blocks.map(([a, b]) => [a ? h('h4', null, a) : null, h('p', null, b)])))], [['Close', null]], 'wide');

export function askName(then?: () => void) {
  const s = save(), i = h('input', { type: 'text', maxlength: '14', value: s.name, placeholder: 'Your name', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your name' }) as HTMLInputElement;
  const ok = () => { const n = i.value.replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14); if (!n) { i.focus(); return true; } s.name = n; s.named = true; commit(); document.dispatchEvent(new Event('name')); then?.(); return undefined; };
  const m = modal('Sign your time card', [h('p', null, 'Other players see this name when you play online. Please do not use your real full name.'), i], [['Sign', ok, 'go'], ['Later', () => then?.()]]); i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ok() !== true) m.close(); }); window.setTimeout(() => i.focus(), 200);
}

function erase(app: App) {
  modal('Delete everything?', [h('p', null, 'This removes your progress on this phone: tips, unlocked fighters, outfits and settings. It also deletes your name and rating from the online ladder. It cannot be undone. Purchases made with Google can be restored later, except tips.')], [['Delete everything', () => {
    void (async () => { let ok = true; const s = save(); if (SERVER && s.stats.online) try { const r = await fetch(SERVER + '/forget', { method: 'POST', body: JSON.stringify({ id: s.id, key: s.key }) }); ok = r.ok; } catch { ok = false; } if (!ok) { say('We could not reach the server, so nothing was deleted. Check your connection and try again.'); return; } wipe(); app.applySettings(); app.go(home); toast('All data deleted', 'check'); })();
  }, 'danger'], ['Keep it', null]]);
}

export function settings(app: App) { return { el: h('div', { class: 'scr settings' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'FUSE BOX')), scroller(h('div', { class: 'paper big' }, settingsPanel(app)))), back: () => app.go(home), music: 'menu' as const }; }
