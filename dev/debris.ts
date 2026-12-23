/** everything that can break loose, arena by arena */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KIT } from '../src/render/debris';
import { propMesh } from '../src/render/props';
import { light } from '../src/render/shade';
const W = 1560, H = 900, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.appendChild(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; light.uRes.value.set(W, H);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x4a5164); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; const k = new THREE.DirectionalLight(0xffffff, 2.6); k.position.set(-3, 6, 4); sc.add(k, new THREE.HemisphereLight(0xaabbff, 0x443322, 0.7));
Object.entries(KIT).forEach(([, f], i) => f().forEach((s, j) => { const col = i % 7, row = Math.floor(i / 7); for (const t of [0, 1]) { const g = propMesh(s.parts, 1.3); g.position.set((col - 3) * 0.66 + (j - 1) * 0.0 + (t ? 0.16 : -0.14), -(row - 0.5) * 1.15 + (1 - j) * 0.36, 0); g.rotation.set(t ? 0.9 : 0.45, t ? 0.7 : -0.5, t ? 0.5 : 0, 'XYZ'); g.scale.setScalar(Math.min(1.25, 0.15 / Math.max(s.len, s.wid, s.r))); sc.add(g); } }));
const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 90); cam.position.set(0, 0, 7); r.render(sc, cam); document.title = 'ready ' + r.info.render.triangles;
