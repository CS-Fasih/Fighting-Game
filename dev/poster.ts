// Fighters on a clear background, for the app icon and the store pictures.
// ?who=joule:0:0:win0,broth:.9:-.6:intro1&w=1024&h=1024&cam=0,1.3,3&at=0,1.2,0&fov=28&tint=late&face=angry:1
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel, loadTint } from '../src/render/actor';
import { FighterView } from '../src/render/fighterView';
import { LOOKS } from '../src/render/looks';
import { modelId } from '../src/render/models';
import { loadMotions } from '../src/render/motion';
import type { PosePart } from '../src/render/pose';
import { light } from '../src/render/shade';
import { ROSTER } from '../src/sim/roster';
const u = new URLSearchParams(location.search), nums = (k: string, d: string) => (u.get(k) ?? d).split(',').map(Number), W = +(u.get('w') ?? 1024), H = +(u.get('h') ?? 1024);
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(+(u.get('dpr') ?? 1)); r.setSize(W, H); r.setClearColor(0, 0); document.body.appendChild(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = +(u.get('exp') ?? 1.12); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.getDrawingBufferSize(light.uRes.value);
const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.35;
const k = new THREE.DirectionalLight(0xffe8d0, 3.2), kp = nums('key', '-1.6,3.4,3.6'); k.position.set(kp[0], kp[1], kp[2]); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.012; const c = k.shadow.camera; c.left = -3; c.right = 3; c.top = 3; c.bottom = -2; c.near = 0.5; c.far = 14; sc.add(k, new THREE.HemisphereLight(0x8a7cff, 0x5a2f4a, 1.1));
light.uRimL.value.set(u.get('rl') ?? '#ff7a2b'); light.uRimR.value.set(u.get('rr') ?? '#2fb4ff'); light.uRimPow.value = +(u.get('rim') ?? 1.5);
(async () => {
  await loadMotions();
  for (const w of (u.get('who') ?? 'joule:0:0:win0').split(',')) {
    const [id, x, z, pose, tint, yaw] = w.split(':'), a = await loadModel(modelId(id)), v = new FighterView(a, ROSTER.findIndex((q) => q.id === id), tint ? await loadTint(a.meta.id, tint) : undefined), L = LOOKS[id]; let p: PosePart = L.intro[0];
    const m = /^(win|intro)(\d)$/.exec(pose ?? ''); if (m) p = (m[1] === 'win' ? L.win : L.intro)[+m[2]] ?? p; else if (pose === 'stance') p = {}; const extra = u.get('pose'); if (extra) p = { ...p, ...JSON.parse(extra) };
    v.group.position.set(+x || 0, 0, +z || 0); v.group.rotation.y = (+(yaw ?? 0) * Math.PI) / 180; v.shadow.visible = false; sc.add(v.group); for (let i = 0; i < 90; i++) v.show(p, 1, 1 / 60); for (const f of (u.get('face') ?? '').split('+').filter(Boolean)) { const [n, q] = f.split(':'); v.model.face(n, +(q ?? 1)); }
  }
  const cam = new THREE.PerspectiveCamera(+(u.get('fov') ?? 28), W / H, 0.1, 40), P = nums('cam', '0,1.25,3.2'), T = nums('at', '0,1.15,0'); cam.position.set(P[0], P[1], P[2]); cam.lookAt(T[0], T[1], T[2]); if (u.get('roll')) cam.rotateZ((+u.get('roll')! * Math.PI) / 180); r.render(sc, cam); r.render(sc, cam); document.title = 'ready';
})().catch((e) => { document.title = 'error ' + e; console.error(e?.stack ?? e); });
