/** stance, menu poses and victory poses of all fighters: ?s=150&only=joule */
import * as THREE from 'three';
import { loadModel, loadTint } from '../src/render/actor';
import { FighterView } from '../src/render/fighterView';
import { LOOKS } from '../src/render/looks';
import { modelId } from '../src/render/models';
import { loadMotions } from '../src/render/motion';
import { ROSTER } from '../src/sim/roster';
const u = new URLSearchParams(location.search), S = +(u.get('s') ?? 150), ids = u.get('only')?.split(',') ?? ROSTER.map((r) => r.id), rows = ['stance', 'intro0', 'intro1', 'win0'], as = u.get('as'), fits = u.get('fits') !== null;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(ids.length * S, rows.length * S * 1.35); document.body.style.margin = '0'; document.body.appendChild(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a4152); const k = new THREE.DirectionalLight(0xfff0dd, 3); k.position.set(-2, 4, 5); sc.add(k, new THREE.HemisphereLight(0xaac4ff, 0x574838, 1.6)); const cam = new THREE.PerspectiveCamera(24, 1 / 1.35, 0.1, 60); cam.position.set(0, 1.1, 6.4); cam.lookAt(0, 1.02, 0);
(async () => {
  await loadMotions(); r.setScissorTest(true);
  if (fits) { for (let c = 0; c < ids.length; c++) for (let row = 0; row < 4; row++) { const id = modelId(ids[c]), v = new FighterView(await loadModel(id), ROSTER.findIndex((q) => q.id === ids[c]), row === 1 ? await loadTint(id, 'late') : row === 2 ? await loadTint(id, 'off') : undefined), L = LOOKS[ids[c]]; if (row === 3) v.model.gild(); sc.add(v.group); for (let i = 0; i < 30; i++) v.show(L.intro[0], 1, 1 / 30); const y = (3 - row) * S * 1.35; r.setViewport(c * S, y, S, S * 1.35); r.setScissor(c * S, y, S, S * 1.35); r.clear(); r.render(sc, cam); v.dispose(); } document.title = 'ready'; return; }
  for (let c = 0; c < ids.length; c++) {
    const v = new FighterView(await loadModel(modelId(as ?? ids[c])), ROSTER.findIndex((q) => q.id === ids[c])), L = LOOKS[ids[c]]; sc.add(v.group);
    rows.forEach((n, row) => { const p = n === 'stance' ? {} : n === 'intro0' ? L.intro[0] : n === 'intro1' ? L.intro[1] ?? L.intro[0] : L.win[0]; for (let i = 0; i < 40; i++) v.show(p, 1, 1 / 30); v.snap(); v.show(p, 1, 0); const y = (rows.length - 1 - row) * S * 1.35; r.setViewport(c * S, y, S, S * 1.35); r.setScissor(c * S, y, S, S * 1.35); r.clear(); r.render(sc, cam); });
    v.dispose();
  } document.title = 'ready';
})().catch((e) => { document.title = 'error ' + e; console.error(e?.stack ?? e); });
