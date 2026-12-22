/** close look at a fighter's head with every expression: ?id=joule&s=360&yaw=0,35 */
import * as THREE from 'three';
import { Actor, loadModel } from '../src/render/actor';
import { loadMotions, sampleFrame } from '../src/render/motion';
import { Body } from '../src/render/skeleton';
const u = new URLSearchParams(location.search), id = u.get('id') ?? 'joule', S = +(u.get('s') ?? 330), yaws = (u.get('yaw') ?? '0,38').split(',').map((v) => (+v * Math.PI) / 180), moods = (u.get('m') ?? ',shut,angry,open,teeth,smile,sad').split(','), dist = +(u.get('d') ?? 1), clip = u.get('clip') ?? 'guard';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(moods.length * S, yaws.length * S); r.setPixelRatio(1); document.body.style.margin = '0'; document.body.appendChild(r.domElement); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2b303c); const k = new THREE.DirectionalLight(0xfff0dd, 3); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.01; const c = k.shadow.camera; c.left = c.bottom = -1; c.right = c.top = 1; c.near = 0.5; c.far = 9; sc.add(k, k.target, new THREE.HemisphereLight(0xaac4ff, 0x574838, 1.5));
(async () => {
  const [m] = await Promise.all([loadModel(id), loadMotions()]); const a = new Actor(m); sc.add(a.group); const only = u.get('only'); if (only) a.meshes.forEach((q, i) => { q.visible = a.lines[i].visible = m.meta.parts[i].name === only; }); const body = new Body(); r.setScissorTest(true); sampleFrame(clip, 0, body); a.rig.apply(body, 1); a.group.updateMatrixWorld(true);
  const head = a.rig.skeleton.bones[4], p = new THREE.Vector3(), q = new THREE.Quaternion(); head.getWorldPosition(p); head.getWorldQuaternion(q); const up = new THREE.Vector3(0, m.meta.height * 0.052, m.meta.height * 0.02).applyQuaternion(q), at = p.clone().add(up);
  k.position.copy(at).add(new THREE.Vector3(-1.4, 1.9, 2.6).applyQuaternion(q)); k.target.position.copy(at); k.target.updateMatrixWorld();
  yaws.forEach((y, row) => moods.forEach((mo, col) => {
    for (const n of moods) if (n) a.face(n, 0); if (mo) for (const part of mo.split('+')) { const [n, v] = part.split(':'); a.face(n, +(v ?? 1)); }
    at.copy(p).add(up).add(new THREE.Vector3(0, +(u.get('dy') ?? 0) * m.meta.height, 0)); const cam = new THREE.PerspectiveCamera(20, 1, 0.05, 30), d = new THREE.Vector3(Math.sin(y), 0.03, Math.cos(y)).applyQuaternion(q).multiplyScalar(m.meta.height * 0.62 * dist); cam.position.copy(at).add(d); cam.lookAt(at); r.setViewport(col * S, (yaws.length - 1 - row) * S, S, S); r.setScissor(col * S, (yaws.length - 1 - row) * S, S, S); r.clear(); r.render(sc, cam);
  }));
  document.title = 'ready';
})().catch((e) => { document.title = 'error ' + e; console.error(e); });
