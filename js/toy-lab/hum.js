// The sound of the sword of light, made here from plain tones and noise: a low hum that rises and swells with the speed of the swing, a
// rush when it goes on and off, a crackle when it cuts. Silent until someone touches the page.
(function (root) {
  function Hum() {
    const Audio = root.AudioContext || root.webkitAudioContext; let c = null, all, body, tone, swish, breath, noise, was = false, on = true;
    function wake() {
      if (!Audio || !on) return; if (c) { if (c.state === 'suspended') c.resume(); return; }
      c = new Audio(); const press = c.createDynamicsCompressor(); all = c.createGain(); all.gain.value = .5; all.connect(press); press.connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      body = c.createGain(); body.gain.value = 0; tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 420; tone.Q.value = 1.2; tone.connect(body); body.connect(all);
      const beat = c.createGain(); beat.gain.value = .75; beat.connect(tone); const lfo = c.createOscillator(), deep = c.createGain(); lfo.frequency.value = 11; deep.gain.value = .18; lfo.connect(deep); deep.connect(beat.gain); lfo.start();
      body.notes = [[72, 'sawtooth', .3], [72.7, 'sawtooth', .3], [144.6, 'triangle', .28], [217, 'sine', .1]].map(([f, type, g]) => { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = f; v.gain.value = g; o.connect(v); v.connect(beat); o.start(); return [o, f]; });
      const s = c.createBufferSource(); s.buffer = noise; s.loop = true; swish = c.createBiquadFilter(); swish.type = 'bandpass'; swish.Q.value = 1.1; swish.frequency.value = 300; breath = c.createGain(); breath.gain.value = 0; s.connect(swish); swish.connect(breath); breath.connect(all); s.start();
    }
    /// A burst of noise through a filter that moves from one height to another.
    function rush(from, to, long, loud, type = 'bandpass') {
      const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; f.type = type; f.Q.value = 1.4; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + long); s.connect(f); f.connect(g); g.connect(all); s.start(t, Math.random()); s.stop(t + long);
    }
    const near = (p, v, t) => p.setTargetAtTime(v, c.currentTime, t), live = () => c && on && c.state === 'running';
    return {
      wake, get on() { return on; }, set on(v) { on = v; if (!v && c) c.suspend(); },
      /// Every frame: whether the blade is out, and how fast it moves in metres a second.
      set(out, speed) {
        if (!live()) { was = out; return; }
        if (out !== was) { was = out; out ? rush(240, 1900, .32, .5) : rush(1500, 160, .4, .35); }
        const v = Math.min(1, speed / 9); near(body.gain, out ? .34 + .5 * v : 0, out ? .05 : .09); near(tone.frequency, 380 + 1500 * v, .04); for (const [o, f] of body.notes) near(o.frequency, f * (1 + .42 * v), .05); near(breath.gain, out ? .55 * v * v : 0, .04); near(swish.frequency, 260 + 900 * v, .04);
      },
      cut() { if (!live()) return; rush(3200, 700, .34, .5, 'highpass'); rush(500, 110, .28, .9); },
      hush() { if (c) near(body.gain, 0, .05), near(breath.gain, 0, .05); }
    };
  }
  root.ToyHum = Hum;
})(globalThis);
