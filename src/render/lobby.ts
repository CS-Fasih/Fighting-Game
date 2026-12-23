import * as THREE from 'three';
import { copyMatch, createMatch, startMove, step } from '../sim/engine';
import { ROSTER } from '../sim/roster';
import { M, Ph, St, type GameEvent, type Match } from '../sim/types';
import { FighterView } from './fighterView';
import type { Look3D } from './gameView';
import { loadModel, loadTint } from './actor';
import { begin, prime } from './assets';
import { loadMotions } from './motion';
import { modelId } from './models';
import { Sun } from './sun';
import type { PosePart } from './pose';
import { loadStage, type Stage } from './stage';
import { light } from './shade';

export interface Spot { c: number; look: Look3D; x: number; z?: number; face: 1 | -1; pose?: 'intro' | 'win' | 'stance'; }
interface Demo { cur: Match; prev: Match; acc: number; left: number; wait: number; move: number; }
interface Actor { key: string; view: FighterView | null; spot: Spot; t: number; drop: number; demo?: Demo | null; ok?: boolean; }

/** The living background of the menus: a stage from the game with fighters standing in it. */
export class Lobby {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(30, 2, 0.1, 80); private stage: Stage | null = null; private stageId = -1; private actors = new Map<string, Actor>(); private time = 0;
  private pos = new THREE.Vector3(0, 1.2, 5); private look = new THREE.Vector3(0, 1, 0); private goalP = new THREE.Vector3(0, 1.2, 5); private goalL = new THREE.Vector3(0, 1, 0); private shiftX = 0; private goalShift = 0; dark = 0; private darkNow = 0;
  private sun = new Sun(); private hide: THREE.Object3D[] = []; private aspect = 0; mirrorOn = true;
  /** weak phones: no mirror floor and no shadows in the menus either */
  rich(on: boolean) { if (this.mirrorOn === on) return; this.mirrorOn = on; this.sun.quality(on ? 'high' : 'low'); this.aspect = 0; const s = this.stage; if (s) { s.crowd?.thin(on ? 1 : 0.55); s.light(this.r, !on); if (s.mirror && !on) s.mirror.on.value = 0; } }
  constructor(private r: THREE.WebGLRenderer) { this.scene.add(this.sun.group); }

  private next: { i: number; s: Promise<Stage> } | null = null;
  /** loads the place that comes after this one, so that the change is quick */
  ahead(i: number) { if (this.next?.i === i || this.stageId === i) return; this.forget(); this.next = { i, s: (async () => { const done = begin(); try { const s = await loadStage(i); await prime(this.r, s.textures); return s; } finally { done(); } })() }; }
  /** the prepared place is not needed after all */
  forget() { void this.next?.s.then((s) => s.dispose()); this.next = null; }
  /** the place and everybody in it are loaded */
  get ready() { return !!this.stage && this.shown === this.stageId && [...this.actors.values()].every((a) => a.ok); }
  private shown = -1;

