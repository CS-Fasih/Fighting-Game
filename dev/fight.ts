// Runs a real AI-against-AI fight and lays chosen frames out as a contact sheet.
import { copyMatch, createMatch, step } from '../src/sim/engine';
import { GameView } from '../src/render/gameView';
import { Ph, St } from '../src/sim/types';
const u = new URLSearchParams(location.search), n = (k: string, d: number) => +(u.get(k) ?? d);
const W = n('w', 640), H = n('h', 296), cols = n('cols', 4), rows = n('rows', 5), every = n('every', 6), skip = n('skip', 0), only = (u.get('only') ?? '').split(',').filter(Boolean);
const cv = document.getElementById('c') as HTMLCanvasElement, out = document.getElementById('o') as HTMLCanvasElement; cv.style.width = W + 'px'; cv.style.height = H + 'px'; out.width = W * cols; out.height = H * rows; const g = out.getContext('2d')!;
(async () => {
  const cfg = { chars: [n('a', 0), -1, n('b', 0), -1], owner: [0, 0, 2, 2], ai: [n('la', 5), 0, n('lb', 5), 0], rounds: 2, time: 60, rule: 'one' as const, stage: n('stage', 1), seed: n('seed', 7) } as any;
  await Promise.all([['Bungee', 'Bungee.woff2'], ['BungeeInline', 'BungeeInline.woff2'], ['Marker', 'Marker.woff2']].map(([n, u]) => new FontFace(n, `url(/assets/fonts/${u})`).load().then((x) => (document as any).fonts.add(x)))).catch(() => 0);
  const v = new GameView(cv); v.setQuality((u.get('q') ?? 'high') as any); await v.load(cfg, [{}, {}, {}, {}]); let cur: ReturnType<typeof createMatch>, prev: typeof cur; let shot = 0, t = 0; const names = Object.fromEntries(Object.entries(St).map(([k, x]) => [x, k]));
  let warm = n('from', 200); const each = n('each', 0), need = new Set<number>(), counts: Record<string, number> = {};
  const ev = u.get('ev'); if (ev) for (let i = 0, found = false; i < 60 && !found; i++, found || cfg.seed++) { const c = createMatch(cfg); let k = 0; for (let f = 0; f < 6000 && c.ph !== Ph.Over; f++) { step(c, [0, 0, 0, 0]); if (c.ev.some((e) => e.t === ev) && ++k === n('nth', 1)) { warm = Math.max(0, f - n('before', 3)); found = true; break; } } }
  cur = createMatch(cfg); prev = createMatch(cfg);
  if (only.length) { const c = createMatch(cfg); let last = ''; for (let f = 0; f < 14000 && !(c.ph === Ph.Over && c.pf > 160); f++) { step(c, [0, 0, 0, 0]); if (f < warm) continue; for (const i of [0, 2]) { const k = names[c.fs[i].st]; if (only.includes(k)) { if (last !== k + i) counts[k] = (counts[k] ?? 0) + 1; last = k + i; if (each && counts[k] > each) continue; for (let q = f - 16; q <= f; q++) need.add(q); } } } }
  for (let f = 0; shot < cols * rows && f < 14000; f++) {
    copyMatch(prev, cur); step(cur, [0, 0, 0, 0]); if (cur.ev.length) v.events(cur.ev, cur); const A = cur.fs[0], B = cur.fs[2]; const near = only.length ? need.has(f) : f >= warm - 40; if (!near) continue; v.frame(cur, prev, 1, 1 / 60); (v.renderer.getContext() as WebGLRenderingContext).flush();
    const st = [names[A.st], names[B.st]]; const want = !only.length || (only.some((o) => st.includes(o)) && (!each || need.has(f))); if (f >= warm && want && t++ % every === 0) { if (skip && shot === 0 && t < skip) continue; g.drawImage(cv, (shot % cols) * W, Math.floor(shot / cols) * H, W, H); if (u.get('label') !== '0') { g.fillStyle = '#fff'; g.font = '12px sans-serif'; } if (u.get('label') !== '0') g.fillText(`${f} ${st.join(' / ')} hp ${A.hp} ${B.hp}`, (shot % cols) * W + 6, Math.floor(shot / cols) * H + 14); shot++; }
    if (cur.ph === Ph.Over && cur.pf > 160) break; if (f % 30 === 0) await new Promise((r) => setTimeout(r, 0));
  } document.title = 'ready ' + v.renderer.info.render.calls + ' calls ' + v.renderer.info.render.triangles + ' tris';
})().catch((e) => { document.title = 'error ' + e; console.error(e?.stack ?? e); });
