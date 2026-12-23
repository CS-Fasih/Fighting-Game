import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FANS, MODELS } from '../src/render/models';
import { STAGES } from '../src/render/stage';
import { ROSTER } from '../src/sim/roster';

const A = 'public/assets/', json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
interface Part { name: string; tris: number; verts: number; layout: Record<string, { o: number; n: number; t: string; s: number }>; morphs?: string[] }
const BYTES: Record<string, number> = { f32: 4, i8: 1, u16: 2, u8: 1, u32: 4, i16: 2 };

describe('every fighter is a complete 3D model', () => {
  for (const d of ROSTER.filter((q) => MODELS.has(q.id))) it(d.name, () => {
    const dir = `${A}models/${d.id}/`, m = json(dir + 'meta.json'), size = statSync(dir + 'mesh.bin').size, parts = m.parts as Part[]; expect(parts.map((p) => p.name)).toContain('body'); expect(Object.values(m.joints as Record<string, number[]>).flat().every((v) => Number.isFinite(v))).toBe(true);
    for (const p of parts) { for (const l of Object.values(p.layout)) expect(l.o + l.n * BYTES[l.t]).toBeLessThanOrEqual(size); for (const k of ['c', 'n', 'm', 'f']) expect(existsSync(`${dir}${p.name}_${k}.webp`), p.name + k).toBe(true); expect(p.tris).toBeGreaterThan(5000); }
    for (const t of ['late', 'off']) { expect(m.tints?.[t]?.length, 'outfit ' + t).toBeGreaterThan(0); for (const p of m.tints[t]) for (const k of ['', '_f']) expect(existsSync(`${dir}${p}_${t}${k}.webp`), p + t + k).toBe(true); }
    const head = parts.find((p) => p.name === 'head'); if (head) for (const f of ['shut', 'angry', 'open', 'teeth', 'smile', 'sad']) expect(head.morphs).toContain(f);
  });
});
describe('every arena is a real place', () => {
  for (const s of STAGES.filter((q) => existsSync(`${A}arenas/${q.id}/arena.json`))) it(s.name, () => { const f = json(`${A}arenas/${s.id}/arena.json`); expect(f.meshes.length).toBeGreaterThan(10); for (const m of Object.values(f.mats) as { file: string }[]) expect(existsSync(`${A}surfaces/${m.file}`), m.file).toBe(true); expect(existsSync(`${A}arenas/${s.id}/light.webp`)).toBe(true); });
});
describe('the audience', () => { it('is there', () => { for (const f of FANS) expect(existsSync(`${A}models/${f}/meta.json`), f).toBe(true); }); });
describe('nothing is missing', () => {
  it.skipIf(!process.env.RELEASE)('all fighters and arenas are in', () => { expect(ROSTER.filter((d) => !MODELS.has(d.id)).map((d) => d.id)).toEqual([]); expect(ROSTER.filter((d) => !json(`${A}models/${d.id}/meta.json`).parts.some((p: Part) => p.name === 'head')).map((d) => d.id)).toEqual([]); expect(STAGES.filter((s) => !existsSync(`${A}arenas/${s.id}/arena.json`)).map((s) => s.id)).toEqual([]); expect(FANS).not.toContain('fan00'); });
});
