import { simulatePinch } from '../logic/pinch.js';
import { COLOR, font, holdButton, readout, surface } from './ui.js';

const WINDOW = 4, DIP_AT = 0.6, DIP = 0.06;
const SAMPLE = { edges: [{ t: 0, closed: true }, { t: DIP_AT, closed: false }, { t: DIP_AT + DIP, closed: true }, { t: 2.4, closed: false }], end: 3 };
const total = (spans) => spans.reduce((a, s) => a + s.end - s.start, 0);

// What the tracker reports for a hold of `held` seconds: one short dip is inserted.
function edgesFor(held, released) {
  const e = [{ t: 0, closed: true }];
  if (held > DIP_AT) e.push({ t: DIP_AT, closed: false });
  if (held > DIP_AT + DIP) e.push({ t: DIP_AT + DIP, closed: true });
  if (released && e.at(-1).closed) e.push({ t: held, closed: false });
  return e;
}

export function mount(el) {
  let run = SAMPLE, startedAt = 0, raf = 0;
  const out = readout([['old', 'firing before the fix'], ['now', 'firing after the fix', true]]);
  const s = surface(2.4, 'Timeline of the pinch signal and of the gun before and after the fix', (g, w, hh) => {
    const left = Math.min(120, w * 0.26), from = Math.max(0, run.end - WINDOW);
    const X = (t) => left + ((Math.max(t, from) - from) / WINDOW) * (w - left - 16);
    const signal = [];
    run.edges.forEach((e, i) => { if (e.closed) signal.push({ start: e.t, end: run.edges[i + 1]?.t ?? run.end }); });
    const lanes = [['Tracker', signal, COLOR.text], ['Before', simulatePinch(run.edges, run.end, false), COLOR.dim], ['After', simulatePinch(run.edges, run.end, true), COLOR.accent]];
    lanes.forEach(([label, spans, color], i) => {
      const y = (hh / 3) * (i + 0.5), bar = Math.min(28, hh / 8);
      font(g, 14, COLOR.muted); g.fillText(label, 16, y);
      g.fillStyle = COLOR.line; g.fillRect(left, y + bar / 2, w - left - 16, 1);
      g.fillStyle = color;
      for (const p of spans) if (p.end > from) g.fillRect(X(p.start), y - bar / 2, Math.max(1, X(p.end) - X(p.start)), bar);
    });
  });
  const show = () => {
    s.redraw();
    const sec = (fixed) => `${total(simulatePinch(run.edges, run.end, fixed)).toFixed(1)} s`;
    out.set({ old: sec(false), now: sec(true) });
  };
  const tick = () => {
    const held = (performance.now() - startedAt) / 1000;
    run = { edges: edgesFor(held, false), end: held };
    show();
    raf = requestAnimationFrame(tick);
  };
  const button = holdButton('Hold to pinch', () => { startedAt = performance.now(); tick(); }, () => {
    cancelAnimationFrame(raf);
    const held = (performance.now() - startedAt) / 1000;
    run = { edges: edgesFor(held, true), end: held };
    show();
  });
  out.el.setAttribute('aria-live', 'off');
  el.append(s.el, button, out.el);
  show();
}
