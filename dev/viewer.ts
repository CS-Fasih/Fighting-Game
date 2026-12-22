// Development page: look at fighters in several poses at once. /dev/viewer.html?id=joule&set=basic
import * as THREE from 'three';
import { light } from '../src/render/toon';
import { FighterModel, loadFighterAsset } from '../src/render/model';
import { BASE, clonePose, setPose, type PosePart } from '../src/render/pose';

const q = new URLSearchParams(location.search);
const ids = (q.get('id') ?? 'proto').split(',');
const SETS: Record<string, PosePart[]> = {
  basic: [
    {},
    { hw: 80, cw: 98, cl: 10, nw: 78, rx: 0.98, ry: 0.06, rz: -0.06, re: 40, lx: 0.22, ly: -0.05, hx: 0.12, bx: -0.40, sr: 1.25, bp: 30 },
    { hw: 20, cw: 30, cl: -22, nw: 60, ax: 0.86, ay: 1.18, az: 0, ap: 40, hx: -0.02, hy: 0.98, bx: -0.05, lx: 0.2, ly: -0.3, rx: 0.3, ry: 0.1, sa: 1.15 },
    { hy: 0.52, hl: 10, cl: 22, nl: 6, ax: 0.42, bx: -0.40, lx: 0.45, ly: 0.05 },
  ],
  turn: [{ hw: 0, cw: 0, nw: 0 }, { hw: 45, cw: 45, nw: 45 }, { hw: 90, cw: 90, nw: 90 }, { hw: 180, cw: 180, nw: 180 }],
};
const set = q.get('only') ? [SETS[q.get('set') ?? 'basic'][+q.get('only')! - 1]] : SETS[q.get('set') ?? 'basic'];
const r = new THREE.WebGLRenderer({ antialias: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace;
const W = innerWidth, H = innerHeight; r.setPixelRatio(1); r.setSize(W, H); document.body.append(r.domElement);
light.uRes.value.set(W, H);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2a2348);
const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 50);
const zoom = +(q.get('zoom') ?? 1);
cam.position.set(0, +(q.get('cy') ?? 1.25), 7.2 / zoom); cam.lookAt(0, +(q.get('ty') ?? 0.95), 0);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), new THREE.MeshBasicMaterial({ color: 0x3a3160 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
let n = 0; const total = ids.length * set.length;
for (const id of ids) {
  const a = await loadFighterAsset(id);
  for (const part of set) {
    const m = new FighterModel(a, undefined, a.meta.hand);
    const flip = q.get('flip') === '1' && n % 2 === 1 ? -1 : 1;
    m.rig.apply(setPose(clonePose(BASE), BASE, part), flip as 1 | -1);
    m.group.position.x = (n - (total - 1) / 2) * +(q.get('gap') ?? 1.5); sc.add(m.group); n++;
  }
}
r.render(sc, cam); (window as any).ready = true;
