import { headAt, headSpeed, spreadAt } from '../logic/shatter.js';
import { choice, COLOR, font, h, surface, whileVisible } from './ui.js';

const END = 1, SLOW = 0.3;
const PIECES = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.4, r = Math.sqrt((i + 0.5) / 26);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, spin: ((i * 7) % 5) - 2 };
});

export function mount(el) {
  let keep = false, t = END;
  const scene = surface(2.8, 'A head seen from the side, hit from the left and breaking into pieces', (g, w, hh) => {
    const r = hh * 0.17, x = w * 0.2 + headAt(t, keep) * w * 0.5, y = hh * 0.52, s = spreadAt(t, keep);
    g.strokeStyle = COLOR.line; g.lineWidth = 2;
    g.beginPath(); g.moveTo(w * 0.2, hh * 0.92); g.lineTo(w * 0.2, y); g.stroke();
    g.fillStyle = COLOR.text;
    for (const p of PIECES) {
      g.save(); g.translate(x + p.x * r * (1 + s * 2.6), y + p.y * r * (1 + s * 2.6)); g.rotate(p.spin * s * 2);
      g.fillRect(-r * 0.17, -r * 0.17, r * 0.34, r * 0.34); g.restore();
    }
    font(g, 13); g.fillText('The head', 12, 18);
  });
  const graph = surface(5, 'Speed of the head over time', (g, w, hh) => {
    const px = (s) => 12 + s / END * (w - 24), py = (v) => hh - 14 - v * (hh - 50);
    g.strokeStyle = COLOR.line; g.lineWidth = 1;
    g.beginPath(); g.moveTo(12, py(0)); g.lineTo(w - 12, py(0)); g.stroke();
    g.strokeStyle = COLOR.accent; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 200; i++) { const s = i / 200 * t; g.lineTo(px(s), py(headSpeed(s, keep))); }
    g.stroke();
    font(g, 13); g.fillText('Its speed', 12, 18);
  });
  const redraw = () => { scene.redraw(); graph.redraw(); };
  const pick = choice('How the head breaks', ['Stops, then breaks', 'Breaks while moving'], (i) => { keep = i === 1; t = END; redraw(); });
  const go = h('button', { type: 'button', className: 'btn', onclick: () => { t = 0; } }, 'Hit');
  el.append(pick.el, scene.el, graph.el, h('div', { className: 'bar' }, go));
  pick.start();
  whileVisible(el, (dt) => { if (t < END) { t = Math.min(END, t + dt * SLOW); redraw(); } });
}
