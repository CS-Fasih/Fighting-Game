// Contact sheet of a fighter's moves at the moment of contact. /dev/anims.html?id=joule&from=0&n=15&phase=1
import * as THREE from 'three';
import { createMatch } from '../src/sim/engine';
import { ROSTER, charIndex } from '../src/sim/roster';
import { St } from '../src/sim/types';
import { light } from '../src/render/toon';
import { loadFighterAsset } from '../src/render/model';
import { FighterView } from '../src/render/fighterView';

const q = new URLSearchParams(location.search), id = q.get('id') ?? 'joule', c = charIndex(id), from = +(q.get('from') ?? 0), n = +(q.get('n') ?? 15), cols = +(q.get('cols') ?? 5), phase = +(q.get('phase') ?? 1);
const r = new THREE.WebGLRenderer({ antialias: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); light.uRes.value.set(innerWidth, innerHeight); r.setScissorTest(true); r.autoClear = false;
const asset = await loadFighterAsset(id), rows = Math.ceil(n / cols), w = innerWidth / cols, h = innerHeight / rows;
light.uRes.value.set(w * 1.6, h * 1.6);
const moves = ROSTER[c].moves.slice(from, from + n), states = (q.get('states') ?? '').split(',').filter(Boolean);
const list = states.length ? states : moves.map((m) => m.key);
list.forEach((k, i) => {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(i % 2 ? 0x2a2348 : 0x322a55); const cam = new THREE.PerspectiveCamera(26, w / h, 0.1, 50); cam.position.set(0.35, 1.15, 5.6); cam.lookAt(0.35, 0.98, 0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), new THREE.MeshBasicMaterial({ color: 0x46396e })); fl.rotation.x = -Math.PI / 2; sc.add(fl);
  const v = new FighterView(asset, c), s = createMatch({ chars: [c, -1, 1, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one', stage: 0, seed: 1 });
  const f = s.fs[0], o = s.fs[2]; f.x = 0; o.x = 12000; const face = q.get('left') ? -1 : 1; f.face = face; sc.add(v.group, v.shadow);
  let label = k;
  if (states.length) { const [st, sf, stun] = k.split(':'); f.st = (St as any)[st]; f.sf = +(sf ?? 8); f.stun = +(stun ?? 10); f.hl = +(q.get('hl') ?? 0); f.hs = 2; if (f.st === St.AirHit) { f.y = 6000; f.vy = +(stun ?? 300); } if (f.st === St.Air) { f.y = 6000; f.vy = 300; } if (f.st === St.Win || f.st === St.Intro) s.pf = 30; }
  else { const m = moves[i]; f.st = St.Atk; f.mv = from + i; const at = m.hits[0]?.at ?? (m.on ? Math.min(...Object.keys(m.on).map(Number)) : m.parry ? 8 : 10); f.mf = phase < 1 ? Math.max(1, Math.round(at * phase)) : phase === 1 ? at : Math.round(at + (m.total - at) * (phase - 1)); if (m.air || m.hop) f.y = 5000; label = `${m.key}  ${m.name}  [${m.anim}] ${f.mf}/${m.total}`; }
  v.update(s, f, f, o, 1, 0); v.snap(); v.update(s, f, f, o, 1, 0.001);
  const x = (i % cols) * w, y = innerHeight - (Math.floor(i / cols) + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.clear(); r.render(sc, cam);
  const d = document.createElement('div'); d.textContent = label; d.style.left = x + 5 + 'px'; d.style.top = Math.floor(i / cols) * h + 4 + 'px'; document.body.append(d);
});
(window as any).ready = true;
