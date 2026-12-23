// Renders the app icon, splash and store pictures from the game's own 3D models.
// Start "npm run dev" first. usage: node tools/art/store.mjs [file names]
import { createRequire } from 'node:module'; import { mkdirSync, readFileSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
let chromium; try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/tmp/x.js')('playwright')); }
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), A = pathToFileURL(root + '/public/assets').href; const out = root + '/store/graphics'; mkdirSync(out, { recursive: true });
const logo = readFileSync(root + '/public/assets/ui/logo.svg', 'utf8'); const dots = (c = 'rgba(13,10,24,.22)', s = 26) => `radial-gradient(circle,${c} 26%,transparent 29%) 0 0/${s}px ${s}px`;
// the clock from the logo, as a halo behind the fighter
const clock = (r, face = '#1d1436', ring = '#ffd23f') => `<svg viewBox="-100 -100 200 200" width="${r * 2}" height="${r * 2}"><circle r="97" fill="#0d0a18"/><circle r="91" fill="${ring}"/><circle r="74" fill="#0d0a18"/><circle r="70" fill="${face}"/>${Array.from({ length: 12 }, (_, i) => `<rect x="-3.4" y="-65" width="6.8" height="${i % 3 ? 9 : 16}" rx="2" fill="#fdf3df" transform="rotate(${i * 30})"/>`).join('')}<path d="M-6 8L-4-50 0-58 4-50 6 8z" fill="#fff"/></svg>`;
const page = (w, h, body, bg = 'transparent') => `<style>*{box-sizing:border-box}body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg};position:relative}img,svg,div{position:absolute}</style>${body}`;
const back = (w, h) => `<div style="inset:0;background:${dots('rgba(13,10,24,.20)', w / 26)},radial-gradient(circle at 50% 42%,#ffb13b 0,#ff5f4a 34%,#d61f7d 62%,#4b1a86 100%)"></div>`;
// photographs of the 3D models: name -> page address of dev/poster.html
const URL_ = process.env.URL ?? 'http://127.0.0.1:5173/', shots = {}; const POSE = { hw: 18, cw: 14, nw: 4, hy: 0.98, lx: 0.24, ly: -0.02, lz: 0.44, le: 60, rx: -0.3, ry: 0, rz: 0.42, re: 60 };
const PHOTO = {
  icon: { who: 'joule:0:0:stance', pose: { hw: 26, cw: 22, nw: 2, hy: 0.96, cl: 8, nl: 4, lx: 0.02, ly: 0.1, lz: 0.86, le: 40, rx: -0.3, ry: -0.06, rz: 0.36, re: 70 }, cam: '.22,1.42,2.15', at: '.03,1.33,0', fov: 27, face: 'angry:.7+teeth:.55+smile:.35', w: 1024, h: 1024 },
  small: { who: 'joule:0:0:stance', pose: POSE, cam: '.15,1.45,3', at: '0,1.3,0', fov: 24, face: 'angry:.6+smile:.6', w: 1024, h: 1024 },
};
const photo = (id, h, x, y, sh = 8) => `<img src="${shots[id]}" style="height:${h}px;left:${x}px;top:${y}px;filter:drop-shadow(${sh}px ${sh}px 0 rgba(13,10,24,.9))">`;
const icon = (s, pad = 0) => { const k = (s - pad * 2) / 512; return `${back(s, s)}<div style="left:${pad}px;top:${pad}px;width:512px;height:512px;transform:scale(${k});transform-origin:0 0"><div style="left:62px;top:-18px">${clock(194)}</div>${photo('icon', 660, -74, -22, 10)}</div>`; };
const fg = (s) => { const k = s / 432; return `<div style="width:432px;height:432px;transform:scale(${k});transform-origin:0 0"><div style="left:92px;top:58px">${clock(124)}</div>${photo('icon', 330, 51, 66, 6)}</div>`; };
const list = () => [
  ['icon-512.png', 512, 512, page(512, 512, icon(512))], ['icon-1024.png', 1024, 1024, page(1024, 1024, icon(1024))],
  ['adaptive-foreground.png', 432, 432, page(432, 432, fg(432)), true], ['adaptive-background.png', 432, 432, page(432, 432, back(432, 432))],
  ['feature-1024x500.png', 1024, 500, page(1024, 500, `<img src="${shots.feature}" style="width:1024px;height:500px;left:0;top:0"><div style="inset:0;background:linear-gradient(90deg,rgba(20,10,44,.86) 0,rgba(20,10,44,.5) 34%,transparent 58%)"></div><div style="left:24px;top:96px;width:432px">${logo.replace('<svg ', '<svg width="432" style="position:static" ')}</div><div style="left:34px;top:338px;font:700 32px/1.2 Marker;color:#ffd23f;text-shadow:0 3px 0 #0d0a18,0 0 12px #0d0a18">13 night-shift workers.<br>One long fight.</div>`)],
  ['splash.png', 1920, 1080, page(1920, 1080, `<div style="inset:0;background:radial-gradient(circle at 50% 46%,#4b2a86,#171129 62%,#0d0a18)"></div><div style="left:460px;top:250px;width:1000px">${logo.replace('<svg ', '<svg width="1000" style="position:static" ')}</div>`)],
  ['logo.png', 1400, 780, page(1400, 780, `<div style="left:40px;top:10px;width:1320px">${logo.replace('<svg ', '<svg width="1320" style="position:static" ')}</div>`), true],
];
const b = await chromium.launch(); const only = process.argv.slice(2);
const shoot = async (address, w, h, clear, ready) => { const q = await b.newPage({ viewport: { width: w, height: h } }); q.on('pageerror', (e) => console.log(e.message)); await q.goto(address); await q.waitForFunction(ready, null, { timeout: 120000 }); return q; };
const data = async (q, clear) => { const png = await q.screenshot({ omitBackground: clear }); await q.close(); return 'data:image/png;base64,' + png.toString('base64'); };
const need = !only.length || only.some((n) => /icon|adaptive-fore/.test(n)), scene = !only.length || only.some((n) => /feature/.test(n));
if (need) { const { pose, face, ...o } = PHOTO.icon; const u = new URLSearchParams({ ...o, pose: JSON.stringify(pose), face }); shots.icon = await data(await shoot(`${URL_}dev/poster.html?${u}`, 1024, 1024, true, () => /ready|error/.test(document.title)), true); }
if (scene) {   // the alley of the title screen, with five fighters
  const q = await shoot(URL_, 2048, 1000, false, () => window.app?.screen); await q.addStyleTag({ content: '.ui,.over,.vig,.fps{display:none!important}' });
  await q.evaluate(async (ids) => { app.view.setQuality('high'); const R = (id) => ids.indexOf(id), L = app.lobby; await L.setStage(1); while (!L.stage) await new Promise((r) => setTimeout(r, 300)); L.dark = 0; const w = (id, x, z, face, pose) => ({ c: R(id), look: {}, x, z, face, pose }); L.cast({ a: w('joule', 0.74, 0.9, 1, 'win'), b: w('velvet', 1.66, 0.2, -1), c: w('broth', 2.74, 0.35, -1), d: w('curfew', 1.2, -1.1, 1), e: w('bramble', 2.36, -0.95, -1) }); L.aim([0.7, 1.12, 4.95], [0.82, 1.14, 0], 0, true); while (!L.ready) await new Promise((r) => setTimeout(r, 200)); await new Promise((r) => setTimeout(r, 6000)); }, ['joule', 'broth', 'terminus', 'stat', 'suds', 'velvet', 'sameday', 'lullaby', 'brine', 'latch', 'bramble', 'dirtnap', 'curfew']);
  shots.feature = await data(q, false);
}
const p = await b.newPage(); for (const [n, w, h, html, clear] of list().filter(([n]) => !only.length || only.includes(n))) { await p.setViewportSize({ width: w, height: h }); await p.goto(pathToFileURL(root + '/tools/art/blank.html').href); await p.setContent(`<style>@font-face{font-family:Marker;src:url('${A}/fonts/Marker.woff2')}</style>` + html, { waitUntil: 'load' }); await p.evaluate(async () => { await document.fonts.load('30px Marker'); await Promise.all([...document.images].map((i) => i.decode())); }); await p.screenshot({ path: `${out}/${n}`, omitBackground: !!clear }); console.log(n); } await b.close();
