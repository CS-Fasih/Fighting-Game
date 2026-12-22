import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { ADS_PER_DAY, canReward, reward } from '../meta/ads';
import { PASS, PASS_STEP, SKINS, claim, earn, ownsSkin, passTier, passWaiting, rewardText, type Reward } from '../meta/economy';
import { save, today as day } from '../meta/save';
import { PRODUCTS, buy, owned, priceOf, product, storeReady, type Product } from '../meta/shop';
import { Capacitor } from '@capacitor/core';
import { ROSTER, charIndex } from '../sim/roster';
import { crew } from './crew';
import { home } from './home';
import { back, btn, face, h, hex, icon, modal, num, portrait, price, refreshTips, scroller, tips, toast } from './kit';

async function purchase(p: Product, then: () => void) {
  if (!storeReady()) { modal(p.name, [h('p', null, Capacitor.isNativePlatform() ? 'Google Play did not answer. Check your connection and try again.' : 'Purchases go through Google Play, so they only work in the Android app.')]); return; } const r = await buy(p);
  if (r === 'ok') { audio.sfx('unlock'); toast(`${p.name}: thank you!`, 'bag'); then(); } else if (r === 'pending') modal('Almost there', [h('p', null, 'Google is still waiting for the payment. Your purchase appears by itself as soon as it is done.')]); else if (r === 'unavailable') modal('That did not work', [h('p', null, 'You were not charged. Please try again in a moment.')]);
}

/** a vending machine */
export function shop(app: App): Screen {
  const again = () => app.go(shop); app.lobby.dark = 0.55; void app.lobby.setStage(4); app.lobby.cast({}); app.lobby.aim([0, 1.3, 6], [0, 1.2, 0], 0);
  const ART: Record<string, Node> = { starter_kit: h('img', { src: portrait('terminus'), alt: '' }), night_pass_1: h('div', { class: 'ticket' }, 'NIGHT PASS'), full_crew: h('div', { class: 'three' }, ['suds', 'brine', 'curfew'].map((i) => h('img', { src: portrait(i), alt: '' }))), no_ads: h('div', { class: 'moon' }), tips_small: coins(1), tips_medium: coins(2), tips_large: coins(3) };
  const slot = (code: string, art: Node, name: string, sub: string, foot: Node | string, go: (() => void) | null, tag = '') => h('button', { class: 'slot' + (go ? '' : ' sold'), disabled: !go, onclick: go ?? undefined }, h('span', { class: 'item' }, art), tag ? h('i', { class: 'flag' }, tag) : null, h('b', null, name), h('small', null, sub), h('span', { class: 'plate' }, h('em', null, code), foot));
  const item = (id: string, code: string) => { const p = product(id)!, had = p.once && owned(id); return slot(code, ART[id], p.name, p.text, had ? 'Yours' : priceOf(p), had ? null : () => void purchase(p, again), had ? '' : p.tag ?? ''); }; const left = ADS_PER_DAY - save().adsToday;
  const vid = slot('B4', h('div', { class: 'tele' }, icon('play')), 'Watch and earn', Capacitor.isNativePlatform() ? `${left} of ${ADS_PER_DAY} left today` : 'In the Android app', h('span', null, '+100 tips'), canReward() ? async () => { audio.sleep(true); const ok = await reward(); audio.sleep(false); if (ok) { earn(100); audio.sfx('coin'); toast('+100 tips', 'tip'); again(); } } : null);
  // three outfits a day for tips
  let r = 7; for (const ch of day()) r = (r * 33 + ch.charCodeAt(0)) >>> 0; const picks: [string, number][] = []; for (let i = 0; i < 60 && picks.length < 3; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; const id = ROSTER[(r >>> 9) % 13].id, n = 1 + ((r >>> 20) & 1); if (!ownsSkin(id, n) && !picks.some((p) => p[0] === id)) picks.push([id, n]); }
  const el = h('div', { class: 'scr shop' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'VENDING'), h('div', { class: 'grow' }), tips()), h('div', { class: 'machine' }, h('div', { class: 'glass' }, h('div', { class: 'shelf' }, item('starter_kit', 'A1'), item('night_pass_1', 'A2'), item('full_crew', 'A3'), item('no_ads', 'A4')), h('div', { class: 'shelf' }, item('tips_small', 'B1'), item('tips_medium', 'B2'), item('tips_large', 'B3'), vid))),
    h('div', { class: 'paper rail' }, h('h3', null, 'On the rail today'), picks.map(([id, n]) => h('button', { class: 'rack1', onclick: () => app.go((a) => crew(a, charIndex(id), 'Outfits')) }, h('img', { src: face(id), alt: '', style: { background: hex(ROSTER[charIndex(id)].color) } }), h('span', null, h('b', null, ROSTER[charIndex(id)].name), SKINS[n].name), price(SKINS[n].price))), h('p', { class: 'fine' }, 'Everything here changes how you look or who you can pick. Nothing makes a fighter stronger.'))); void PRODUCTS;
  return { el, back: () => app.go(home), music: 'menu' };
}
const coins = (n: number) => h('div', { class: 'jar j' + n }, Array.from({ length: n * 3 + 1 }, (_, i) => h('i', { style: { '--i': i } }, icon('tip'))));

