// Every move of one fighter against a standing opponent: one row per move. ?a=0&b=1&mv=0,1,2&n=8&w=300&h=230&sep=1.2
import { copyMatch, createMatch, startMove, step } from '../src/sim/engine';
import { ROSTER } from '../src/sim/roster';
import { GameView } from '../src/render/gameView';
import { M, Ph, St } from '../src/sim/types';
const u = new URLSearchParams(location.search), n = (k: string, d: number) => +(u.get(k) ?? d), W = n('w', 300), H = n('h', 230), N = n('n', 8), A = n('a', 0), B = n('b', 1), sep = n('sep', 1.25), dir = n('dir', 1);
const all = ROSTER[A].moves.map((_, i) => i), list = u.get('cast') ? all.filter((i) => ['proj', 'trap', 'anti'].includes((ROSTER[A].moves[i] as any).use)) : u.get('mv') ? u.get('mv')!.split(',').map(Number) : all.slice(n('from', 0), n('to', 99));
const cv = document.getElementById('c') as HTMLCanvasElement, out = document.getElementById('o') as HTMLCanvasElement; cv.style.width = W + 'px'; cv.style.height = H + 'px'; out.width = W * N; out.height = H * list.length; const g = out.getContext('2d')!;
(async () => {
  const cfg = { chars: [A, -1, B, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one' as const, stage: n('stage', 0), seed: 3, training: true } as any;
  await Promise.all([['Bungee', 'Bungee.woff2'], ['BungeeInline', 'BungeeInline.woff2'], ['Marker', 'Marker.woff2']].map(([n, u]) => new FontFace(n, `url(/assets/fonts/${u})`).load().then((x) => (document as any).fonts.add(x)))).catch(() => 0);
  const v = new GameView(cv); v.setQuality((u.get('q') ?? 'medium') as any); await v.load(cfg, [{}, {}, {}, {}]); const draw = v.renderer.render.bind(v.renderer); let on = false; v.renderer.render = ((s: any, c: any) => { if (on) draw(s, c); }) as any;
  for (let row = 0; row < list.length; row++) {
    const m = ROSTER[A].moves[list[row]] as any, h0 = m.hits?.[0], start = h0?.at ?? h0?.f ?? h0?.from ?? (Array.isArray(h0) ? h0[0] : m.grab ? 12 : Math.round(m.total * 0.4)), cur = createMatch(cfg), prev = createMatch(cfg), s = m.grab ? Math.min(sep, 0.75) : sep; cur.ph = Ph.Fight; cur.fs[0].x = Math.round(-dir * s * 0.5 * M); cur.fs[2].x = Math.round(dir * s * 0.5 * M); cur.fs[0].st = cur.fs[2].st = St.Idle; cur.fs[0].meter = 1000; copyMatch(prev, cur); v.fx.clear();
    for (let i = 0; i < 26; i++) { copyMatch(prev, cur); step(cur, [0, 0, 0, 0]); v.frame(cur, prev, 1, 1 / 60); }
    if (m.air) { cur.fs[0].y = 9000; cur.fs[0].vy = 420; cur.fs[0].st = St.Air; } startMove(cur, cur.fs[0], list[row]); cur.fs[0].face = dir as 1 | -1; if (u.get('open')) cur.fs[0].meter = 1000; const len = m.cmd.startsWith('S') || m.super ? Math.min(230, (m.super?.dur ?? m.total) + 50) : m.total + n('tail', 26), key = [0, 1, 2].map((q) => Math.round((start * (q + 1)) / 3)), rest = Array.from({ length: N - 3 }, (_, q) => Math.round(start + ((len - start) * (q + 1)) / (N - 3))), at = u.get('at') ? u.get('at')!.split(',').map(Number) : m.super ? Array.from({ length: N }, (_, q) => Math.round(((q + 0.5) * len) / N)) : [...key, ...rest]; let k = 0;
    for (let f = 0; f <= len + 2 && k < N; f++) { copyMatch(prev, cur); step(cur, u.get('open') ? [0, 0, f < start + 45 ? (dir > 0 ? 1 : 2) : 0, 0] : [0, 0, 0, 0]); if (cur.ev.length) v.events(cur.ev, cur); on = f >= at[k]; v.frame(cur, prev, 1, 1 / 60); if (on) { g.drawImage(cv, k * W, row * H, W, H); g.fillStyle = '#fff'; g.font = '12px sans-serif'; if (k === 0) g.fillText(`${list[row]} ${m.name} [${m.cmd}] ${m.anim} ${start}/${m.total}`, 5, row * H + 13); else g.fillText(String(f), k * W + 5, row * H + 13); k++; } }
    on = false; await new Promise((r) => setTimeout(r, 0));
  } document.title = 'ready';
})().catch((e) => { document.title = 'error ' + e; console.error(e?.stack ?? e); });
