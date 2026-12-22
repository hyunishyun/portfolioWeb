import { hysteresis, single, switches } from '../logic/gates.js';
import { COLOR, font, h, readout, surface } from './ui.js';

const N = 144, ON = 0.7, OFF = 0.45, ONE = 0.6;
// A fist that closes, rests near the line, then opens. The noise is fixed, so results repeat.
const noise = Array.from({ length: N }, (_, i) => Math.sin(i * 1.9) * 0.6 + Math.sin(i * 0.83 + 1) * 0.4);

export function mount(el) {
  let rest = 0.6, jitter = 0.08;
  const out = readout([['one', 'switches with one line at 0.6'], ['two', 'switches with 0.7 on, 0.45 off', true]]);
  const values = () => noise.map((n, i) => {
    const t = i / N, hold = t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1;
    const peak = t < 0.3 ? Math.max(rest, 0.95 - Math.max(0, t - 0.15) * ((0.95 - rest) / 0.15)) : rest;
    return Math.max(0, Math.min(1, hold * peak + n * jitter * hold));
  });
  const s = surface(2.2, 'Fist value over two seconds with its thresholds', (g, w, hh) => {
    const v = values(), left = 88, W = w - left - 16, top = 16, H = hh * 0.6, X = (i) => left + (i / (N - 1)) * W, Y = (k) => top + (1 - k) * H;
    for (const [k, label, color] of [[ON, 'on 0.7', COLOR.accent], [ONE, 'one 0.6', COLOR.dim], [OFF, 'off 0.45', COLOR.accent]]) {
      g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.moveTo(left, Y(k)); g.lineTo(left + W, Y(k)); g.stroke();
      font(g, 13); g.fillText(label, 16, Y(k));
    }
    g.strokeStyle = COLOR.text; g.lineWidth = 2; g.beginPath(); v.forEach((k, i) => (i ? g.lineTo(X(i), Y(k)) : g.moveTo(X(i), Y(k)))); g.stroke();
    [['One line', single(v, ONE), COLOR.dim], ['Two lines', hysteresis(v, ON, OFF), COLOR.accent]].forEach(([label, st, color], r) => {
      const y = top + H + 20 + r * (hh * 0.14); font(g, 13); g.fillText(label, 16, y + 6);
      g.fillStyle = color; st.forEach((o, i) => { if (o) g.fillRect(X(i), y, W / N + 0.5, 12); });
    });
  });
  const show = () => { const v = values(); out.set({ one: switches(single(v, ONE)), two: switches(hysteresis(v, ON, OFF)) }); s.redraw(); };
  const slider = (name, min, max, value, set) => {
    const input = h('input', { type: 'range', min, max, step: 0.01, value, oninput: () => { set(+input.value); show(); } });
    input.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
    return h('label', {}, name, input);
  };
  el.append(s.el, slider('Where the fist rests', 0.3, 0.9, rest, (v) => { rest = v; }), slider('Tracking noise', 0, 0.12, jitter, (v) => { jitter = v; }), out.el);
  show();
}
