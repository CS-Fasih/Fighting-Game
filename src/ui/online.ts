import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { canPlay, lookFor, wearing } from '../meta/economy';
import { commit, save } from '../meta/save';
import { Online, SERVER, configFor, type Pick } from '../net/online';
import type { Mode, RoomRules, Seat } from '../net/protocol';
import { ROSTER, charIndex } from '../sim/roster';
import { looksFor, settle } from './flows';
import { home } from './home';
import { LEVELS, STAGE_NAMES, back, btn, clear, face, h, hex, icon, modal, put, stepper, toast } from './kit';
import { report } from './results';
import { picker, rulesModal } from './select';
import { askName } from './settings';

const MODES: [Mode, string, string][] = [['solo', 'One on one', 'Ranked. One fighter each.'], ['duo', 'Two each', 'Two players, two fighters each. Swap when you like.'], ['team', 'Four players', 'Two against two. One fights, the partner waits off-screen.']];
const WHY: Record<string, string> = { offline: 'We could not reach the game server. Check your connection and try again.', full: 'That room is full.', gone: 'There is no room with that code, or it has closed.', update: 'Your game is out of date. Please update it in the Play Store.', identity: 'The server did not accept your player number. Restart the game and try again.' };
const EMOTES = ['Good luck!', 'Nice one!', 'Ouch!', 'Again?', 'Thanks!', 'Good fight!'];

let net: Online | null = null; let refresh: (() => void) | null = null, onRated: ((change: number, rating: number) => void) | null = null, onAgain: ((n: number, of: number) => void) | null = null;
const place = (seat: number, mode: Mode) => (mode === 'team' ? seat : seat);
const mates = (seats: Seat[], n: number) => seats.find((p) => p.seat === n);

export function leaveOnline(app: App) { net?.close(); net = null; void app.leave(online); }

function connect(app: App): Online {
  net?.close(); const s = save(); const n = (net = new Online({ id: s.id, key: s.key, name: s.name || 'Rookie' }, {
    room: () => refresh?.(), wait: (k) => { looking = k; refresh?.(); }, link: () => refresh?.(), error: (why) => { stop(); modal('Online', [h('p', null, WHY[why] ?? why)]); }, closed: () => { if (app.fight?.o.online) toast('Connection to the server lost', 'wifi'); else { stop(); toast('Connection lost', 'wifi'); } },
    left: (_seat, name) => { toast(`${name || 'A player'} left`, 'user'); onAgain?.(-1, 0); refresh?.(); }, emote: (seat, k) => { audio.sfx('chime', 0.5); toast(`${n.name(seat)}: ${EMOTES[k] ?? EMOTES[0]}`, 'user'); }, again: (seats) => { onAgain?.(seats.length, n.room?.seats.filter((p) => !p.away).length ?? 2); }, rated: (m) => { const me = m.seats.find((p) => p.seat === n.room?.you); if (me) onRated?.(me.change, me.rating); },
    start: (info, session) => {
      state = 'lobby'; const { cfg } = configFor(info), me = n.room!.you, team = (me >> 1) as 0 | 1; const skins = [0, 0, 0, 0], names: (string | null)[] = [null, null, null, null]; for (let i = 0; i < 4; i++) { const p = info.mode === 'team' ? mates(info.seats, i) : mates(info.seats, i & 2); if (p) { skins[i] = p.skins[info.mode === 'duo' ? i & 1 : 0] ?? 0; names[i] = p.name; } else if (cfg.chars[i] >= 0) names[i] = 'Computer'; } onRated = onAgain = null; void place;
      app.input.split = false; const rated = h('p', { class: 'rated' }); void app.start({ cfg, looks: looksFor(cfg.chars, skins), names, kind: 'online', team, online: n, session, onFrame: (f) => { const m = f.cur, a = m.fs[team * 2 + (team ? m.a1 : m.a0)]; app.hud.info(m.ph === 1 && info.mode === 'team' && m.o[team * 2 + a.slot] !== me ? 'Your partner is fighting. Press SWAP to ask for a change.' : ''); }, onEnd: (t, f) => {
        app.hud.info(''); const res = settle(t, { online: true, level: 5 }); if (f.walkover >= 0) rated.textContent = f.walkover === team ? 'The other side left. You win.' : 'Your side left the fight.'; onRated = (c, r) => { rated.textContent = `Rating ${r} (${c >= 0 ? '+' : ''}${c})`; save().seen = save().seen.filter((x) => !x.startsWith('rating:')).concat('rating:' + r); commit(); };
        const againB = h('span', null, 'Again'); const wait = h('div', { class: 'emotes' }, EMOTES.map((e, i) => i === 0 || i === 2 ? null : h('button', { class: 'chip', onclick: () => { n.send({ t: 'emote', n: i }); toast(`You: ${e}`, 'user', 1500); } }, e))); void againB;
        report(app, f, t, res, { extra: h('div', null, rated, wait), buttons: f.walkover >= 0 ? [['Back', () => leaveOnline(app), 'go']] : [['Again', () => { n.send({ t: 'again' }); hold(app, n); }, 'go'], ['Leave', () => leaveOnline(app)]] });
      } });
    },
  })); return n;
}
/** after "Again": wait for the others, still in the arena */
function hold(app: App, n: Online) { const p = h('p', null, 'Asking the others...'); const m = modal('One more?', [p], [['Leave', () => { onAgain = null; leaveOnline(app); }]]); const t = window.setInterval(() => { if (!app.fight?.done || n !== net) { clearInterval(t); m.close(); } }, 200); onAgain = (k, of) => { if (k < 0) { p.textContent = 'The other side has left.'; } else p.textContent = `${k} of ${of} want another round.`; }; }

