import { stepFocus, timeScale } from '../logic/focus.js';
import { poseAt } from '../logic/hand-motion.js';
import { COLOR, choice, drawHand, font, readout, surface, whileVisible } from './ui.js';

// Seconds of motion after each press; nothing moves before the first one.
const RUN = 8;

export function mount(el) {
  let open = false, amount = 0, world = 0, real = 0, left = 0;
  const out = readout([['speed', 'speed of the game world', true], ['hand', 'speed of your hand']]);
  out.el.setAttribute('aria-live', 'off');
  const s = surface(2.4, 'A target circling in the game world beside a hand', (g, w, hh) => {
    const R = hh * 0.32, cx = w * 0.3, cy = hh * 0.54;
    g.globalAlpha = 1 - 0.65 * amount;
    g.strokeStyle = COLOR.line; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.fillStyle = COLOR.text; g.beginPath(); g.arc(cx + Math.cos(world * 2.4) * R, cy + Math.sin(world * 2.4) * R, 10, 0, 7); g.fill();
    font(g, 13); g.fillText('Game world', 16, 18);
    g.globalAlpha = 1;
    font(g, 13); g.fillText('Your hand', w * 0.6, 18);
    drawHand(g, poseAt(real), w * 0.74, cy, hh * 0.36, COLOR.accent, { dot: 3, fill: COLOR.raised });
  });
  const pick = choice('Lesson', ['Playing', 'Lesson open'], (i) => { open = i === 1; left = RUN; });
  el.append(pick.el, s.el, out.el);
  pick.start();
  left = 0;
  out.set({ speed: '1.00×', hand: '1.00×' });
  whileVisible(s.el, (dt) => {
    if (left <= 0) return;
    left -= dt;
    amount = stepFocus(amount, open, dt);
    real += dt;
    world += dt * timeScale(amount);
    out.set({ speed: `${timeScale(amount).toFixed(2)}×`, hand: '1.00×' });
    s.redraw();
  });
}