const thumb = (r: Reward | null) => { if (!r) return h('span', { class: 'none' }); if (r.tips) return h('span', { class: 'rw' }, icon('tip'), h('b', null, num(r.tips))); const id = r.skin?.[0] ?? r.fighter!; return h('span', { class: 'rw ' + (r.skin ? 'k' + r.skin[1] : 'kf') }, h('img', { src: face(id), alt: '', style: { background: hex(ROSTER[charIndex(id)].color) } }), h('b', null, r.skin ? SKINS[r.skin[1]].name : 'Fighter')); };
export function nightPass(app: App): Screen {
  const s = save(), t = passTier(), plus = s.pass.premium; app.lobby.dark = 0.6; void app.lobby.setStage(11); app.lobby.cast({}); app.lobby.aim([0, 1.4, 6], [0, 1.5, 0], 0);
  const cell = (i: number, p: boolean) => { const r = p ? PASS[i].plus : PASS[i].free, got = (p ? s.pass.gotP : s.pass.got).includes(i), can = !!r && !got && i < t && (!p || plus); return h('button', { class: 'cell' + (p ? ' plus' : '') + (got ? ' got' : can ? ' can' : ''), disabled: !can, 'aria-label': r ? rewardText(r) : 'nothing', onclick: () => { const x = claim(i, p); if (!x) return; audio.sfx(x.tips ? 'coin' : 'unlock'); toast(rewardText(x), x.tips ? 'tip' : 'gift'); refreshTips(document); const keep = track.scrollLeft; app.go((a) => { const n = nightPass(a); queueMicrotask(() => { n.el.querySelector('.track')!.scrollLeft = keep; }); return n; }); } }, thumb(r), got ? icon('check') : null, p && !plus ? h('i', { class: 'lk' }, icon('lock')) : null); };
  const track = scroller(h('div', { class: 'track' }, PASS.map((_, i) => h('div', { class: 'col' + (i < t ? ' on' : '') }, cell(i, true), h('i', { class: 'num' }, String(i + 1)), cell(i, false)))), 'x');
  const el = h('div', { class: 'scr pass' }, h('header', null, back(() => app.go(home)), h('h1', { class: 'neon' }, 'NIGHT PASS'), h('p', { class: 'fine' }, `Season 1. Step ${t} of ${PASS.length}. ${t < PASS.length ? `${PASS_STEP - (s.pass.points % PASS_STEP)} points to the next one.` : 'All done!'}`), h('div', { class: 'grow' }), tips()), h('div', { class: 'passrow' }, h('div', { class: 'lab' }, h('b', { class: 'pl' }, 'Plus'), h('b', null, 'Free')), track), h('footer', null, h('p', null, 'Every fight and every daily task gives points. The season has no end date, so nothing runs out.'), plus ? h('em', null, icon('check'), 'Plus is yours') : btn(h('span', null, `Get Plus for ${priceOf(product('night_pass_1')!)}`), () => void purchase(product('night_pass_1')!, () => app.go(nightPass)), 'gold big')));
  window.setTimeout(() => { track.scrollLeft = Math.max(0, (t - 3)) * (track.scrollWidth / PASS.length); }, 0); void passWaiting; return { el, back: () => app.go(home), music: 'menu' };
}
