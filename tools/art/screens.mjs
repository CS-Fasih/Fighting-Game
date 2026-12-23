// Takes the store screenshots from the running game. Start "npm run dev" first. usage: node tools/art/screens.mjs [names]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
let chromium; try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/tmp/x.js')('playwright')); }
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../store/screenshots'); mkdirSync(out, { recursive: true }); const URL_ = process.env.URL ?? 'http://127.0.0.1:5173/'; const W = +(process.env.W ?? 1920), H = +(process.env.H ?? 1080);
const ids = ['joule', 'broth', 'terminus', 'stat', 'suds', 'velvet', 'sameday', 'lullaby', 'brine', 'latch', 'bramble', 'dirtnap', 'curfew'];
const F = (a, b, stage, seed, ev, nth, plus, o = {}) => ({ fight: { a: a.map((x) => ids.indexOf(x)), b: b.map((x) => ids.indexOf(x)), stage, seed, ev, nth, plus, ...o } });
// film: the low camera of the knockout replay, 0..1 on its way round
const S = {
  '1-launch': F(['joule'], ['velvet'], 1, 86, 'launch', 2, 11), '2-finisher': F(['latch'], ['broth'], 8, 21, 'cinehit', 2, 3, { meter: true }), '3-tag': F(['joule', 'broth'], ['velvet', 'stat'], 2, 5, 'tag', 1, 20), '4-wall': F(['sameday'], ['stat'], 6, 3, 'wall', 1, 12), '5-knockout': F(['brine'], ['terminus'], 7, 18, 'ko', 2, 26, { film: 0.55 }),
  '6-select': { go: async () => { const b = [...document.querySelectorAll('.card')].find((e) => e.textContent.startsWith('TAG')); b.click(); } },
  '7-sunrise': { save: { run: { c: 0, skin: 0, lv: 1, at: 8, foes: [1, 2, 3, 4, 5, 6, 7, 12], stages: [1, 2, 3, 4, 5, 6, 5, 11], seed: 5, tries: 0 } }, go: async () => { const m = await import('/src/ui/arcade.ts'); app.go(m.ending); while (app.lobby.dawn < 1) await new Promise((r) => setTimeout(r, 200)); } }, '8-home': { go: async () => {} },
};
const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const SAVE = { v: 1, id: 'screenshotscreen', key: 'screenshotscreenshot', name: 'NightOwl', named: true, tips: 4250, xp: 3100, main: 'joule', owned: ids, stats: { fights: 30, wins: 20 }, lessons: 11, cardDay: day, day, missions: [{ id: 'win', have: 3, done: true }, { id: 'combo', have: 1, done: true }, { id: 'power', have: 15, done: true }], arcade: { joule: 1 }, set: { quality: 'high', music: 0, sfx: 0, voice: 0 } };
const b = await chromium.launch(); const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(S);
const shot = async (n) => {
  const q = S[n], c = await b.newContext({ viewport: { width: W, height: H } }), p = await c.newPage(); p.on('pageerror', (e) => console.log(n, e.message)); await p.addInitScript((s) => localStorage.setItem('fightshift.save', s), JSON.stringify({ ...SAVE, ...q.save })); await p.goto(URL_); await p.waitForFunction(() => window.app);
  await p.evaluate(async () => { document.querySelector('.title').click(); while (!app.screen?.el.classList.contains('home')) await new Promise((r) => setTimeout(r, 100)); });
  if (q.go) { await p.evaluate(q.go); await p.waitForTimeout(9000); await p.evaluate(() => document.activeElement?.blur()); }
  else await p.evaluate(async (o) => {
    const E = await import('/src/sim/engine.ts'), chars = [o.a[0], o.a[1] ?? -1, o.b[0], o.b[1] ?? -1]; const cfg = { chars, owner: [0, 0, 2, 2], ai: [6, 0, 6, 0], rounds: 2, time: 60, rule: 'one', stage: o.stage, seed: o.seed };
    void app.start({ cfg, looks: [{}, {}, {}, {}], names: ['NightOwl', 'NightOwl', 'Supervisor', 'Supervisor'], kind: 'show', team: 0, song: false, onEnd() {} }, false); while (!app.fight || app.locked) await new Promise((r) => setTimeout(r, 100));
    const f = app.fight, s = f.session; s.paused = true; await new Promise((r) => setTimeout(r, 4200)); const run = (m) => E.step(m, [0, 0, 0, 0]); const boost = (m) => { if (o.meter) m.fs[0].meter = 1000; };
    // look ahead for the moment, then play the last second for real so that effects and camera are right
    const t = E.createMatch(cfg); boost(t); let at = 600, k = 0; for (let i = 0; i < 16000; i++) { run(t); if (t.ev.some((e) => e.t === o.ev && (o.ev !== 'counter' || e.w > 1)) && ++k === o.nth) { at = t.f + o.plus; break; } }
    const m = E.createMatch(cfg), v = E.createMatch(cfg); boost(m); while (m.f < at - 75) run(m); app.fight = null; const keep = app.lobby.frame; app.lobby.frame = () => {}; void keep; app.hud.reset(m, f.o.names); app.hud.el.classList.add('on'); for (const e of document.querySelectorAll('.shout,.note,.call')) e.remove();
    while (m.f < at) { if (o.film && m.f === at - 40) { app.view.film = { side: m.fs[0].x < m.fs[2].x ? -1 : 1, t: o.film }; app.hud.el.style.visibility = 'hidden'; } E.copyMatch(v, m); run(m); app.view.events(m.ev, m); app.hud.events(m.ev, m, (x, y) => app.view.project(x, y)); app.view.frame(m, v, 1, 1 / 60); app.hud.update(m, 1 / 60, null); } document.querySelector('.pausebtn').style.visibility = 'hidden'; document.activeElement?.blur(); app.hud.el.classList.remove('flash'); await new Promise((r) => setTimeout(r, 30)); for (const a of document.getAnimations()) { const n = a.effect?.getComputedTiming().duration; if (typeof n === 'number') { a.pause(); a.currentTime = Math.min(n * 0.42, 420); } } }, q.fight);
  await p.screenshot({ path: `${process.env.OUT ?? out}/${n}.png` }); console.log(n); await c.close();
};
if (process.env.TRY) { for (const n of names) { const q = S[n].fight; delete S[n]; for (let i = 0; i < +process.env.TRY; i++) S[`${n}_${i}`] = { fight: { ...q, seed: q.seed + i * 13, nth: 1 + (i % 3) } }; } names.length = 0; names.push(...Object.keys(S).filter((k) => /_\d+$/.test(k))); }
const queue = [...names]; await Promise.all([0, 1, 2].map(async () => { while (queue.length) { const n = queue.shift(); try { await shot(n); } catch (e) { console.log(n, 'failed', e.message.slice(0, 200)); } } })); await b.close();
