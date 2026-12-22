import { BOT } from '../logic/data.js';
import { COLOR, choice, font, readout, surface, whileVisible } from './ui.js';

// Everyone crosses the same 26 m arena at a constant speed.
export function mount(el) {
  let after = false, t = 0, running = false;
  const out = readout([['bot', 'simulated player', true], ['me', 'me on the headset, two runs'], ['foe', 'enemies']]);
  const s = surface(2.2, 'Simulated player, enemies and me crossing the arena', (g, w, hh) => {
    const left = Math.min(120, w * 0.3), W = w - left - 24;
    const rows = [['Fake player', after ? BOT.after : BOT.before, COLOR.accent], ['Me, run 1', BOT.device[0], COLOR.text], ['Me, run 2', BOT.device[1], COLOR.text], ['Slow enemy', BOT.enemies[0], COLOR.dim], ['Fast enemy', BOT.enemies[1], COLOR.dim]];
    rows.forEach(([label, v, color], i) => {
      const y = (hh / rows.length) * (i + 0.5), x = left + (Math.min(26, v * t) / 26) * W;
      font(g, 14); g.fillText(label, 16, y);
      g.fillStyle = COLOR.line; g.fillRect(left, y, W, 1);
      g.fillStyle = color; g.fillRect(left, y - 2, x - left, 4);
      g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    });
  });
  const pick = choice('Simulated player', ['Before calibration', 'After calibration'], (i) => {
    after = i === 1; t = 0; running = true;
    out.set({ bot: after ? '≈9.5 m/s' : '3.9 m/s', me: '10.2 and 11.1 m/s', foe: '4–7.5 m/s' });
    s.redraw();
  });
  el.append(pick.el, s.el, out.el);
  pick.start();
  running = false;
  t = 2.3;
  // One race per choice, about 6.5 s, then it rests. Before the first press it shows a still.
  whileVisible(s.el, (dt) => { if (running && t < 7) { t += dt; s.redraw(); } });
}
