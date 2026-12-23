import { ENGINES, makeEngine, makeRecording, step } from '../logic/engine.js';
import { choice, COLOR, font, h, holdButton, surface, whileVisible } from './ui.js';

const LOOP = new URL('../../media/breakable/sound/car-loop.wav', import.meta.url);
// Levels set so all four are about equally loud at top speed.
const KINDS = [['recording', 'One recording', 1.1], ['rotary', 'Plasma rotary', 0.7], ['hybrid', 'Hybrid', 0.67], ['razor', 'Razor', 0.5]];

export function mount(el) {
  let kind = 0, audio = null, gas = false;
  const state = { s: 0, load: 0, decel: 0 };
  let bins = new Uint8Array(1024);

  const view = surface(2.6, 'The sound of the engine from low to high pitch, and the speed', (g, w, hh) => {
    const low = hh - 34, bars = 48, wide = (w - 24) / bars;
    const top = audio ? audio.ac.sampleRate / 2 : 24000;
    for (let i = 0; i < bars; i++) {
      const f = 40 * (12000 / 40) ** (i / (bars - 1)), v = bins[Math.min(1023, Math.round((f / top) * 1024))] / 255;
      g.fillStyle = COLOR.accent; g.fillRect(12 + i * wide, low - v * (low - 12), wide - 2, v * (low - 12));
    }
    g.fillStyle = COLOR.line; g.fillRect(12, low, w - 24, 1);
    font(g, 13); g.fillText('Speed', 12, hh - 14);
    g.fillStyle = COLOR.line; g.fillRect(60, hh - 17, w - 72, 6);
    g.fillStyle = COLOR.text; g.fillRect(60, hh - 17, (w - 72) * state.s, 6);
  });

  const build = () => {
    const { ac, analyser, loop } = audio, out = ac.createGain();
    out.gain.value = 0; out.gain.linearRampToValueAtTime(KINDS[kind][2], ac.currentTime + 0.15);
    out.connect(analyser);
    const old = audio.out;
    if (old) { old.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => old.disconnect(), 300); }
    const id = KINDS[kind][0];
    audio.out = out;
    audio.engine = id === 'recording' ? makeRecording(ac, loop, out) : makeEngine(ac, ENGINES[id], out, loop, false);
  };
  const stop = () => {
    audio?.ac.close(); audio = null; gas = false;
    Object.assign(state, { s: 0, load: 0, decel: 0 }); bins = new Uint8Array(1024);
    go.textContent = 'Start engine'; go.setAttribute('aria-pressed', 'false'); throttle.disabled = true;
    view.redraw();
  };
  const start = async () => {
    const ac = new AudioContext(), analyser = ac.createAnalyser(), now = { ac, analyser };
    analyser.fftSize = 2048; analyser.connect(ac.destination);
    audio = now;
    go.textContent = 'Stop engine'; go.setAttribute('aria-pressed', 'true');
    try { now.loop = await ac.decodeAudioData(await (await fetch(LOOP)).arrayBuffer()); }
    catch { if (audio === now) { stop(); go.textContent = 'The sound did not load. Try again'; } return; }
    if (audio !== now) return;
    throttle.disabled = false;
    build();
  };
  const go = h('button', { type: 'button', className: 'btn', 'aria-pressed': 'false', onclick: () => (audio ? stop() : start()) }, 'Start engine');
  const throttle = holdButton('Hold for throttle', () => { gas = true; }, () => { gas = false; });
  throttle.disabled = true;
  const pick = choice('Engine', KINDS.map((k) => k[1]), (i) => { kind = i; if (audio?.loop) build(); });
  el.append(pick.el, view.el, h('div', { className: 'bar' }, go, throttle));
  pick.start();
  whileVisible(el, (dt) => {
    if (!audio?.engine) return;
    step(state, gas ? 1 : 0, 0, dt);
    audio.engine.update(state.s, state.load, state.decel, audio.ac.currentTime);
    audio.analyser.getByteFrequencyData(bins);
    view.redraw();
  });
  new IntersectionObserver((e) => { if (audio && !e.at(-1).isIntersecting) stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => { if (document.hidden && audio) stop(); });
}
