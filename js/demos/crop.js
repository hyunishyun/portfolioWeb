import { CROP } from '../logic/data.js';
import { poseAt } from '../logic/hand-motion.js';
import { COLOR, choice, drawHand, font, readout, surface } from './ui.js';

const range = ([a, b]) => `${a}–${b}%`;

// A signer in frame units (frame height = 1). Shoulder width s; the crop is a 3s square.
function signer(g, cx, cy, s, color, dot) {
  g.strokeStyle = color; g.lineWidth = Math.max(1, s / 40);
  g.beginPath(); g.arc(cx, cy - s * 0.75, s * 0.32, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(cx - s / 2, cy); g.lineTo(cx + s / 2, cy);
  g.moveTo(cx + s / 2, cy); g.lineTo(cx + s * 0.75, cy + s * 0.55); g.lineTo(cx + s * 0.7, cy + s * 0.02); g.stroke();
  drawHand(g, poseAt(0.5), cx + s * 0.72, cy - s * 0.2, s * 0.32, COLOR.accent, { width: Math.max(1, s / 50), dot, fill: COLOR.raised });
}

export function mount(el) {
  let on = false;
  const out = readout([['sign', 'right first guess', true], ['hands', 'frames where a hand is found']]);
  const s = surface(2, 'Left, the wide camera frame. Right, the picture the model receives', (g, w, hh) => {
    const pad = 16, side = Math.min(hh - 48, (w - pad * 3) / 2), y = 32;
    const panel = (x, label) => {
      g.strokeStyle = COLOR.line; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, side, side);
      font(g, Math.min(14, w / 30)); g.fillText(label, x, 16);
    };
    const x2 = w - pad - side, sh = side * 0.13, cx = pad + side * 0.58, cy = y + side * 0.55;
    panel(pad, 'Camera frame');
    panel(x2, 'Model input');
    signer(g, cx, cy, sh, COLOR.text, 0);
    if (on) {
      const c = sh * 3;
      g.strokeStyle = COLOR.accent; g.lineWidth = 1.5; g.strokeRect(cx - c / 2, cy - c * 0.5, c, c);
      signer(g, x2 + side / 2, y + side / 2, side / 3, COLOR.text, 2.5);
    } else signer(g, x2 + side * 0.58, cy, sh, COLOR.text, 0);
  });
  const pick = choice('Person crop', ['Whole frame', 'Crop to the signer'], (i) => {
    on = i === 1;
    const v = on ? CROP.on : CROP.off;
    out.set({ sign: range(v.sign), hands: range(v.hands) });
    s.redraw();
  });
  el.append(pick.el, s.el, out.el);
  pick.start();
}
