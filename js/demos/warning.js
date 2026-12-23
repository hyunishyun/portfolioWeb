import { FULL_UNTIL, warningLevel } from '../logic/sound.js';
import { choice, COLOR, font, h, readout, surface } from './ui.js';

const FAR = 40, TOP = 6, LOW = -26;

export function mount(el) {
  let metres = 20, version = 'before';
  const level = () => warningLevel(metres, FULL_UNTIL[version]);
  const out = readout([['level', 'against your own engine', true]]);
  const view = surface(2.2, 'Level of the warning over distance, with the level of your engine as a line', (g, w, hh) => {
    const left = 12, right = w - 12, top = 28, low = hh - 30;
    const x = (m) => left + (m / FAR) * (right - left), y = (db) => top + ((TOP - db) / (TOP - LOW)) * (low - top);
    g.fillStyle = COLOR.raised; g.fillRect(x(16), top, x(23) - x(16), low - top);
    font(g, 13, COLOR.muted, 'center'); g.fillText('Cars shoot from here', x(19.5), 14);
    g.strokeStyle = COLOR.line; g.lineWidth = 1; g.beginPath(); g.moveTo(left, low); g.lineTo(right, low); g.stroke();
    g.strokeStyle = COLOR.muted; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(left, y(0)); g.lineTo(right, y(0)); g.stroke(); g.setLineDash([]);
    font(g, 13, COLOR.muted, 'right'); g.fillText('Your engine', right, y(0) - 10);
    for (const v of ['before', 'after']) {
      g.strokeStyle = v === version ? COLOR.accent : COLOR.dim; g.lineWidth = v === version ? 3 : 1.5; g.beginPath();
      for (let m = 0; m <= FAR; m += 0.5) g.lineTo(x(m), y(warningLevel(m, FULL_UNTIL[v])));
      g.stroke();
    }
    g.fillStyle = COLOR.accent; g.beginPath(); g.arc(x(metres), y(level()), 7, 0, 7); g.fill();
    font(g, 13, COLOR.muted); g.fillText('0 m', left, low + 16);
    font(g, 13, COLOR.muted, 'right'); g.fillText(`${FAR} m`, right, low + 16);
  });
  const show = () => {
    const db = Math.round(level());
    far.textContent = `${metres} m`;
    out.set({ level: db === 0 ? 'Equal' : `${Math.abs(db)} dB ${db < 0 ? 'under' : 'over'}` });
    view.redraw();
  };
  const far = h('span', {});
  const input = h('input', { type: 'range', min: 1, max: FAR, step: 1, value: metres, oninput: () => { metres = +input.value; show(); } });
  input.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
  const pick = choice('Version', ['Before', 'After'], (i) => { version = i ? 'after' : 'before'; show(); });
  el.append(pick.el, view.el, h('label', {}, 'Distance to the enemy: ', far, input), out.el);
  pick.start();
}
