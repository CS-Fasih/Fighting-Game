import type * as THREE from 'three';
import { memory } from './assets';

export type Quality = 'low' | 'medium' | 'high';

/** what a graphics chip can handle, judged by its name; the frame rate check in the game corrects a wrong guess */
export function chip(name: string): Quality {
  const n = name.toLowerCase(), num = (re: RegExp) => { const m = re.exec(n); return m ? parseInt(m[1], 10) : 0; };
  if (/adreno/.test(n)) { const v = num(/adreno[^\d]*(\d{3})/); return v >= 640 && v !== 642 && v !== 643 && v !== 644 ? (v >= 700 && v < 725 ? 'medium' : 'high') : v >= 612 || v === 540 ? 'medium' : 'low'; }
  if (/immortalis|xclipse/.test(n)) return 'high';
  if (/mali/.test(n)) { const v = num(/mali-g(\d+)/); if (!v) return 'low'; return v >= 710 || (v >= 76 && v <= 78) ? 'high' : v >= 610 || v === 68 || v === 57 || v === 72 || v === 71 ? 'medium' : 'low'; }
  if (/powervr/.test(n)) return /d-?series|dxt/.test(n) ? 'high' : 'low';
  if (/apple|nvidia|geforce|radeon|intel|amd|rtx|gtx/.test(n)) return 'high';
  return 'medium';
}

/** the best level to start with on this device */
export function guess(r: THREE.WebGLRenderer): Quality {
  const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), touch = matchMedia('(pointer: coarse)').matches; const q = chip(name); return touch || q === 'low' ? q : 'high';
}

/** how much may stay loaded: phones with little memory get smaller pictures and forget sooner */
export function setMemory(q: Quality) { const gb = (navigator as { deviceMemory?: number }).deviceMemory ?? 4; memory.half = gb <= 2 || (q === 'low' && gb <= 4); memory.budget = gb <= 2 ? 180 : gb <= 4 ? 420 : 760; }
