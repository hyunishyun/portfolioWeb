import { SHOT, SHOTS, shotAt } from '../logic/reel.js';
import { h } from './ui.js';

// Names the project on screen, links to it, and lets the reader jump between the six.
export function mount(el) {
  const video = el.querySelector('video');
  const link = h('a', {});
  const what = h('span', {});
  const ticks = SHOTS.map((s, i) => h('button', { type: 'button', title: s.name, 'aria-label': `Show ${s.name}`, onclick: () => { video.currentTime = i * SHOT + 0.02; show(); } }, h('i', {})));
  let now = -1;
  const show = () => {
    const { i, part } = shotAt(video.currentTime);
    ticks.forEach((b, j) => b.firstChild.style.setProperty('--v', j < i ? 1 : j > i ? 0 : part));
    if (i === now) return;
    now = i;
    ticks.forEach((b, j) => (j === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    link.href = `#${SHOTS[i].id}`;
    link.textContent = SHOTS[i].name;
    what.textContent = SHOTS[i].what;
  };
  const loop = () => { show(); if (!video.paused) requestAnimationFrame(loop); };
  video.addEventListener('play', loop);
  video.addEventListener('seeked', show);
  loop(); // the clip may already be playing by the time this module loads
  el.querySelector('figcaption').replaceChildren(h('div', { className: 'ticks', role: 'group', 'aria-label': 'Projects in this clip' }, ...ticks), h('p', {}, link, what));
}
