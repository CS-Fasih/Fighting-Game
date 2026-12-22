import { Body, NB } from './skeleton';

// Recorded human motion (see tools/motion). Each clip knows the frame in which the blow lands.
interface Entry { o: number; n: number; fps: number; hit: number; loop?: 1 }
let index: Record<string, Entry> = {}, data = new Int16Array(0); const STEP = NB * 4 + 3 + 6 + 2;

export async function loadMotions(base = import.meta.env.BASE_URL): Promise<void> {
  if (data.length) return;
  const [j, b] = await Promise.all([fetch(`${base}assets/motions.json`).then((r) => r.json()), fetch(`${base}assets/motions.bin`).then((r) => r.arrayBuffer())]); index = j; data = new Int16Array(b);
}
export const hasMotion = (n: string): boolean => n in index;
export const motionInfo = (n: string): Entry | undefined => index[n];
export const motionNames = (): string[] => Object.keys(index);
export const motionLength = (n: string): number => { const e = index[n]; return e ? (e.n - 1) / e.fps : 0; };

/** read clip `name` at frame position k (fractional) */
export function sampleFrame(name: string, k: number, out: Body): Body {
  const e = index[name]; if (!e) return out; if (e.loop) { k %= e.n; if (k < 0) k += e.n; } else k = Math.min(Math.max(k, 0), e.n - 1);
  const i = Math.floor(k), t = k - i, a = e.o + i * STEP, b = e.o + (i + 1 < e.n ? i + 1 : e.loop ? 0 : i) * STEP, q = out.q, u = 1 - t, n = NB * 4;
  for (let c = 0; c < n; c += 4) {
    let x0 = data[a + c], x1 = data[a + c + 1], x2 = data[a + c + 2], x3 = data[a + c + 3]; const y0 = data[b + c], y1 = data[b + c + 1], y2 = data[b + c + 2], y3 = data[b + c + 3]; const v = x0 * y0 + x1 * y1 + x2 * y2 + x3 * y3 < 0 ? -t : t;
    x0 = x0 * u + y0 * v; x1 = x1 * u + y1 * v; x2 = x2 * u + y2 * v; x3 = x3 * u + y3 * v; const l = 1 / Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2 + x3 * x3 || 1); q[c] = x0 * l; q[c + 1] = x1 * l; q[c + 2] = x2 * l; q[c + 3] = x3 * l;
  }
  for (let c = 0; c < 3; c++) out.hip[c] = (data[a + n + c] * u + data[b + n + c] * t) / 4096;
  for (let c = 0; c < 6; c++) out.foot[c] = (data[a + n + 3 + c] * u + data[b + n + 3 + c] * t) / 4096;
  out.grip[0] = (data[a + n + 9] * u + data[b + n + 9] * t) / 32767; out.grip[1] = (data[a + n + 10] * u + data[b + n + 10] * t) / 32767;
  return out;
}
