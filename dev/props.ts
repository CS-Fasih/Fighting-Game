/** all tools side by side */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PROPS } from '../src/render/props';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1800, 620); document.body.style.margin = '0'; document.body.appendChild(r.domElement); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a4152); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; const k = new THREE.DirectionalLight(0xfff0dd, 3); k.position.set(-3, 4, 5); sc.add(k, new THREE.HemisphereLight(0xaac4ff, 0x574838, 1));
Object.entries(PROPS).forEach(([n, f], i) => { const g = f(); const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), q = 1.35 / Math.max(s.x, s.y, s.z), o = new THREE.Group(); g.position.sub(c); o.add(g); o.scale.setScalar(q); o.rotation.set(0.25, n === 'wok' ? 0.5 : 0.6, n === 'horn' || n === 'bowl' || n === 'paddles' || n === 'headphones' ? 0 : -0.25); o.position.set((i % 11 - 5) * 1.05, 0, 0); sc.add(o); });
const cam = new THREE.PerspectiveCamera(20, 1800 / 620, 0.1, 60); cam.position.set(0, 0, 11.4); r.render(sc, cam); document.title = 'ready';