  async setStage(i: number) { if (this.stageId === i) return; this.stageId = i; const done = begin(); try { let s: Stage; if (this.next?.i === i) { const n = this.next; this.next = null; s = await n.s; } else { s = await loadStage(i); await prime(this.r, s.textures); } if (this.stageId !== i) { s.dispose(); return; } this.shown = i; this.stage?.dispose(); this.stage = s; s.crowd?.thin(this.mirrorOn ? 1 : 0.55); s.light(this.r, !this.mirrorOn); this.sun.quality(this.mirrorOn ? 'high' : 'low'); this.aspect = 0; this.scene.add(s.group); this.sun.setup(s, this.r, this.scene); this.scene.fog = s.fog; await this.r.compileAsync(s.group, this.camera, this.scene).catch(() => { /* built while drawing */ }); } finally { done(); } }
  /** camera: where it stands, what it looks at, and how far the picture is pushed sideways (-0.5..0.5 of the screen) to leave room for a panel */
  aim(p: [number, number, number], l: [number, number, number], shift = 0, cut = false) { this.goalP.set(...p); this.goalL.set(...l); this.goalShift = shift; if (cut) { this.pos.copy(this.goalP); this.look.copy(this.goalL); this.shiftX = shift; } }
  /** who stands where; leaves everybody alone who did not change */
  cast(spots: Record<string, Spot | null>) {
    for (const k of [...this.actors.keys()]) if (!spots[k]) this.remove(k);
    for (const [k, sp] of Object.entries(spots)) { if (!sp) continue; const key = sp.c + JSON.stringify(sp.look), a = this.actors.get(k); if (a && a.key === key) { a.spot = sp; continue; } void this.enter(k, key, sp); }
  }
  private remove(k: string) { const a = this.actors.get(k); if (!a) return; a.view?.dispose(); this.actors.delete(k); }
  private async enter(k: string, key: string, spot: Spot) {
    const old = this.actors.get(k); const a: Actor = { key, view: old?.view ?? null, spot, t: 0, drop: 0 }; this.actors.set(k, a); const l = spot.look;
    const done = begin(); try {
      const id = modelId(l.model ?? ROSTER[spot.c].id), [as, tx] = await Promise.all([loadModel(id), l.tint ? loadTint(id, l.tint) : undefined, loadMotions()]); await prime(this.r, [...as.maps.flatMap((m) => [m.color, m.normal, m.surface]), ...(tx ?? [])]); if (this.actors.get(k) !== a) return;
      const v = new FighterView(as, spot.c, tx); if (l.gold) v.model.gild(); if (this.stage) { await this.r.compileAsync(v.group, this.camera, this.scene).catch(() => { /* built while drawing */ }); if (this.actors.get(k) !== a) { v.dispose(); return; } } old?.view?.dispose(); a.view = v; a.ok = true; a.t = 0; a.drop = 1; this.scene.add(v.group, v.shadow);
    } finally { done(); }
  }
  /** make a fighter show off again */
  cheer(k: string) { const a = this.actors.get(k); if (a) a.t = 0; }
  /** plays one move the way it looks in a fight, by running the real fight engine for a moment */
  demo(k: string, move: number) {
    const a = this.actors.get(k); if (!a?.view) return; const cfg = { chars: [a.spot.c, -1, a.spot.c ? 0 : 1, -1], owner: [0, 0, 2, 2], ai: [0, 0, 0, 0], rounds: 1, time: 0, rule: 'one' as const, stage: 0, seed: 7, training: true }; const cur = createMatch(cfg), prev = createMatch(cfg);
    for (const s of [cur, prev]) { s.ph = Ph.Fight; s.fs[0].x = Math.round(a.spot.x * M); s.fs[2].x = Math.round((a.spot.x + 3.6) * M); s.fs[0].st = s.fs[2].st = St.Idle; s.fs[0].meter = 1000; } a.demo = { cur, prev, acc: 0, left: 0, wait: 8, move };
  }
  onDemo: ((evs: GameEvent[], s: Match) => void) | null = null;
  private runDemo(a: Actor, dt: number) {
    const d = a.demo!, v = a.view!; d.acc = Math.min(d.acc + dt, 0.1); while (d.acc >= 1 / 60) {
      d.acc -= 1 / 60; copyMatch(d.prev, d.cur); const f = d.cur.fs[0]; if (d.wait > 0 && --d.wait === 0) { const m = ROSTER[a.spot.c].moves[d.move]; if (m.air) { f.y = 9000; f.vy = 520; f.st = St.Air; } if (m.cmd.startsWith('g')) f.st = St.Down; startMove(d.cur, f, d.move); d.cur.freeze = 0; d.left = Math.min(130, m.total + 26); }
      step(d.cur, [0, 0, 0, 0]); if (d.cur.ev.length) this.onDemo?.(d.cur.ev, d.cur); if (d.left > 0 && --d.left === 0) { a.demo = null; a.t = 2; return; }
    } v.update(d.cur, d.cur.fs[0], d.prev.fs[0], d.cur.fs[2], d.acc * 60, dt);
  }
  /** 0 night .. 1 the sun is up; only the ending uses it */
  dawn = 0; private dawnNow = 0;
  clear() { for (const k of [...this.actors.keys()]) this.remove(k); }
  close() { this.clear(); this.stage?.dispose(); this.stage = null; this.stageId = this.shown = -1; }

  frame(dt: number) {
    this.time += dt; light.uTime.value = this.time; light.uRimPow.value = 1; const cv = this.r.domElement, w = cv.clientWidth || 2, h = cv.clientHeight || 2; this.r.getDrawingBufferSize(light.uRes.value);
    const k = 1 - Math.exp(-6 * dt); this.pos.lerp(this.goalP, k); this.look.lerp(this.goalL, k); this.shiftX += (this.goalShift - this.shiftX) * k; const sway = Math.sin(this.time * 0.35) * 0.05;
    this.camera.aspect = w / h; this.camera.setViewOffset(w, h, this.shiftX * w, 0, w, h); this.camera.position.set(this.pos.x + sway, this.pos.y + Math.sin(this.time * 0.27) * 0.02, this.pos.z); this.camera.lookAt(this.look); this.camera.updateProjectionMatrix();
    for (const a of this.actors.values()) {
      const v = a.view, s = a.spot; if (!v) continue; if (a.demo) { this.runDemo(a, dt); continue; } v.group.visible = true; a.t += dt; a.drop = Math.max(0, a.drop - dt * 4.5); const L = v.look; let p: PosePart = {}; if (s.pose !== 'stance') p = a.t < 1.5 ? L.intro[1] ?? L.intro[0] : s.pose === 'win' ? L.win[0] : L.intro[0];
      v.group.position.set(s.x, a.drop * a.drop * 0.5, s.z ?? 0); v.group.rotation.y = 0; v.show(p, s.face, dt); if (a.drop === 0 && a.t < 0.6) { /* landed */ }
    }
    if (this.stage) { this.darkNow += (this.dark - this.darkNow) * Math.min(1, dt * 6); this.stage.setDark(this.darkNow, 1); this.stage.excite *= 0.95; if (this.dawn !== this.dawnNow || this.dawn > 0) { this.dawnNow = this.dawn; this.stage.morning(this.dawn); this.sun.morning(this.dawn, this.stage); } this.stage.update(this.time, dt, this.time * 1.8); this.sun.follow(this.look.x, this.darkNow, this.stage); this.scene.fog = this.stage.fog; if (this.mirrorOn) { const a = w / h; if (Math.abs(a - this.aspect) > 0.01) { this.aspect = a; this.stage.mirror?.size(320, a); } this.hide.length = 0; for (const q of this.actors.values()) if (q.view) this.hide.push(q.view.shadow, ...q.view.model.lines); this.stage.reflect(this.r, this.scene, this.camera, this.hide); } } this.r.render(this.scene, this.camera);
  }
}
