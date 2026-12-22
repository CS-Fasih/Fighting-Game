// Tiny helper for building the interface without a framework.
type Child = Node | string | number | null | undefined | false | Child[];
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Record<string, any> | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style' && typeof v === 'object') { for (const [p, q] of Object.entries(v)) if (p.startsWith('--')) e.style.setProperty(p, String(q)); else (e.style as any)[p] = q; } else if (k in e && k !== 'list' && typeof v !== 'string') (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, kids); return e;
}
/** append children; null and false are left out */
export const put = (e: Node, ...kids: Child[]) => add(e, kids);
function add(e: Node, kids: Child[]) { for (const c of kids) { if (c === null || c === undefined || c === false) continue; if (Array.isArray(c)) add(e, c); else e.appendChild(c instanceof Node ? c : document.createTextNode(String(c))); } }
export function svg(body: string, box = '0 0 48 48', cls = ''): SVGSVGElement { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', box); if (cls) s.setAttribute('class', cls); s.innerHTML = body; return s; }
export const clear = (e: Element) => { while (e.firstChild) e.firstChild.remove(); };

/** the stage every screen is drawn on: always landscape, turned by 90 degrees when the phone is held upright */
export const view = { w: 1280, h: 720, turned: false, root: null as HTMLElement | null, /** camera notch and rounded corners, in the turned coordinate system */ safeL: 0, safeR: 0, safeB: 0 };
let probe: HTMLElement | null = null;
function insets() { if (!probe) { probe = h('div', { style: { position: 'fixed', visibility: 'hidden', pointerEvents: 'none', padding: 'env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)' } }); document.body.append(probe); } const c = getComputedStyle(probe), n = (s: string) => parseFloat(s) || 0; return { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) }; }
export function layout() {
  const W = innerWidth, H = innerHeight, r = view.root; if (!r) return; view.turned = H > W; view.w = Math.max(W, H); view.h = Math.min(W, H);
  r.style.width = view.w + 'px'; r.style.height = view.h + 'px'; r.style.transform = view.turned ? `translateX(${W}px) rotate(90deg)` : 'none'; r.classList.toggle('turned', view.turned);
  const i = insets(); view.safeL = view.turned ? i.t : i.l; view.safeR = view.turned ? i.b : i.r; view.safeB = view.turned ? i.l : i.b;
  document.documentElement.style.fontSize = Math.max(10.5, Math.min(30, view.h * 0.0315, view.w * 0.0168)) + 'px';
}
/** pointer position in the turned coordinate system */
export function local(e: { clientX: number; clientY: number }): { x: number; y: number } { return view.turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; }

export const ICON = {
  P: '<path d="M10 22c0-5 3-8 8-8h12c5 0 9 3 9 9v7c0 7-5 11-12 11h-6C14 41 10 37 10 30z"/><path d="M18 14v11M25 14v11M32 15v10" class="cut"/><path d="M10 27h13c4 0 4 6 0 6h-6" class="cut"/>',
  K: '<path d="M17 6h13v19c5 2 11 4 12 9v5H15c-3 0-4-3-3-6l4-9z"/><path d="M12 34h30M20 14h10M20 20h10" class="cut"/>',
  H: '<path d="M24 3l5 10 11-4-4 11 10 5-10 5 4 11-11-4-5 10-5-10-11 4 4-11L2 25l10-5-4-11 11 4z"/><path d="M17 26h14M24 19v14" class="cut"/>',
  S: '<path d="M28 2L9 27h12l-4 19 21-27H25z"/>',
  X: '<path d="M6 25c4-12 18-17 28-9l5-6 2 17-17-2 6-5c-7-5-15-1-17 6zM42 27c-3 11-15 17-26 11l2-7c7 4 15 1 17-5z"/>',
  T: '<path d="M4 17L17 5v7h20v10H17v7zM44 32L31 44v-7H11V27h20v-7z"/>',
  O: '<path d="M24 4a20 20 0 1 0 0 40 20 20 0 0 0 0-40zm0 6a14 14 0 1 1 0 28 14 14 0 0 1 0-28z"/><path d="M22 13h4v10l8 5-2 3-10-6z"/>',
  back: '<path d="M30 6L12 24l18 18 5-5-13-13 13-13z"/>', pause: '<path d="M11 8h9v32h-9zM28 8h9v32h-9z"/>', tip: '<path d="M24 5a19 19 0 1 0 0 38 19 19 0 0 0 0-38z"/><path d="M29 17c-6-4-12 0-9 4 3 3 10 2 9 7-1 4-7 4-11 1M24 12v24" class="cut"/>', lock: '<path d="M12 21h24v21H12zM16 21v-6a8 8 0 0 1 16 0v6h-5v-6a3 3 0 0 0-6 0v6z"/>', gear: '<path d="M20 3h8l1 6 5 2 5-4 6 6-4 5 2 5 6 1v8l-6 1-2 5 4 5-6 6-5-4-5 2-1 6h-8l-1-6-5-2-5 4-6-6 4-5-2-5-6-1v-8l6-1 2-5-4-5 6-6 5 4 5-2zm4 14a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" transform="translate(3 2) scale(.87)"/>', star: '<path d="M24 3l6 14 15 1-12 10 4 15-13-8-13 8 4-15L3 18l15-1z"/>', play: '<path d="M12 6l28 18-28 18z"/>', check: '<path d="M6 25l7-7 7 8L36 8l7 6-22 28z"/>', wifi: '<path d="M3 18C15 6 33 6 45 18l-5 5C31 14 17 14 8 23zM12 27c7-7 17-7 24 0l-5 5c-4-4-10-4-14 0zM20 35c2-2 6-2 8 0l-4 5z"/>', swap: '<path d="M4 17L17 5v7h20v10H17v7zM44 32L31 44v-7H11V27h20v-7z"/>', trophy: '<path d="M12 5h24v5h8c0 9-3 14-11 15-2 3-4 5-7 6v5h7v7H15v-7h7v-5c-3-1-5-3-7-6C7 24 4 19 4 10h8zm0 10H9c0 3 1 5 4 5zm24 0c0 2 0 4-1 5 3 0 4-2 4-5z"/>', bag: '<path d="M8 15h32l3 28H5zM16 15a8 8 0 0 1 16 0h-5a3 3 0 0 0-6 0z"/>', user: '<path d="M24 4a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM5 44c0-12 8-17 19-17s19 5 19 17z"/>', gift: '<path d="M4 14h40v9H4zM7 25h14v18H7zM27 25h14v18H27zM24 13C14 13 12 4 17 4s7 9 7 9 2-9 7-9 3 9-7 9z"/>', ad: '<path d="M5 9h38v26H5zM16 39h16v5H16zM20 15v14l11-7z" fill-rule="evenodd"/>', copy: '<path d="M6 4h24v8H14v24H6zM18 16h24v28H18z"/>', x: '<path d="M10 4l14 14L38 4l6 6-14 14 14 14-6 6-14-14-14 14-6-6 14-14L4 10z"/>', net: '<path d="M24 4a20 20 0 1 0 0 40 20 20 0 0 0 0-40zM8 21h9v6H8zM21 7h6v34h-6zM31 21h9v6h-9z"/>',
};
export const icon = (n: keyof typeof ICON, cls = '') => svg(ICON[n], '0 0 48 48', 'ic ' + cls);
