import { SHEETS, cellAt, cells, duration, path, place, slowdown, step } from '../logic/sheets.js';
import { choice, h, motion, reducedMotion, whileVisible } from './ui.js';

const url = (sheet, file) => new URL(`../../${path(sheet, file)}`, import.meta.url).href;

// The versions of one effect side by side on one clock, and the sheet they are cut from.
// data-sheet names one effect of js/logic/sheets.js, or several with spaces between them.
export function mount(stage) {
  const keys = stage.closest('[data-sheet]').dataset.sheet.split(' ');
  const grid = h('div', { className: 'versions' });
  const tabs = h('div');
  const strip = h('img', { alt: '', draggable: false });
  const mark = h('i');
  const strips = h('div', { className: 'cells' }, strip, mark);
  const slider = h('input', { type: 'range', min: 0, value: 0, 'aria-label': 'Time', oninput: () => { stop(); show(+slider.value * step(sheet)); } });
  const time = h('span');
  const play = h('button', { type: 'button', className: 'btn', onclick: () => { playing ? stop() : start(); } });
  const ground = h('button', { type: 'button', className: 'btn', onclick: () => { white = !white; paint(); } });
  let sheet, open, shown = [], t = 0, playing = !reducedMotion, asked = false, white = false, loaded = false;

  const stop = () => { playing = false; label(); };
  const start = () => { playing = true; asked = true; label(); };
  const label = () => { play.textContent = playing ? 'Pause' : 'Play'; };
  const file = (x) => (white && x.white ? `${x.file}-white` : x.file);

  function show(ms) {
    t = ms;
    for (const { x, view } of shown) {
      const { col, row } = place(x, cellAt(x, t));
      view.style.backgroundPosition = `${(col / Math.max(1, x.cols - 1)) * 100}% ${(row / Math.max(1, x.rows - 1)) * 100}%`;
    }
    const { col, row } = place(open, cellAt(open, t));
    mark.style.transform = `translate(${col * 100}%, ${row * 100}%)`;
    slider.value = Math.round(t / step(sheet));
    const text = `${(Math.min(t, duration(sheet)) / 1000).toFixed(2)} s of ${(duration(sheet) / 1000).toFixed(2)} s`;
    time.textContent = text;
    slider.setAttribute('aria-valuetext', text);
  }

  // Pictures load when the figure is first seen.
  function paint() {
    ground.textContent = white ? 'On black' : 'On white';
    if (!loaded) return;
    for (const { x, view } of shown) view.style.backgroundImage = `url("${url(sheet, file(x))}")`;
    strip.src = url(sheet, file(open));
  }

  function unfold(x) {
    open = x;
    strips.style.aspectRatio = `${x.cols * sheet.ratio} / ${x.rows}`;
    mark.style.width = `${100 / x.cols}%`;
    mark.style.height = `${100 / x.rows}%`;
    strip.alt = `Sprite sheet of ${sheet.title.toLowerCase()}, ${x.name}: ${cells(x)} frames`;
    paint();
    show(t);
  }

  function pick(key) {
    sheet = SHEETS[key];
    grid.style.setProperty('--across', sheet.across ?? (sheet.versions.length === 4 ? 2 : sheet.versions.length));
    shown = sheet.versions.map((x) => {
      const view = h('div', { className: 'cell', role: 'img', 'aria-label': `${sheet.title}, ${x.name}` });
      view.style.aspectRatio = String(sheet.ratio);
      view.style.backgroundSize = `${x.cols * 100}% ${x.rows * 100}%`;
      return { x, view };
    });
    grid.replaceChildren(...shown.map(({ x, view }, i) => h('div', { className: x.now ? 'now' : '' }, view,
      h('h4', {}, `${i + 1}. ${x.name}`), ...(x.now ? [h('b', {}, key === 'film' ? 'Approved' : 'In the game')] : []), h('p', {}, x.note))));
    ground.hidden = !sheet.versions.some((x) => x.white);
    slider.max = Math.round(duration(sheet) / step(sheet)) - 1;
    const latest = Math.max(0, sheet.versions.findIndex((x) => x.now));
    const names = choice('Sheet of version', sheet.versions.map((x, i) => `${i + 1}. ${x.name}`), (i) => unfold(sheet.versions[i]), latest);
    tabs.replaceChildren(names.el);
    // Standing still, it opens on a moment where the versions differ, not on the first cell.
    t = playing ? 0 : duration(sheet) * 0.3;
    names.start();
  }

  strips.addEventListener('click', (e) => {
    const r = strips.getBoundingClientRect();
    const col = Math.floor(((e.clientX - r.left) / r.width) * open.cols), row = Math.floor(((e.clientY - r.top) / r.height) * open.rows);
    stop();
    show((row * open.cols + col) * open.ms);
  });

  const controls = h('div', { className: 'bar time' }, play, slider, time, ground);
  const sheetBox = h('details', { className: 'unfold' }, h('summary', {}, 'Show the sprite sheet'), tabs, h('div', { className: 'scroll' }, strips));
  const parts = [grid, controls, sheetBox];
  if (keys.length > 1) {
    const effects = choice('Effect', keys.map((k) => SHEETS[k].title), (i) => pick(keys[i]));
    parts.unshift(effects.el);
    effects.start();
  } else pick(keys[0]);
  label();
  stage.replaceChildren(...parts);
  whileVisible(stage, (dt) => {
    if (!loaded) { loaded = true; paint(); }
    if (!playing || (motion.paused && !asked)) return;
    // Holds the last cell for a moment before the next round.
    const end = duration(sheet), wait = 5 * step(sheet);
    const next = t + (dt * 1000) / slowdown(sheet);
    show(next >= end + wait ? 0 : next);
  });
}
