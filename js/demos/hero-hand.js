import { HERO_FPS } from '../logic/data.js';
import { poseAt } from '../logic/hand-motion.js';
import { COLOR, drawHand, motion, reducedMotion, surface, whileVisible } from './ui.js';

// Both hands share one clock; each shows only the frames its rate would deliver.
export function mount(el) {
  const sides = [
    ['before', HERO_FPS.before, '#8b928a', 'My hand spelling Y, E, S at 6.0 frames per second'],
    ['after', HERO_FPS.after, COLOR.accent, 'The same motion at 18.6 frames per second'],
  ].map(([name, fps, color, label]) => {
    const side = { fps, n: -1, t: 0.4 };
    const s = surface(1, label, (g, w, hh) => drawHand(g, poseAt(side.t), w / 2, hh / 2, w * 0.46, color, { dot: Math.max(3, w / 80) }));
    el.querySelector(`.${name}`).prepend(s.el);
    return Object.assign(side, { redraw: s.redraw });
  });
  if (reducedMotion) return;
  whileVisible(el, (_, now) => {
    if (motion.paused) return;
    for (const s of sides) {
      const n = Math.floor(now * s.fps);
      if (n !== s.n) { s.n = n; s.t = n / s.fps; s.redraw(); }
    }
  });
}
