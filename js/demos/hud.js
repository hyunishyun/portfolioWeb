import { hudPixel } from '../logic/hud.js';
import { h, readout } from './ui.js';

export function mount(el) {
  const rgb = [243, 180, 63];
  const wrap = h('div'), card = h('div', {}, 'sign: hello'), out = readout([['alpha', 'opacity on the glasses', true], ['color', 'colour that is drawn']]);
  wrap.style.cssText = 'background:url(../media/liftlens/workout.jpg) center 12%/cover;padding:48px 24px;display:grid;place-items:center';
  card.style.cssText = 'padding:24px 32px;font-size:24px;border-radius:12px';
  const show = () => {
    const [r, g, b, a] = hudPixel(...rgb);
    card.style.background = `rgba(${r},${g},${b},${a / 255})`;
    // Text drawn in white stays opaque, unless it sits on a brighter card.
    card.style.color = a > 150 ? '#161817' : '#fff';
    out.set({ alpha: `${Math.round((a / 255) * 100)}%`, color: a ? `${r} ${g} ${b}` : 'none' });
  };
  const sliders = ['Red', 'Green', 'Blue'].map((name, i) => {
    const input = h('input', { type: 'range', min: 0, max: 255, value: rgb[i], oninput: () => { rgb[i] = +input.value; show(); } });
    input.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
    return h('label', {}, name, input);
  });
  const set = (v) => () => v.forEach((n, i) => { rgb[i] = n; sliders[i].querySelector('input').value = n; show(); });
  const presets = h('div', { className: 'bar' }, ...[['Black card', [0, 0, 0]], ['Dark grey card', [40, 40, 40]], ['Amber card', [243, 180, 63]]].map(([t, v]) => h('button', { type: 'button', className: 'btn', onclick: set(v) }, t)));
  wrap.append(card);
  el.append(wrap, presets, ...sliders, out.el);
  show();
}
