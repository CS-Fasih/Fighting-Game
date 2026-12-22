import * as THREE from 'three';
import { Rig, type ModelMeta } from './rig';
import { toon, ink } from './toon';
import { fist, palm } from './hands';

const TYPES: Record<string, any> = { int16: Int16Array, int8: Int8Array, uint16: Uint16Array, uint8: Uint8Array };

export interface FighterAsset { meta: ModelMeta; geo: THREE.BufferGeometry; tex: THREE.Texture; }

const cache = new Map<string, Promise<FighterAsset>>();

/** Some web hosts only serve well-known file types. "npm run preview:page" packs each fighter into one JSON file for them. */
const PACKED = !!import.meta.env.VITE_PACKED; const packs = new Map<string, Promise<{ meta: ModelMeta; bin: string; tex: string; late?: string }>>();
const pack = (id: string) => { let p = packs.get(id); if (!p) packs.set(id, (p = fetch(`./assets/fighters/${id}.json`).then((r) => r.json()))); return p; };

export function loadTexture(url: string): Promise<THREE.Texture> {
  const late = PACKED && /fighters\/(\w+)_late\.webp$/.exec(url); if (late) return pack(late[1]).then((d) => loadTexture('data:image/webp;base64,' + d.late));
  return new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));
}
const parts = async (id: string): Promise<[ModelMeta, ArrayBuffer, THREE.Texture]> => {
  const base = `./assets/fighters/${id}`; if (!PACKED) return Promise.all([fetch(base + '.json').then((r) => r.json()), fetch(base + '.bin').then((r) => r.arrayBuffer()), loadTexture(base + '.webp')]);
  const d = await pack(id); return [d.meta, Uint8Array.from(atob(d.bin), (c) => c.charCodeAt(0)).buffer as ArrayBuffer, await loadTexture('data:image/webp;base64,' + d.tex)];
};

export function loadFighterAsset(id: string): Promise<FighterAsset> {
  let p = cache.get(id);
  if (!p) {
    p = parts(id).then(([meta, bin, tex]) => {
      const m = meta, geo = new THREE.BufferGeometry();
      const arr = (n: string) => { const l = m.layout[n]; return new TYPES[l.type](bin, l.offset, l.count); };
      // positions are stored as 16-bit fractions of the model's size
      const q = arr('position') as Int16Array, pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) pos[i] = (q[i] / 32767) * m.scale;
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(arr('normal'), 3, true));
      geo.setAttribute('uv', new THREE.BufferAttribute(arr('uv'), 2, true));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(arr('skinIndex'), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(arr('skinWeight'), 4, true));
      geo.setIndex(new THREE.BufferAttribute(arr('index'), 1));
      return { meta: m, geo, tex };
    });
    cache.set(id, p);
  }
  return p;
}

/** One fighter on screen: painted body, ink outline and skeleton. */
export class FighterModel {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly body: THREE.SkinnedMesh;
  readonly line: THREE.SkinnedMesh;
  /** faint copy of the body in wet floors */
  readonly mirror: THREE.SkinnedMesh;
  readonly mat: THREE.ShaderMaterial;
  readonly lineMat: THREE.ShaderMaterial;
  readonly hands: { L: THREE.Mesh; R: THREE.Mesh; Lo: THREE.Mesh; Ro: THREE.Mesh } | null = null;
  readonly handMat: THREE.ShaderMaterial;
  constructor(readonly asset: FighterAsset, tex?: THREE.Texture, handColor: THREE.ColorRepresentation = 0xc98a5e, handSize = 1) {
    this.rig = new Rig(asset.meta);
    this.mat = toon({ map: tex ?? asset.tex });
    this.lineMat = ink();
    this.body = new THREE.SkinnedMesh(asset.geo, this.mat);
    this.line = new THREE.SkinnedMesh(asset.geo, this.lineMat);
    const mm = toon({ map: tex ?? asset.tex, mirror: true, side: THREE.BackSide }); mm.blending = THREE.AdditiveBlending; mm.depthTest = false; mm.depthWrite = false; mm.uniforms.uOpacity.value = 0.5;
    this.mirror = new THREE.SkinnedMesh(asset.geo, mm); this.mirror.renderOrder = -5; this.mirror.visible = false;
    this.group.add(this.rig.root, this.body, this.line, this.mirror);
    const id = new THREE.Matrix4();
    this.handMat = toon({ color: handColor, vertexColors: true });
    const mk = (side: 'L' | 'R', geo: THREE.BufferGeometry, show: boolean) => {
      const bone = this.rig.bones[this.rig.index('hand' + side)];
      const a = new THREE.Vector3(...asset.meta.joints['hand' + side]), b = new THREE.Vector3(...asset.meta.joints['tip' + side]);
      const m = new THREE.Mesh(geo, this.handMat), l = new THREE.Mesh(geo, this.lineMat);
      const s = 0.052 * asset.meta.joints.top[1] * handSize;
      const y = b.clone().sub(a).normalize(), z = new THREE.Vector3(0, 0, 1), x = new THREE.Vector3().crossVectors(y, z).normalize();
      if (side === 'L') { /* thumbs point up in the A-pose on both sides */ x.negate(); z.negate(); }
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z.crossVectors(x, y)));
      m.scale.set(s, s, s); m.position.copy(y).multiplyScalar(-s * 0.05);
      m.add(l); m.visible = show; m.frustumCulled = l.frustumCulled = false; bone.add(m); return m;
    };
    this.hands = { L: mk('L', fist(), true), R: mk('R', fist(), true), Lo: mk('L', palm(), false), Ro: mk('R', palm(), false) };
    for (const m of [this.body, this.line, this.mirror]) { m.bind(this.rig.skeleton, id); m.frustumCulled = false; }
  }
  /** the Golden Hour outfit: everything but the face turns to gold */
  gild() { for (const m of [this.mat, this.handMat]) { m.defines.GOLD = 1; m.needsUpdate = true; } }
  /** swap between fists and open hands */
  open(l: boolean, r: boolean) { const h = this.hands!; h.L.visible = !l; h.Lo.visible = l; h.R.visible = !r; h.Ro.visible = r; }
}
