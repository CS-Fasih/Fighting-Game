import * as THREE from 'three';
import { Actor, loadModel } from '../src/render/actor';
import { loadMotions, motionInfo, sampleFrame } from '../src/render/motion';
import { Body } from '../src/render/skeleton';
import { solve } from '../src/render/solve';
import { CLIPS } from '../src/render/clips';
import { BASE, clonePose, setPose } from '../src/render/pose';
const u = new URLSearchParams(location.search), id = u.get('id') ?? 'joule', clips = (u.get('clips') ?? 'guard,jab,cross,upper,round,front').split(','), N = +(u.get('n') ?? 7), S = +(u.get('s') ?? 250), face = (+(u.get('face') ?? 1)) as 1 | -1, yaw = +(u.get('yaw') ?? 0) * Math.PI / 180;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(N * S, clips.length * S); r.setPixelRatio(1); document.body.appendChild(r.domElement); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2b303c); const k = new THREE.DirectionalLight(0xfff0dd, 3.2); k.position.set(-2, 4, 4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); sc.add(k, new THREE.HemisphereLight(0xaac4ff, 0x57483f, 1.5)); const b1 = new THREE.DirectionalLight(0xff8a30, 2.5); b1.position.set(-4, 2, -3); const b2 = new THREE.DirectionalLight(0x3a8cff, 2.5); b2.position.set(4, 2, -3); sc.add(b1, b2);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: 0x474e5e, roughness: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl); sc.add(new THREE.GridHelper(8, 16, 0x6b7690, 0x586178));
const z = +(u.get('z') ?? 1); const cam = new THREE.PerspectiveCamera(24 / z, 1, 0.1, 50); cam.position.set(Math.sin(yaw) * 5.6, 1.25, Math.cos(yaw) * 5.6); cam.lookAt(0, 0.98, 0);
(async () => {
  const [m] = await Promise.all([loadModel(id), loadMotions()]); const a = new Actor(m); sc.add(a.group); const body = new Body(); r.setScissorTest(true);
  clips.forEach((c, row) => { if (c.startsWith('p:')) { const k = CLIPS[c.slice(2)]; for (let i = 0; i < N; i++) { const t = i / (N - 1), P = clonePose(BASE), W = setPose(clonePose(BASE), BASE, k.w), C = setPose(clonePose(BASE), BASE, k.c); if (t < 0.34) setPose(P, W); else setPose(P, C); if (i === 0) setPose(P, BASE); if (i === N - 1) setPose(P, C, k.f ?? {}); solve(P, body); a.rig.apply(body, face); a.group.updateMatrixWorld(true); r.setViewport(i * S, (clips.length - 1 - row) * S, S, S); r.setScissor(i * S, (clips.length - 1 - row) * S, S, S); r.clear(); r.render(sc, cam); } return; } const e = motionInfo(c)!; for (let i = 0; i < N; i++) {
    // sample densely around the hit
    const f = e.loop ? (i / N) * e.n : i <= 3 ? (e.hit * i) / 3 : e.hit + ((e.n - 1 - e.hit) * (i - 3)) / (N - 4); sampleFrame(c, f, body); a.rig.apply(body, face); a.group.updateMatrixWorld(true);
    r.setViewport(i * S, (clips.length - 1 - row) * S, S, S); r.setScissor(i * S, (clips.length - 1 - row) * S, S, S); r.clear(); r.render(sc, cam); } });
  document.title = 'ready';
})().catch((e) => { document.title = 'error ' + e; console.error(e); });
