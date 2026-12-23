/** all showpieces of the super moves side by side */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SP from '../src/render/showpieces';
import { light } from '../src/render/shade';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); const W = 1800, H = 1200; r.setSize(W, H); document.body.appendChild(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.getDrawingBufferSize(light.uRes.value);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a4152); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; const k = new THREE.DirectionalLight(0xfff0dd, 3); k.position.set(-3, 4, 5); sc.add(k, new THREE.HemisphereLight(0xaac4ff, 0x574838, 1));
await (document as any).fonts.load('40px Bungee').catch(() => 0);
const small: [() => THREE.Object3D, number][] = [[SP.wetSign, 0.4], [SP.soup, 0.2], [SP.ice, 0], [SP.boombox, -0.4], [() => SP.trapdoor(1), 0.2], [SP.thorn, 0.3], [SP.vines, 0], [SP.spook, 0.4], [SP.ghost, 0.35], [() => { const g = new THREE.Group(); g.add(SP.clock()); return g; }, -0.3], [() => SP.parcel(0), 0.5], [() => SP.door(3), -0.5]];
const L: [() => THREE.Object3D, number][] = new URLSearchParams(location.search).get('small') ? small : [[SP.tram, -0.6], [() => SP.door(0), 0.45], [() => SP.speaker(0), -0.4], [() => SP.bloom(0), 0], [() => SP.grave(), -0.3], [SP.clock, -0.25], [() => SP.parcel(1), 0.5], [() => SP.curtain(1), 0.15], [SP.valance, 0], [SP.wave, 0], [() => SP.signBoard(5.2, 2.3, 0xff3fa4, 0xffa23a), 0.2], [SP.tram, 0.9]];
L.forEach(([f, a], i) => { const g = f(); if (g.type === 'Mesh') { const u = ((g as THREE.Mesh).material as any).uniforms; if (u?.a) u.a.value = 1; } const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), q = 2.6 / Math.max(s.x * 0.85, s.y, s.z * 0.5), o = new THREE.Group(); g.position.sub(c); o.add(g); o.scale.setScalar(q); o.rotation.set(L === small ? (i === 1 || i === 2 || i === 4 || i === 6 ? 0.7 : 0.12) : i === 3 ? 0.9 : 0.12, a, 0); o.position.set((i % 4 - 1.5) * 3.2, (1 - Math.floor(i / 4)) * 2.95, 0); sc.add(o); });
const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 90); cam.position.set(0, 0, 26); r.render(sc, cam); document.title = 'ready ' + r.info.render.triangles;
