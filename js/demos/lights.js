import { makeLights } from '../logic/lights.js';
import { COLOR, choice, h, readout, surface } from './ui.js';

// Buildings as window grids, sized so that every light has one window.
const BLOCKS = [];
{
  const heights = [9, 14, 11, 17, 8, 13, 19, 10, 15, 12, 18, 9, 14, 11, 16], widths = [4, 3, 5, 4, 3, 4];
  for (let left = 718, i = 0; left > 0; i++) {
    const cols = widths[i % widths.length], n = Math.min(left, cols * heights[i % heights.length]);
    BLOCKS.push({ cols, n, rows: Math.ceil(n / cols) });
    left -= n;
  }
}
const COLS = BLOCKS.reduce((a, b) => a + b.cols + 1, 1);

export function mount(el) {
  let seed = 1, material = false, lights = makeLights(seed);
  const out = readout([['lights', 'rect lights in the scene', true], ['mats', 'window materials doing their job']]);
  const s = surface(2.4, 'A city of 718 windows', (g, w, hh) => {
    const u = w / COLS, v = Math.min(hh / 21, u * 1.5);
    let x = u, i = 0;
    for (const b of BLOCKS) {
      const top = hh - (b.rows + 1) * v;
      g.fillStyle = '#111312'; g.fillRect(x - u * 0.3, top - v * 0.3, (b.cols + 0.1) * u, hh);
      for (let k = 0; k < b.n; k++, i++) {
        const cx = x + (k % b.cols + 0.25) * u, cy = top + (Math.floor(k / b.cols) + 0.5) * v, l = lights[i];
        if (material) {
          g.globalAlpha = l.on ? l.brightness : 0.08;
          g.fillStyle = COLOR.accent;
          const a = u * 0.62 * l.size, c = v * 0.66 * l.size;
          g.fillRect(cx - a / 2, cy - c / 2, a, c);
          g.globalAlpha = 1;
        } else {
          g.fillStyle = COLOR.muted;
          g.beginPath(); g.arc(cx, cy, Math.max(1.2, u * 0.24), 0, 7); g.fill();
        }
      }
      x += (b.cols + 1) * u;
    }
  });
  const again = h('button', { type: 'button', className: 'btn', onclick: () => { lights = makeLights(++seed); s.redraw(); } }, 'New random seed');
  const pick = choice('How the windows are lit', ['718 lights', 'One material'], (i) => {
    material = i === 1;
    again.disabled = !material;
    out.set({ lights: material ? 0 : 718, mats: material ? 1 : 0 });
    s.redraw();
  });
  pick.el.append(again);
  el.append(pick.el, s.el, out.el);
  pick.start();
}
