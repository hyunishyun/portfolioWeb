import { armour, contact, MASS } from '../logic/contact.js';
import { choice, COLOR, font, h, readout, surface, whileVisible } from './ui.js';

export function mount(el) {
  let other = 'bike', closing = 10, t = 9;
  const out = readout([['push', 'your bike is pushed', true], ['mine', 'your panel'], ['push2', 'the rival is pushed'], ['theirs', 'its panel']]);
  out.el.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr))';
  const hit = () => contact(closing, MASS.bike, MASS[other]);

  const view = surface(2.6, 'Your bike and a rival from above, meeting side to side', (g, w, hh) => {
    const c = hit(), k = w / 16, mid = w / 2, after = Math.max(0, t - 0.4);
    // The push fades out, like in the game.
    const slide = (kick) => kick * 0.22 * (1 - Math.exp(-after / 0.22));
    const gap = Math.max(0, 0.4 - t) * closing / 2;
    const box = (x, wide, long, color, wear, side) => {
      const cx = mid + x * k, y = hh / 2, r = long * k / 2, half = wide * k / 2;
      g.strokeStyle = color; g.lineWidth = 2;
      g.strokeRect(cx - half, y - r, half * 2, r * 2);
      const off = after > 0 ? armour(wear) : 'Intact', edge = cx + side * (half + 4);
      g.save(); g.translate(edge, y - r * 0.7);
      if (off === 'Loose') g.rotate(-side * 0.18);
      if (off === 'Off') { g.translate(side * after * 0.3 * k, after * 2.4 * k); g.rotate(-side * after * 0.9); g.globalAlpha = Math.max(0, 1 - after / 1.2); }
      if (off === 'Cracked') g.setLineDash([6, 4]);
      g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r * 1.4); g.stroke();
      g.restore();
    };
    const wide = other === 'car' ? 2 : 0.9, long = other === 'car' ? 3.6 : 2.2;
    box(-0.55 - gap - slide(c.kickA), 0.9, 2.2, COLOR.accent, c.wearA, 1);
    box(wide / 2 + 0.1 + gap + slide(c.kickB), wide, long, COLOR.text, c.wearB, -1);
    font(g, 13, COLOR.accent); g.fillText('You', 12, 18);
    font(g, 13, COLOR.text, 'right'); g.fillText(other === 'car' ? 'Rival car' : 'Rival bike', w - 12, 18);
  });

  const show = () => {
    const c = hit();
    speed.textContent = `${closing} m/s`;
    out.set({ push: `${c.kickA.toFixed(1)} m/s`, mine: armour(c.wearA), push2: `${c.kickB.toFixed(1)} m/s`, theirs: armour(c.wearB) });
    view.redraw();
  };
  const speed = h('span', {});
  const input = h('input', { type: 'range', min: 0, max: 20, step: 1, value: closing, oninput: () => { closing = +input.value; t = 9; show(); } });
  input.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
  const pick = choice('Who hits you', ['A bike hits you', 'A car hits you'], (i) => { other = i ? 'car' : 'bike'; t = 9; show(); });
  const go = h('button', { type: 'button', className: 'btn', onclick: () => { t = 0; } }, 'Hit');
  el.append(pick.el, view.el, h('label', {}, 'Speed of the hit: ', speed, input), h('div', { className: 'bar' }, go), out.el);
  pick.start();
  whileVisible(el, (dt) => { if (t < 2) { t += dt; view.redraw(); } });
}
