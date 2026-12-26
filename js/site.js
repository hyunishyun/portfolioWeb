import { h, motion, reducedMotion } from './demos/ui.js';

// Clips play only while visible. Their controls come back if one cannot play, and stay without JavaScript.
const clips = document.querySelectorAll('video[data-auto]');
if (!reducedMotion) {
  const visible = new Set();
  const play = (v) => v.play().catch((e) => { if (e.name !== 'AbortError') v.controls = true; });
  const seen = new IntersectionObserver((entries) => {
    for (const { target: v, isIntersecting } of entries) {
      visible[isIntersecting ? 'add' : 'delete'](v);
      if (!isIntersecting) v.pause();
      else if (!motion.paused) play(v);
    }
  }, { threshold: 0.25 });
  clips.forEach((v) => { v.controls = false; v.muted = true; seen.observe(v); });

  const toggle = h('button', { type: 'button', onclick: () => {
    motion.paused = !motion.paused;
    label();
    if (motion.paused) clips.forEach((v) => v.pause());
    else visible.forEach(play);
  } });
  const label = () => {
    const text = motion.paused ? 'Resume motion' : 'Pause motion';
    toggle.title = text;
    toggle.setAttribute('aria-label', text);
    toggle.innerHTML = `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${motion.paused ? 'M3 1l10 6-10 6z' : 'M2 1h3v12H2zM9 1h3v12H9z'}"/></svg>`;
  };
  label();
  document.querySelector('.top nav').append(toggle);
}

// Marks where the reader is, in the header and in a devlog's list of parts, and offers a way back up.
const places = [...document.querySelectorAll('.top a[href^="#"], .log > nav ol a')]
  .map((link) => ({ link, target: document.getElementById(link.hash.slice(1)) }))
  .filter((p) => p.target && p.link.hash !== '#work');
const up = h('button', { type: 'button', className: 'totop', title: 'Back to top', 'aria-label': 'Back to top', hidden: true, onclick: () => scrollTo({ top: 0 }) });
up.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 15V3M4 8l5-5 5 5"/></svg>';
document.body.append(up);
let here = null, queued = false;
const locate = () => {
  queued = false;
  up.hidden = scrollY < innerHeight;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
  const y = (p) => p.target.getBoundingClientRect().top;
  const passed = places.filter((p) => atEnd || y(p) < innerHeight * 0.4).sort((a, b) => y(a) - y(b));
  // The last sections share one screen at the end of the page; there the one that was asked for wins.
  const asked = atEnd && passed.find((p) => p.link.hash === location.hash && y(p) >= 0);
  const now = (asked || passed.at(-1))?.link ?? null;
  if (now === here) return;
  here?.removeAttribute('aria-current');
  now?.setAttribute('aria-current', 'location');
  here = now;
  // Keeps the marked name in view inside its own list, without moving the page.
  const list = now?.closest('.strip, .log > nav');
  if (list) list.scrollTo({ left: now.offsetLeft - list.clientWidth / 2 + now.offsetWidth / 2, top: now.offsetTop - list.clientHeight / 2 });
};
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(locate); } }, { passive: true });
addEventListener('resize', locate);
addEventListener('hashchange', locate);
locate();
document.querySelector('.strip [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

// Demos load one after another, so a slow or busy server is not hit by all of them at once.
// Each fails on its own; its numbers stay readable in the caption.
for (const el of document.querySelectorAll('[data-demo]')) {
  try {
    const demo = await import(`./demos/${el.dataset.demo}.js`);
    demo.mount(el.querySelector('.stage') ?? el);
  } catch (e) {
    console.error(`Demo "${el.dataset.demo}" failed`, e);
    el.querySelector('.stage')?.replaceChildren();
  }
}

// A link to a part of the page: the demos and films above it get their height while the page loads, so stay on that part until
// it has settled or the reader moves.
const part = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
if (part && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
  const land = () => part.scrollIntoView({ behavior: 'instant', block: 'start' });
  const grown = new ResizeObserver(land), moved = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const leave = () => { grown.disconnect(); moved.forEach((e) => removeEventListener(e, leave)); };
  grown.observe(document.body);
  moved.forEach((e) => addEventListener(e, leave, { passive: true }));
  addEventListener('load', () => { land(); setTimeout(leave, 3000); });
}
