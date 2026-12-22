import { BONES } from '../logic/hand-motion.js';

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const COLOR = { bg: '#161817', raised: '#1c1f1d', line: '#303431', text: '#eceee9', muted: '#a4aaa3', dim: '#6d746c', accent: '#f3b43f' };

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'role') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children);
  return el;
}

// A row of buttons where one is active.
export function choice(label, labels, onPick, initial = 0) {
  const buttons = labels.map((text, i) => h('button', { type: 'button', className: 'btn', onclick: () => pick(i) }, text));
  const pick = (i) => {
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    onPick(i);
  };
  const el = h('div', { className: 'bar', role: 'group', 'aria-label': label }, ...buttons);
  return { el, start: () => pick(initial) };
}

// Pointer or Space/Enter. The hold always ends, even if the pointer leaves or focus is lost.
export function holdButton(text, onDown, onUp) {
  let down = false;
  const start = () => { if (!down) { down = true; el.classList.add('down'); onDown(); } };
  const stop = () => { if (down) { down = false; el.classList.remove('down'); onUp(); } };
  const isKey = (e) => e.key === ' ' || e.key === 'Enter';
  const el = h('button', {
    type: 'button', className: 'btn hold',
    onpointerdown: (e) => { if (e.button === 0) { el.setPointerCapture(e.pointerId); start(); } },
    onpointerup: stop, onpointercancel: stop, onlostpointercapture: stop, onblur: stop,
    onkeydown: (e) => { if (isKey(e)) { e.preventDefault(); start(); } },
    onkeyup: (e) => { if (isKey(e)) { e.preventDefault(); stop(); } },
    oncontextmenu: (e) => e.preventDefault(),
  }, text);
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return el;
}

// Named figures. set({name: value}) updates them and announces the change politely.
export function readout(items) {
  const cells = {};
  const el = h('div', { className: 'read', 'aria-live': 'polite' });
  for (const [id, label, key] of items) {
    const b = h('b', {}, '–');
    cells[id] = b;
    el.append(h('div', { className: key ? 'key' : '' }, b, h('span', {}, label)));
  }
  return { el, set: (values) => { for (const [k, v] of Object.entries(values)) if (cells[k].textContent !== String(v)) cells[k].textContent = v; } };
}

// Canvas in CSS pixels. draw(g, width, height) runs on resize and on redraw().
export function surface(ratio, label, draw) {
  const c = h('canvas', { role: 'img', 'aria-label': label });
  c.style.aspectRatio = String(ratio);
  const redraw = () => {
    const w = c.clientWidth, hh = c.clientHeight;
    if (!w) return;
    const r = Math.min(devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * r) || c.height !== Math.round(hh * r)) { c.width = Math.round(w * r); c.height = Math.round(hh * r); }
    const g = c.getContext('2d');
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, hh);
    draw(g, w, hh);
  };
  new ResizeObserver(redraw).observe(c);
  return { el: c, redraw };
}

// The visitor's choice in the header. Motion that starts by itself checks it.
export const motion = { paused: false };

// Calls step(dt) each frame, only while the element is on screen. dt is capped after a pause.
export function whileVisible(el, step) {
  let last = 0, id = 0;
  const loop = (ms) => {
    const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0;
    last = ms;
    step(dt, ms / 1000);
    id = requestAnimationFrame(loop);
  };
  new IntersectionObserver((entries) => {
    cancelAnimationFrame(id);
    last = 0;
    if (entries.at(-1).isIntersecting) id = requestAnimationFrame(loop);
  }).observe(el);
}

export function drawHand(g, pose, cx, cy, size, color, { width = 2, dot = 5, fill = COLOR.bg } = {}) {
  const p = pose.map(([x, y]) => [cx + x * size, cy + y * size]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  for (const [a, b] of BONES) { g.moveTo(...p[a]); g.lineTo(...p[b]); }
  g.stroke();
  if (!dot) return;
  g.fillStyle = fill;
  for (const [x, y] of p) { g.beginPath(); g.arc(x, y, dot, 0, 7); g.fill(); g.stroke(); }
}

export function font(g, size, color = COLOR.muted, align = 'left', family = 'IBM Plex Sans') {
  g.font = `400 ${size}px "${family}", sans-serif`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
}
