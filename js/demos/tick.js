import { choice, h, motion, readout } from './ui.js';

// The screen redraws once a second, and each redraw puts the cursor back on the first button.
export function mount(el) {
  let two = true, at = 0, seconds = 47, started = 0, resets = 0;
  const time = h('b'), row = h('div', { className: 'bar' });
  const out = readout([['resets', 'times the redraw took your cursor back', true], ['done', 'sets started']]);
  out.el.setAttribute('aria-live', 'off');
  const names = () => (two ? ['Rest goal', 'Start set'] : ['Start set']);
  const paint = () => {
    time.textContent = `Rest ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    row.replaceChildren(...names().map((t, i) => { const b = h('span', { className: `pill${i === at ? ' cur' : ''}` }, t); b.style.color = 'var(--text)'; return b; }));
    out.set({ resets, done: started });
  };
  const next = h('button', { type: 'button', className: 'btn', onclick: () => { at = Math.min(names().length - 1, at + 1); paint(); } }, 'Swipe to next button');
  const press = h('button', { type: 'button', className: 'btn', onclick: () => { if (names()[at] === 'Start set') started++; at = 0; paint(); } }, 'Press');
  const pick = choice('Buttons on the rest screen', ['Two buttons', 'One button'], (i) => { two = i === 0; at = resets = started = 0; paint(); });
  el.append(pick.el, h('div', { className: 'hud' }, time, h('span', {}, 'Goal 1:30, next: set 3 of 4'), row), h('div', { className: 'bar' }, next, press), out.el);
  pick.start();
  let id = 0;
  new IntersectionObserver((entries) => {
    clearInterval(id);
    if (entries.at(-1).isIntersecting) id = setInterval(() => { if (motion.paused) return; seconds = (seconds + 1) % 600; if (at) { at = 0; resets++; } paint(); }, 1000);
  }).observe(el);
}
