import { MIX, mixFor } from '../logic/sound.js';
import { choice, COLOR, font, h, surface } from './ui.js';

// A two-bar loop made of oscillators and noise. It is not the music of the game.
const BEAT = 60 / 124, STEP = BEAT / 4;
const BASS = [41.2, 0, 41.2, 41.2, 0, 41.2, 0, 49, 41.2, 0, 41.2, 41.2, 0, 61.7, 0, 55];
const CHORDS = [[329.6, 392, 493.9], [293.7, 392, 440]];

function player() {
  const ac = new AudioContext(), master = ac.createGain();
  master.gain.value = 0.32; master.connect(ac.destination);
  const bus = {};
  for (const n of ['drums', 'bass', 'other']) { bus[n] = ac.createGain(); bus[n].gain.value = 0; bus[n].connect(master); }
  const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 110; low.connect(bus.bass);
  const noise = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const env = (at, peak, len, to) => { const g = ac.createGain(); g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); g.connect(to); return g; };
  const tone = (type, f, at, len, peak, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.connect(env(at, peak, len, to)); o.start(at); o.stop(at + len); return o; };
  const hiss = (at, len, peak, hz) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hz; s.connect(f); f.connect(env(at, peak, len, bus.drums)); s.start(at); s.stop(at + len); };
  let step = 0, next = ac.currentTime + 0.05;
  const fill = () => {
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    for (; next < ac.currentTime + 0.15; next += STEP, step = (step + 1) % 32) {
      const s = step % 16;
      if (s % 4 === 0) tone('sine', 130, next, 0.22, 0.9, bus.drums).frequency.exponentialRampToValueAtTime(45, next + 0.1);
      if (s % 8 === 4) hiss(next, 0.16, 0.45, 1500);
      if (s % 4 === 2) hiss(next, 0.05, 0.25, 7000);
      if (BASS[s]) tone('sawtooth', BASS[s], next, STEP * 1.6, 0.6, low);
      if (s === 0 || s === 6 || s === 11) for (const f of CHORDS[step >> 4]) tone('triangle', f, next, 0.4, 0.13, bus.other);
    }
  };
  const timer = setInterval(fill, 40);
  fill();
  return {
    set: (m) => { for (const n in bus) bus[n].gain.setTargetAtTime(m[n], ac.currentTime, 0.08); low.frequency.setTargetAtTime(Math.min(m.cutoff, ac.sampleRate / 2.2), ac.currentTime, 0.1); },
    stop: () => { clearInterval(timer); ac.close(); },
  };
}

export function mount(el) {
  const state = { mine: false, last: false, metres: 20 };
  let mix = 'chase', sound = null;
  const view = surface(3, 'Levels of drums, bass and the rest, and how far the bass is open', (g, w, hh) => {
    const m = MIX[mix], row = hh / 3.4;
    // How open the bass is, on the scale of hearing: 110 Hz is closed, 22 kHz is open.
    const open = Math.log(m.cutoff / 80) / Math.log(22000 / 80);
    [['Drums', m.drums / 1.5, 1], ['Bass', m.bass / 1.5, open], ['The rest', m.other / 1.5, 1]].forEach(([name, v, share], i) => {
      const y = row * (i + 0.7), x = 84, wide = w - x - 12;
      font(g, 14, COLOR.text); g.fillText(name, 12, y);
      g.fillStyle = COLOR.raised; g.fillRect(x, y - 9, wide, 18);
      g.fillStyle = COLOR.dim; g.fillRect(x, y - 9, wide * v, 18);
      g.fillStyle = COLOR.accent; g.fillRect(x, y - 9, wide * v * share, 18);
    });
  });
  const now = h('p', { 'aria-live': 'polite' });
  const show = () => {
    mix = mixFor(state, mix);
    const m = MIX[mix];
    far.textContent = `${state.metres} m`;
    input.disabled = state.mine || state.last;
    now.textContent = `${m.name}. The bass is ${m.cutoff > 1000 ? 'fully open' : `cut above ${m.cutoff} Hz`}`;
    sound?.set(m);
    view.redraw();
  };
  const far = h('span', {});
  const input = h('input', { type: 'range', min: 1, max: 30, step: 1, value: state.metres, oninput: () => { state.metres = +input.value; show(); } });
  input.style.cssText = 'width:100%;height:32px;accent-color:#f3b43f';
  const pick = choice('Who has the crown', ['A rival has it', 'You have it', 'Last 10 seconds'], (i) => { state.mine = i === 1; state.last = i === 2; show(); });
  const stop = () => { sound?.stop(); sound = null; go.textContent = 'Play sound'; go.setAttribute('aria-pressed', 'false'); };
  const go = h('button', { type: 'button', className: 'btn', 'aria-pressed': 'false', onclick: () => {
    if (sound) return stop();
    sound = player(); go.textContent = 'Stop sound'; go.setAttribute('aria-pressed', 'true'); show();
  } }, 'Play sound');
  el.append(pick.el, view.el, h('label', {}, 'Distance to the rival: ', far, input), now, h('div', { className: 'bar' }, go));
  pick.start();
  new IntersectionObserver((e) => { if (!e.at(-1).isIntersecting) stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}