let state: 'pick' | 'search' | 'lobby' = 'pick', looking = 0, since = 0; const stop = () => { net?.close(); net = null; state = 'pick'; refresh?.(); };

export function online(app: App): Screen {
  const s = save(), q = s.online; if (!net) state = 'pick'; while (q.a.length < 2) q.a.push(q.a[0] === 1 ? 0 : 1); q.a = q.a.map((c, i) => (ROSTER[c] && canPlay(ROSTER[c].id) ? c : i)); if (q.a[0] === q.a[1]) q.a[1] = q.a[0] === 1 ? 0 : 1; let mode = (MODES.some((m) => m[0] === q.mode) ? q.mode : 'solo') as Mode; const main = h('div', { class: 'netmain' }), mine = h('div', { class: 'netme' });
  const pick = (): Pick => { const l = mode === 'duo' ? q.a : [q.a[0]]; return { chars: l, skins: l.map((c) => wearing(ROSTER[c].id)) }; };
  const named = (f: () => void) => { if (s.named) f(); else askName(f); };
  const cast = () => { const l = mode === 'duo' ? q.a : [q.a[0]]; app.lobby.cast({ a: { c: l[0], look: lookFor(l[0], wearing(ROSTER[l[0]].id)), x: 0.1, face: 1 }, b: l[1] === undefined ? null : { c: l[1], look: lookFor(l[1], wearing(ROSTER[l[1]].id)), x: -0.95, z: -0.7, face: 1 } }); };
  const me = () => { clear(mine); const l = mode === 'duo' ? q.a : [q.a[0]]; mine.append(h('button', { class: 'nameplate', onclick: () => app.go((a) => picker(a, { title: mode === 'duo' ? 'PICK TWO' : 'YOUR FIGHTER', mine: mode === 'duo' ? q.a : [q.a[0]], stage: 0, go: 'Done', back: () => a.go(online), onGo: () => { const m = a.screen!; void m; commit(); net?.send({ t: 'pick', ...pick() }); a.go(online); }, onChange: () => { /* the array is shared */ } })) }, h('b', null, l.map((c) => ROSTER[c].name).join(' + ')), h('span', null, 'Tap to change'))); };
  const draw = () => {
    clear(main); me(); cast(); if (!SERVER) { main.append(h('div', { class: 'paper off' }, h('h2', null, 'Not switched on yet'), h('p', null, 'Online fights need the game server, and this build does not know where it is. Everything else works.'), h('p', { class: 'fine' }, 'For the owner: docs/ONLINE.md explains how to put the server on Cloudflare in one command.'))); return; }
    if (state === 'search') { const sec = h('b', null, '0'); const t = window.setInterval(() => { if (!sec.isConnected) return clearInterval(t); sec.textContent = String(Math.floor((performance.now() - since) / 1000)); }, 250); main.append(h('div', { class: 'paper searching' }, h('div', { class: 'spin' }), h('h2', null, 'Looking for somebody awake'), h('p', null, sec, ' seconds. ', looking > 1 ? `${looking} players are looking right now.` : mode === 'team' ? 'After 18 seconds the computer fills the empty places.' : 'You are first in line.'), btn('Cancel', () => stop(), '', 'x'))); return; }
    const r = net?.room; if (state === 'lobby' && r) { main.append(lobbyView(app, r.code, r.mode, r.seats, r.you, r.host, r.rules, r.open)); return; } if (state === 'lobby') { main.append(h('div', { class: 'paper searching' }, h('div', { class: 'spin' }), h('h2', null, 'Opening the door'))); return; }
    const code = h('input', { type: 'text', maxlength: '5', placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Room code' }) as HTMLInputElement; const join = () => { const c = code.value.trim().toUpperCase(); if (c.length !== 5) { toast('A code has five letters or numbers', 'x'); code.focus(); return; } named(() => { state = 'lobby'; const n = connect(app); n.join(c, pick()); draw(); }); }; code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    main.append(h('div', { class: 'modes' }, MODES.map(([m, t, sub], i) => { const b = h('button', { class: 'card c-m' + i + (m === mode ? ' on' : ''), onclick: () => { mode = m; q.mode = m; commit(); draw(); } }, h('b', null, t), h('p', null, sub)); if (!i) b.dataset.first = '1'; return b; })),
      h('div', { class: 'netgo' }, btn('Find a fight', () => named(() => { state = 'search'; since = performance.now(); looking = 0; const n = connect(app); n.find(mode, pick()); draw(); }), 'go big', 'net'), h('div', { class: 'priv' }, h('h3', null, 'With friends'), btn('Open a room', () => named(() => { state = 'lobby'; const n = connect(app); void n.create(mode, pick()); draw(); }), '', 'user'), h('div', { class: 'joinrow' }, code, btn('Join', join)))));
  };
  refresh = () => { if (net?.room && state === 'search') state = 'lobby'; if (el.isConnected || !app.fight) draw(); };
  const el = h('div', { class: 'scr net' }, h('header', null, back(() => { if (state !== 'pick') stop(); else app.go(home); }), h('h1', { class: 'neon' }, 'ONLINE'), h('div', { class: 'grow' }), h('button', { class: 'chip', onclick: () => askName(() => app.go(online)) }, icon('user'), h('span', null, s.name || 'Sign your card')), SERVER ? h('button', { class: 'chip', onclick: () => void ladder() }, icon('trophy'), h('span', null, 'Ladder')) : null), mine, main);
  app.lobby.dark = 0; void app.lobby.setStage(0); app.lobby.aim([0.1, 1.05, 4.7], [0, 1.0, 0], 0.25); draw(); return { el, back: () => { if (state !== 'pick') stop(); else app.go(home); }, leave: () => { refresh = null; }, music: 'menu' };
}

function lobbyView(app: App, code: string, mode: Mode, seats: Seat[], you: number, host: number, rules: RoomRules, open: boolean): HTMLElement {
  const n = net!, all = mode === 'team' ? [0, 1, 2, 3] : [0, 2], me = seats.find((p) => p.seat === you), boss = you === host; const seat = (k: number) => { const p = seats.find((q) => q.seat === k); if (!p) return h('button', { class: 'seat empty', disabled: !open, onclick: () => n.send({ t: 'seat', seat: k }) }, h('span', null, open ? (mode === 'team' ? 'Free. Tap to sit here.' : 'Waiting for a friend') : 'Computer')); return h('div', { class: 'seat t' + (k >> 1) + (p.ready || k === host ? ' ready' : '') }, h('span', { class: 'fs' }, p.chars.slice(0, mode === 'duo' ? 2 : 1).map((c) => h('img', { src: face(ROSTER[c]?.id ?? 'joule'), alt: '', style: { background: hex(ROSTER[c]?.color ?? 0) } }))), h('span', null, h('b', null, p.name), h('small', null, `${k === you ? 'You. ' : ''}Rating ${p.rating}`)), h('em', { class: 'stamp' }, k === host ? 'Host' : p.ready ? 'Ready' : 'Not ready')); };
  const enough = seats.length >= (mode === 'team' && !rules.fill ? 4 : mode === 'team' ? 1 : 2) && seats.every((p) => p.ready || p.seat === host); const upd = (f: (r: RoomRules) => void) => { const r = { ...rules }; f(r); n.setRules(r); };
  return h('div', { class: 'paper lobbyp' }, open ? h('div', { class: 'code' }, h('small', null, 'Room code'), h('b', null, code), btn('Share', () => { const text = `Fight me in FIGHT SHIFT. Room code: ${code}`; if (Capacitor.isNativePlatform()) void Share.share({ text }).catch(() => {}); else if (navigator.share) void navigator.share({ text }).catch(() => {}); else void navigator.clipboard?.writeText(code).then(() => toast('Code copied', 'copy')); }, '', 'copy')) : h('h2', null, 'Match found'), h('div', { class: 'seats' }, h('div', null, all.filter((k) => k < 2).map(seat)), h('b', { class: 'v' }, 'VS'), h('div', null, all.filter((k) => k > 1).map(seat))),
    open ? h('div', { class: 'rules' + (boss ? '' : ' locked') }, stepper('Place', [-1, ...STAGE_NAMES.slice(0, 12).map((_, i) => i)], rules.stage + 1, (v) => (v < 0 ? 'Anywhere' : STAGE_NAMES[v]), (v) => upd((r) => { r.stage = v; })), mode === 'team' ? stepper('Empty places', [0, 2, 4, 5, 6, 8], Math.max(0, [0, 2, 4, 5, 6, 8].indexOf(rules.fill)), (v) => (v ? `Computer: ${LEVELS[v - 1]}` : 'Must be filled'), (v) => upd((r) => { r.fill = v; })) : null, btn('Rules', () => { const r = { ...rules }; rulesModal(r, mode !== 'solo', () => n.setRules(r)); }, '', 'O')) : null,
    h('div', { class: 'acts' }, open ? (boss ? btn(enough ? 'Start' : 'Waiting', enough ? () => n.send({ t: 'go' }) : null, 'go', 'play') : btn(me?.ready ? 'Not ready' : 'Ready', () => n.send({ t: 'ready', on: !me?.ready }), 'go', 'check')) : null, btn('Leave', () => stop(), '', 'x')), h('div', { class: 'foot' }, h('div', { class: 'emotes' }, EMOTES.slice(0, 3).map((e, i) => h('button', { class: 'chip', onclick: () => { n.send({ t: 'emote', n: i }); toast(`You: ${e}`, 'user', 1500); } }, e))), h('p', { class: 'fine' }, seats.length > 1 ? (n.direct ? 'Phones connected directly' : 'Connecting the phones...') : '')));
}

async function ladder() {
  const body = h('div', { class: 'ladder' }, h('p', null, 'Loading...')); modal('Ladder', [body], [['Close', null]], 'wide'); try { const d = (await (await fetch(`${SERVER}/ladder?id=${save().id}`)).json()) as { top: { name: string; rating: number; wins: number; losses: number; me?: boolean }[]; me?: { place: number; rating: number; wins: number; losses: number } | null }; clear(body); if (!d.top?.length) { body.append(h('p', null, 'Nobody has a rating yet. Win a ranked fight and you are number one.')); return; }
    put(body, h('ol', null, d.top.map((p, i) => h('li', { class: p.me ? 'me' : '' }, h('i', null, String(i + 1)), h('span', null, p.name), h('small', null, `${p.wins} won, ${p.losses} lost`), h('b', null, String(p.rating))))), d.me ? h('p', { class: 'fine' }, `You: number ${d.me.place}, rating ${d.me.rating}`) : null); } catch { clear(body); body.append(h('p', null, WHY.offline)); }
}
void charIndex;
