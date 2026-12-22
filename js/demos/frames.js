import { FRAMES } from '../logic/data.js';
import { MOTION, poseAt } from '../logic/hand-motion.js';
import { COLOR, choice, drawHand, readout, surface } from './ui.js';

// The same 1.5 s movement, sampled. The span is chosen for the demo.
const SPAN = 1.5, FROM = 0.3, COLS = 15, ROWS = 3;

export function mount(el) {
  let current = FRAMES[0];
  const count = () => Math.floor((SPAN * current.fps) / current.speed);
  const out = readout([['shown', 'right word shown', true], ['frames', 'frames left of a 1.5 s movement']]);
  const s = surface(COLS / ROWS, 'Hand poses the model receives from one movement', (g, w) => {
    const cell = w / COLS, n = count();
    for (let i = 0; i < COLS * ROWS; i++) {
      const cx = (i % COLS + 0.5) * cell, cy = (Math.floor(i / COLS) + 0.5) * cell;
      if (i < n) {
        const t = FROM + (i * current.speed) / current.fps;
        drawHand(g, poseAt(Math.min(t, MOTION.frames.length / MOTION.fps - 0.01)), cx, cy, cell * 0.46, COLOR.accent, { width: 1.2, dot: 0 });
      } else {
        g.fillStyle = COLOR.line;
        g.beginPath(); g.arc(cx, cy, 1.5, 0, 7); g.fill();
      }
    }
  });
  const pick = choice('Camera rate and signing speed', FRAMES.map((f) => f.label), (i) => {
    current = FRAMES[i];
    out.set({ shown: `${current.shown}%`, frames: count() });
    s.redraw();
  });
  el.append(pick.el, s.el, out.el);
  pick.start();
}
