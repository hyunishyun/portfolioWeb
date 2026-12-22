import { cleaned, makePane, wipe } from '../logic/soap.js';
import { COLOR, h, readout, surface } from './ui.js';

const COLS = 48, ROWS = 24, RADIUS = 0.07;
const jitter = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

export function mount(el) {
  let pane = makePane(COLS, ROWS), tool = { x: 0.5, y: 0.5 };
  const out = readout([['share', 'of the glass is clean', true]]);
  const s = surface(COLS / ROWS, 'Soapy window. Drag, or use the arrow keys, to wipe it', (g, w, hh) => {
    const u = w / COLS;
    g.fillStyle = '#26302b'; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#d9ded8';
    pane.cells.forEach((clean, i) => {
      if (clean) return;
      g.globalAlpha = 0.45 + jitter(i, 1) * 0.5;
      g.beginPath();
      g.arc((i % COLS + 0.2 + jitter(i, 2) * 0.6) * u, (Math.floor(i / COLS) + 0.2 + jitter(i, 3) * 0.6) * u, u * (0.45 + jitter(i, 4) * 0.5), 0, 7);
      g.fill();
    });
    g.globalAlpha = 1;
    g.strokeStyle = COLOR.accent; g.lineWidth = 3;
    g.beginPath(); g.arc(tool.x * w, tool.y * hh, RADIUS * w, 0, 7); g.stroke();
  });
  const go = (x, y) => {
    tool = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
    pane = wipe(pane, tool.x, tool.y, RADIUS);
    show();
  };
  const show = () => { out.set({ share: `${Math.round(cleaned(pane) * 100)}%` }); s.redraw(); };
  const c = s.el;
  let from = null;
  // Fast drags are filled in, so the wipe has no gaps.
  const drag = (e) => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const n = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / RADIUS));
    for (let i = 1; i <= n; i++) pane = wipe(pane, from.x + ((x - from.x) * i) / n, from.y + ((y - from.y) * i) / n, RADIUS);
    from = { x, y };
    go(x, y);
  };
  c.style.touchAction = 'none';
  c.style.cursor = 'crosshair';
  c.tabIndex = 0;
  c.setAttribute('role', 'application');
  c.addEventListener('pointerdown', (e) => {
    const r = c.getBoundingClientRect();
    c.setPointerCapture(e.pointerId);
    from = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    drag(e);
  });
  c.addEventListener('pointermove', (e) => { if (from) drag(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, () => { from = null; });
  c.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
    if (!d) return;
    e.preventDefault();
    go(tool.x + d[0] * 0.05, tool.y + d[1] * 0.05);
  });
  el.append(c, out.el, h('div', { className: 'bar' }, h('button', { type: 'button', className: 'btn', onclick: () => { pane = makePane(COLS, ROWS); show(); } }, 'Soap it again')));
  show();
}
