import { numberMean, vectorMean } from '../logic/angles.js';
import { COLOR, font, h, readout, surface } from './ui.js';

const RAD = Math.PI / 180, wrap = (d) => ((Math.round(d) % 360) + 360) % 360;

export function mount(el) {
  const degs = [350, 10];
  let held = -1;
  const out = readout([['num', 'average of the numbers'], ['vec', 'average of the directions', true], ['len', 'agreement, 1 is full']]);
  // 0° points up, like "straight ahead" seen from above.
  const s = surface(1.5, 'Two head directions on a circle, seen from above', (g, w, hh) => {
    const cx = w / 2, cy = hh / 2, R = Math.min(w, hh) / 2 - 36, at = (d, r) => [cx + Math.sin(d * RAD) * r, cy - Math.cos(d * RAD) * r];
    g.strokeStyle = COLOR.line; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    for (const [d, t] of [[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']]) { font(g, 13, COLOR.muted, 'center'); g.fillText(t, ...at(d, R + 20)); }
    const ray = (d, r, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at(d, r)); g.stroke(); };
    g.setLineDash([6, 6]); ray(numberMean(degs), R, COLOR.dim, 2); g.setLineDash([]);
    const m = vectorMean(degs);
    if (m.deg !== null) ray(m.deg, R * m.length, COLOR.accent, 4);
    degs.forEach((d) => { ray(d, R, COLOR.text, 2); g.fillStyle = COLOR.text; g.beginPath(); g.arc(...at(d, R), 9, 0, 7); g.fill(); });
  });
  const show = () => {
    const m = vectorMean(degs);
    out.set({ num: `${Math.round(numberMean(degs))}°`, vec: m.deg === null ? 'No answer' : `${wrap(m.deg)}°`, len: m.length.toFixed(2) });
    inputs.forEach((n, i) => { n.value = degs[i]; });
    s.redraw();
  };
  const inputs = degs.map((d, i) => {
    const n = h('input', { type: 'range', min: 0, max: 359, value: d, oninput: () => { degs[i] = +n.value; show(); } });
    n.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
    return n;
  });
  const c = s.el, angle = (e) => { const r = c.getBoundingClientRect(); return wrap(Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / RAD); };
  const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  c.style.touchAction = 'pan-y'; c.style.cursor = 'grab';
  c.addEventListener('pointerdown', (e) => { const a = angle(e); held = apart(a, degs[0]) <= apart(a, degs[1]) ? 0 : 1; c.setPointerCapture(e.pointerId); degs[held] = a; show(); });
  c.addEventListener('pointermove', (e) => { if (held >= 0) { degs[held] = angle(e); show(); } });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { held = -1; });
  el.append(c, h('label', {}, 'First direction', inputs[0]), h('label', {}, 'Second direction', inputs[1]), out.el);
  show();
}
