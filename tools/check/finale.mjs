// Plays the last fight of the Night Shift through the real menus: boss, replay, report, sunrise.
// Start "npm run dev" first. usage: node tools/check/finale.mjs [fighter 0-11]   URL=... tests another address
import { createRequire } from 'node:module'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os';
let chromium; try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/tmp/x.js')('playwright')); }
const ids = ['joule', 'broth', 'terminus', 'stat', 'suds', 'velvet', 'sameday', 'lullaby', 'brine', 'latch', 'bramble', 'dirtnap', 'curfew'], c = +(process.argv[2] ?? 0), img = mkdtempSync(tmpdir() + '/fightshift-');
const D = new Date(), day = [D.getFullYear(), D.getMonth() + 1, D.getDate()].map((x) => String(x).padStart(2, '0')).join('-'), foes = ids.map((_, i) => i).filter((i) => i !== c && i !== 12).slice(0, 7);
const save = { v: 1, id: 'finalefinalefinale', key: 'finalefinalefinalefinale', name: 'Tester', named: true, tips: 100, xp: 900, main: ids[c], owned: ids, lessons: 11, cardDay: day, day, seen: ['opening'], set: { quality: 'low' }, run: { c, skin: 0, lv: 1, at: 7, foes: [...foes, 12], stages: [1, 2, 3, 4, 5, 6, 5, 11], seed: 5, tries: 0 } };
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 960, height: 443 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await p.addInitScript((s) => {
  localStorage.setItem('fightshift.save', s); window.wait = (m) => new Promise((r) => setTimeout(r, m));
  window.press = (re) => { const e = [...document.querySelectorAll('.over button,.ui button')].reverse().find((x) => re.test(x.textContent.trim())); if (!e) throw new Error('no button ' + re); e.click(); };
  window.until = async (f, ms) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('timeout ' + f); await wait(60); } };
}, JSON.stringify(save));
await p.goto(process.env.URL ?? 'http://127.0.0.1:5173/'); await p.waitForFunction(() => window.app?.screen, null, { timeout: 40000 });
const step = async (name, f) => { const t = Date.now(); let r; try { r = await p.evaluate(f); } catch (e) { errs.push(name + ': ' + e.message.slice(0, 200)); } await p.screenshot({ path: `${img}/${name}.jpg`, type: 'jpeg', quality: 88 }); console.log(errs.length ? 'FAILED' : 'ok', name, ((Date.now() - t) / 1000).toFixed(0) + 's', r ?? '', ...errs); if (errs.length) { await b.close(); process.exit(1); } };
await step('board', async () => { document.querySelector('.title').click(); await until(() => app.screen?.el.classList.contains('home'), 20000); await wait(400); press(/^night shift/i); await until(() => document.querySelector('.board'), 20000); await wait(2500); });
await step('fight', async () => { press(/clock in/i); await until(() => app.fight && !app.locked && app.fight.cur.ph === 1, 60000); });
// the player presses forward and punches; the boss has one point of health left
await step('replay', async () => { window.hit = setInterval(() => { const m = app.fight?.cur; if (!m || m.ph !== 1) { app.input.touch = 0; return; } m.fs[2].hp = Math.min(m.fs[2].hp, 1); m.fs[0].hp = 1000; app.input.touch = app.input.touch ? 0 : (m.fs[0].x < m.fs[2].x ? 1 : 2) | (Math.random() < 0.6 ? 16 : 0); }, 120); await until(() => app.view.film, 120000); await wait(1200); });
await step('report', async () => { await until(() => document.querySelector('.report'), 60000); clearInterval(window.hit); app.input.touch = 0; await wait(2000); });
await step('sunrise', async () => { press(/see the sunrise/i); await until(() => document.querySelector('.ending') && app.lobby.ready, 40000); await until(() => app.lobby.dawn > 0.9, 60000); return document.querySelector('.ending h1').textContent; });
console.log('no errors | pictures in', img); await b.close();
