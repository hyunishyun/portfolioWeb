import { bikePitch, duneHeight, viewPitch } from '../logic/horizon.js';
import { choice, COLOR, font, h, holdButton, readout, surface, whileVisible } from './ui.js';

const SPEED = 7, RAD = Math.PI / 180, FOV = 70;

export function mount(el) {
  let x = 4, riding = false, locked = false;
  const out = readout([['bike', 'the bike tilts'], ['view', 'your view tilts', true]]);
  out.el.setAttribute('aria-live', 'off');
  const deg = (d) => `${Math.round(d) || 0}°`;

  const side = surface(2.6, 'The bike from the side, riding over dunes, with the direction the rider looks', (g, w, hh) => {
    const k = w / 26, px = (m) => w * 0.4 + (m - x) * k, py = (m) => hh * 0.62 - m * k;
    g.fillStyle = COLOR.line;
    g.beginPath(); g.moveTo(0, hh);
    for (let i = 0; i <= w; i += 4) g.lineTo(i, py(duneHeight(x + (i - w * 0.4) / k)));
    g.lineTo(w, hh); g.fill();
    const bike = bikePitch(x), look = viewPitch(bike, locked);
    g.save(); g.translate(px(x), py(duneHeight(x))); g.rotate(-bike * RAD);
    g.strokeStyle = COLOR.text; g.lineWidth = 2; g.lineJoin = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * k, -0.5 * k, 0.5 * k, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(-k, -0.5 * k); g.lineTo(-0.3 * k, -1.2 * k); g.lineTo(0.6 * k, -1.2 * k); g.lineTo(k, -0.5 * k); g.moveTo(0.6 * k, -1.2 * k); g.lineTo(0.4 * k, -1.8 * k); g.stroke();
    g.restore();
    const ex = px(x) - 0.3 * k, ey = py(duneHeight(x) + 2.6);
    g.strokeStyle = COLOR.accent; g.fillStyle = COLOR.accent;
    g.beginPath(); g.arc(ex, ey, Math.max(4, 0.25 * k), 0, 7); g.fill();
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + Math.cos(look * RAD) * 6 * k, ey - Math.sin(look * RAD) * 6 * k); g.stroke();
    font(g, 13); g.fillText('From the side', 12, 18);
  });

  const eye = surface(2.6, 'What the rider sees: the horizon and the handlebar', (g, w, hh) => {
    const bike = bikePitch(x), look = viewPitch(bike, locked), k = hh / FOV;
    const horizon = hh * 0.45 + look * k, bar = hh * 0.82 - (bike - look) * k * 0.5;
    g.fillStyle = COLOR.line; g.fillRect(0, horizon, w, Math.max(0, hh - horizon));
    g.strokeStyle = COLOR.accent; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, horizon); g.lineTo(w, horizon); g.stroke();
    g.strokeStyle = COLOR.text; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    const u = Math.min(w, 700) / 14;
    g.beginPath(); g.moveTo(w / 2 - 2.6 * u, bar); g.lineTo(w / 2 - 1.5 * u, bar - 0.5 * u); g.lineTo(w / 2 - 0.5 * u, bar + 0.3 * u); g.lineTo(w / 2 + 0.5 * u, bar + 0.3 * u); g.lineTo(w / 2 + 1.5 * u, bar - 0.5 * u); g.lineTo(w / 2 + 2.6 * u, bar); g.stroke();
    font(g, 13); g.fillText('What you see', 12, 18);
  });

  const paint = () => {
    const b = bikePitch(x);
    out.set({ bike: deg(b), view: deg(viewPitch(b, locked)) });
    side.redraw(); eye.redraw();
  };
  const pick = choice('What the view follows', ['Heading only', 'Every tilt of the bike'], (i) => { locked = i === 1; paint(); });
  const ride = holdButton('Hold to ride', () => { riding = true; }, () => { riding = false; });
  el.append(pick.el, side.el, eye.el, h('div', { className: 'bar' }, ride), out.el);
  pick.start();
  whileVisible(el, (dt) => { if (riding) { x += SPEED * dt; paint(); } });
}
