import { COLOR, choice, font, readout, surface } from './ui.js';

// Schematic: every stage is one unit long. Hands use the most recent person box.
const RUNS = [
  { fps: '19.62', pose: [0, 2, 4, 6], hands: [1, 3, 5, 7] },
  { fps: '21.50', pose: [0, 1, 2, 3], hands: [1, 2, 3, 4] },
];

export function mount(el) {
  let run = RUNS[0];
  const out = readout([['fps', 'frames per second on Quest 3', true]]);
  const s = surface(3.6, 'Pose and hand stages over time', (g, w, hh) => {
    const left = 72, u = (w - left - 16) / 8, bar = Math.min(40, hh * 0.28);
    [['Pose', run.pose, COLOR.dim], ['Hands', run.hands, COLOR.accent]].forEach(([label, at, color], row) => {
      const y = hh * (row ? 0.68 : 0.32);
      font(g, 14); g.fillText(label, 16, y);
      at.forEach((t, i) => {
        g.fillStyle = color; g.fillRect(left + t * u + 1, y - bar / 2, u - 2, bar);
        font(g, 13, row ? COLOR.bg : COLOR.text, 'center'); g.fillText(`f${i + 1}`, left + (t + 0.5) * u, y);
      });
    });
  });
  const pick = choice('Pipeline', ['One after the other', 'Pipelined'], (i) => { run = RUNS[i]; out.set({ fps: run.fps }); s.redraw(); });
  el.append(pick.el, s.el, out.el);
  pick.start();
}
