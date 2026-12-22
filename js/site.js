import { reducedMotion } from './demos/ui.js';

// Clips play only while visible. If autoplay is refused, the poster stays and controls appear.
const clips = document.querySelectorAll('video[data-auto]');
if (reducedMotion) {
  clips.forEach((v) => { v.controls = true; });
} else {
  const seen = new IntersectionObserver((entries) => {
    for (const { target: v, isIntersecting } of entries) {
      if (isIntersecting) v.play().catch((e) => { if (e.name === 'NotAllowedError') v.controls = true; });
      else v.pause();
    }
  }, { threshold: 0.25 });
  clips.forEach((v) => { v.muted = true; seen.observe(v); });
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
