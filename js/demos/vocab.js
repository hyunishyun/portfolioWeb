import { VOCAB } from '../logic/data.js';
import { choice, h, readout } from './ui.js';

export function mount(el) {
  const out = readout([['tau', 'confidence needed to show a word']]);
  const grids = ['Signer fills a webcam frame', 'Signer small in a wide view'].map((label) => {
    const dots = Array.from({ length: 100 }, () => h('i'));
    const text = h('p');
    return { label, dots, text, el: h('div', {}, h('div', { className: 'dots', 'aria-hidden': 'true' }, ...dots), text) };
  });
  const pick = choice('Vocabulary size', VOCAB.map((v) => `${v.words.toLocaleString('en-US')} words`), (i) => {
    const v = VOCAB[i];
    out.set({ tau: v.tau.toFixed(2) });
    grids.forEach((g, k) => {
      g.dots.forEach((d, n) => d.classList.toggle('on', n < v.coverage[k]));
      g.text.textContent = `${g.label}: ${v.coverage[k]} of 100 signs get a word`;
    });
  });
  el.append(pick.el, h('div', { className: 'hundreds', 'aria-live': 'polite' }, ...grids.map((g) => g.el)), out.el);
  pick.start();
}
