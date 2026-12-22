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
    toggle.textContent = motion.paused ? 'Resume motion' : 'Pause motion';
    if (motion.paused) clips.forEach((v) => v.pause());
    else visible.forEach(play);
  } }, 'Pause motion');
  document.querySelector('.top nav').append(toggle);
}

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
