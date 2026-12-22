import { moveTarget, stepSpring } from '../logic/clutch.js';
import { COLOR, font, h, readout, surface, whileVisible } from './ui.js';

const HALF = { x: 13, y: 7 }, GAIN = 60, HOVER_LEAD = 0.15;
// Screen pixels to hand metres: chosen so one drag across the pane is about 20 cm.
const HAND_WIDTH = 0.2;

export function mount(el) {
  let duck = { x: -6, y: 0, vx: 0, vy: 0 }, target = { x: -6, y: 0 }, last = null, hand = 0;
  const out = readout([['cm', 'your hand moved in this grab'], ['m', 'the target moved', true]]);
  let from = { ...target };
  const s = surface(26 / 14, 'Arena seen from the front. Drag to fly the duck', (g, w, hh) => {
    const k = w / 26, P = (p) => [w / 2 + p.x * k, hh / 2 + p.y * k];
    g.strokeStyle = COLOR.line; g.lineWidth = 1;
    for (let i = 1; i < 13; i++) { g.beginPath(); g.moveTo(i * 2 * k, 0); g.lineTo(i * 2 * k, hh); g.stroke(); }
    for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(0, i * 2 * k); g.lineTo(w, i * 2 * k); g.stroke(); }
    const [tx, ty] = P(target), [dx, dy] = P(duck), r = Math.max(9, w / 48);
    g.strokeStyle = last ? COLOR.accent : COLOR.dim; g.lineWidth = 2;
    g.beginPath(); g.moveTo(dx, dy); g.lineTo(tx, ty); g.stroke();
    g.beginPath(); g.arc(tx, ty, r * 0.7, 0, 7); g.stroke();
    g.fillStyle = COLOR.accent; g.beginPath(); g.arc(dx, dy, r, 0, 7); g.fill();
    const face = duck.vx < -0.5 ? -1 : 1;
    g.beginPath(); g.arc(dx + face * r * 0.7, dy - r * 0.9, r * 0.62, 0, 7); g.fill();
    g.fillStyle = COLOR.text; g.fillRect(dx + face * r * 1.2 - (face < 0 ? r * 0.6 : 0), dy - r * 0.95, r * 0.6, r * 0.3);
    font(g, 13); g.fillText(last ? 'Fist closed' : 'Open hand', 12, 18);
  });
  const c = s.el;
  c.style.touchAction = 'none'; c.style.cursor = 'grab'; c.tabIndex = 0; c.setAttribute('role', 'application');
  const show = () => out.set({ cm: `${(hand * 100).toFixed(0)} cm`, m: `${Math.hypot(target.x - from.x, target.y - from.y).toFixed(1)} m` });
  const grab = () => { target = { x: duck.x, y: duck.y }; from = { ...target }; hand = 0; };
  const move = (dx, dy) => { hand += Math.hypot(dx, dy); target = moveTarget(target, { x: dx, y: dy }, GAIN, HALF); show(); };
  const release = () => { if (!last) return; last = null; target = moveTarget(duck, { x: duck.vx * HOVER_LEAD, y: duck.vy * HOVER_LEAD }, 1, HALF); };
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; grab(); show(); });
  c.addEventListener('pointermove', (e) => {
    if (!last) return;
    const m = HAND_WIDTH / c.clientWidth;
    move((e.clientX - last[0]) * m, (e.clientY - last[1]) * m);
    last = [e.clientX, e.clientY];
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, release);
  c.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (!e.repeat) grab();
    move(d[0] * 0.02, d[1] * 0.02);
  });
  el.append(c, out.el);
  show();
  whileVisible(c, (dt) => { duck = stepSpring(duck, target, dt); s.redraw(); });
}
