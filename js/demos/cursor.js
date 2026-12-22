import { newPad, press } from '../logic/cursor.js';
import { choice, h, readout, reducedMotion } from './ui.js';

const LABEL = { minus: '−5 lb', plus: '+5 lb', done: 'Done' };

export function mount(el) {
  let pad = newPad(false), timer = 0;
  const weight = h('b'), row = h('div', { className: 'bar' });
  const out = readout([['moves', 'cursor moves so far', true], ['added', 'added to the bar']]);
  const buttons = Object.fromEntries(Object.keys(LABEL).map((id) => [id, h('button', { type: 'button', className: 'pill', onclick: () => tap(id) }, LABEL[id])]));

  const paint = (at = pad.order[pad.cursor]) => {
    weight.textContent = `${pad.weight} lb`;
    out.set({ moves: pad.moves, added: `${pad.weight - 135} lb` });
    for (const [id, b] of Object.entries(buttons)) b.classList.toggle('cur', id === at);
  };
  const settle = () => {
    clearTimeout(timer);
    const focused = document.activeElement;
    pad.order.forEach((id, i) => { if (row.children[i] !== buttons[id]) row.insertBefore(buttons[id], row.children[i] ?? null); });
    if (row.contains(focused)) focused.focus({ preventScroll: true });
    paint();
  };
  // The cursor rests on the pressed button for a moment, then the redraw moves it.
  function tap(id) {
    settle();
    pad = press(pad, id);
    paint(id);
    timer = setTimeout(settle, reducedMotion ? 0 : 260);
  }
  const rule = choice('Button order', ['Fixed order', 'Last pressed first'], (i) => { pad = newPad(i === 1); settle(); });
  const reset = h('button', { type: 'button', className: 'btn', onclick: () => { pad = newPad(pad.fixed); settle(); } }, 'Start over');
  el.append(rule.el, h('div', { className: 'hud' }, h('span', {}, 'Bench press'), weight, row), out.el, h('div', { className: 'bar' }, reset));
  rule.start();
}
