import { COLOR, font, h, readout, surface } from './ui.js';

const LIFT = 0.29, REACH = 0.8, RAD = Math.PI / 180;

export function mount(el) {
  let aim = 15, roll = 0;
  const out = readout([['tip', 'beak tip from the duck\'s centre, forward and up', true], ['roll', 'bank']]);
  const s = surface(1.9, 'Side view and view along the aim of the duck', (g, w, hh) => {
    const k = Math.min(w * 0.26, hh * 0.62), a = aim * RAD, cx = w * 0.2, cy = hh * 0.62;
    const pivot = [cx, cy - LIFT * k], tip = [pivot[0] + Math.cos(a) * REACH * k, pivot[1] - Math.sin(a) * REACH * k];
    const dot = ([x, y], r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    font(g, 13); g.fillText('From the side', 16, 18); g.fillText('Along the aim', w * 0.64, 18);
    g.strokeStyle = COLOR.dim; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, k * 0.34, 0, 7); g.stroke();
    g.beginPath(); g.arc(pivot[0] + Math.cos(a) * 0.3 * k, pivot[1] - Math.sin(a) * 0.3 * k, k * 0.22, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(...pivot); g.stroke();
    g.strokeStyle = COLOR.accent; g.beginPath(); g.moveTo(...pivot); g.lineTo(...tip); g.stroke();
    dot([cx, cy], 4, COLOR.text); dot(pivot, 4, COLOR.text); dot(tip, 7, COLOR.accent);
    font(g, 13); g.fillText('0.29 m', cx + 8, cy - LIFT * k * 0.4); g.fillText('0.8 m', (pivot[0] + tip[0]) / 2, (pivot[1] + tip[1]) / 2 + 18);
    // Seen along the aim, the roll axis is a point: the body turns, the tip stays.
    const bx = w * 0.8, by = hh * 0.5;
    g.save(); g.translate(bx, by); g.rotate(roll * RAD);
    g.strokeStyle = COLOR.dim; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, LIFT * k, k * 0.38, k * 0.3, 0, 0, 7); g.stroke();
    g.beginPath(); g.arc(0, 0, k * 0.22, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-k * 0.38, LIFT * k); g.lineTo(-k * 0.56, LIFT * k * 0.6); g.moveTo(k * 0.38, LIFT * k); g.lineTo(k * 0.56, LIFT * k * 0.6); g.stroke();
    g.restore();
    dot([bx, by], 7, COLOR.accent);
  });
  const show = () => {
    const a = aim * RAD;
    out.set({ tip: `${(Math.cos(a) * REACH).toFixed(2)}, ${(LIFT + Math.sin(a) * REACH).toFixed(2)} m`, roll: `${roll}°` });
    s.redraw();
  };
  const slider = (name, lim, value, set) => {
    const n = h('input', { type: 'range', min: -lim, max: lim, value, oninput: () => { set(+n.value); show(); } });
    n.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
    return h('label', {}, name, n);
  };
  el.append(s.el, slider('Aim up or down', 60, aim, (v) => { aim = v; }), slider('Bank', 60, roll, (v) => { roll = v; }), out.el);
  show();
}
