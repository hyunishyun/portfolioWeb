// The sword of light of the toy soldier lab: a straight rod of light, as thick at its tip as at the hilt, that shoots out of the hilt and
// goes back into it. A swing leaves one smooth fan for a moment; what it cut stays glowing hot. One cut, one flash: never a flicker.
(function (root) {
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sub = (a, b) => a.map((v, i) => v - b[i]), dist = (a, b) => Math.hypot(...sub(a, b));
  const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  /// s between two flashes at least: no more than three a second, for people who react to flashing light. HILT: m from its end to where the light starts.
  const REST = .36, LIVES = 1.6, STILL = 1.2, HILT = .27, SIZE = 5;

  function Blade() {
    let hand = null, way = [0, 1, 0], tip = null, out = 0, want = 0, flash = 0, rest = 0, time = 0, moved = 0, away = 0, speed = 0, path = [], cuts = [], sparks = [], seed = 1;
    const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    /// How far out the light is: out fast with a soft stop, in evenly.
    const reach = () => smooth(out);
    return {
      get hand() { return hand; }, get way() { return way; }, get tip() { return tip; }, get flash() { return flash; }, get out() { return out; }, get speed() { return speed; },
      get busy() { return out > 0 || (hand !== null && !want) || path.length > 0 || cuts.length > 0 || sparks.length > 0; },
      /// It is held at 'at' (where the light starts) and points along 'to'.
      hold(at, to, cutting) { hand = at; way = to; if (!want) path = []; want = 1; moved = time; away = 0; path.push({ at, to, time, cutting }); if (path.length > 80) path.shift(); },
      drop() { want = 0; },
      clear() { path = []; cuts = []; sparks = []; flash = speed = 0; },
      /// It went through something from a to b, towards 'to': sparks fly from there and the place glows for a while.
      strike(S, a, b) {
        cuts.push({ a, b, time }); if (cuts.length > 40) cuts.shift(); if (rest <= 0) { flash = 1; rest = REST; }
        const go = sub(b, a), l = Math.hypot(...go) || 1; for (let i = Math.round(S.sparks * .28 + any()); i > 0 && sparks.length < 260; i--) { const v = .6 + 3.6 * any() * any(), r = () => any() - .5; sparks.push({ x: mix(a, b, any()), v: go.map((g, j) => g / l * v * 1.1 + r() * v * 1.5 + (j === 1 ? v * .5 : 0)), age: 0, life: .22 + .75 * any() * any(), wide: .0016 + .002 * any() }); }
      },
      step(S, dt) {
        time += dt; rest -= dt; if (want && time - moved > STILL) want = 0; out = Math.min(1, Math.max(0, out + (want ? dt / .2 : -dt / .28))); flash *= Math.exp(-dt / .12);
        // Put away: a moment after the light is in, the hand takes it out of the picture.
        if (hand && !want && !out) { away += dt; if (away > .35) hand = hand.map((v, j) => v - way[j] * (away - .35) * 9 * dt); if (away > 1.4) hand = null; }
        const last = path[path.length - 1], first = path.find(p => time - p.time < .06), now = last && first && last !== first ? dist(mix(last.at, sub(last.at, last.to.map(v => -v)), 1), sub(first.at, first.to.map(v => -v))) / Math.max(.016, time - first.time) : 0; speed += (now - speed) * (1 - Math.exp(-dt / .05));
        path = path.filter(p => time - p.time < S.smear + .02); cuts = cuts.filter(c => time - c.time < LIVES); if (hand) tip = hand.map((v, j) => v + way[j] * S.long * reach());
        for (const p of sparks) { p.age += dt; p.v[1] -= 9 * dt; for (let j = 0; j < 3; j++) { p.v[j] *= Math.exp(-1.4 * dt); p.x[j] += p.v[j] * dt; } if (p.x[1] < .004 && p.v[1] < 0) { p.x[1] = .004; p.v[1] *= -.35; } } sparks = sparks.filter(p => p.age < p.life);
      },
      /// The rod now: where it starts and ends, how thick (radius in m) and how bright, or null.
      rod(S) { return hand && out > .01 ? { a: hand, b: tip, r: S.thick / 2, light: S.blade * (1 + .5 * flash) * (.97 + .03 * Math.sin(time * 41) * Math.sin(time * 27)) } : null; },
      /// The lights for everything else: up to 'most' lines, each [ax, ay, az, how strong, bx, by, bz, 1 if it is the hot cut and not the blade].
      lamps(S, most) {
        const rod = this.rod(S), list = rod ? [[...rod.a, rod.light * reach(), ...rod.b, 0]] : [];
        for (let i = cuts.length - 1; i >= 0 && list.length < most; ) { let j = i; while (j > 0 && cuts[j - 1].time > cuts[i].time - .3) j--; const left = 1 - (time - cuts[i].time) / LIVES; list.push([...cuts[j].a, .11 * S.blade * left ** 3, ...cuts[i].b, 1]); i = j - 1; }
        return list;
      },
      /// The fan a swing leaves: triangles, 5 numbers a corner: place, how bright, how far along the blade. Then how many corners.
      fan(S, to) {
        let k = 0; const n = path.length; if (n < 2 || !(S.smear > 0) || out <= 0) return 0;
        const put = (p, t, light) => { for (let j = 0; j < 3; j++) to[k++] = p.at[j] + p.to[j] * S.long * reach() * t; to[k++] = light; to[k++] = t; }, light = p => { const old = (time - p.time) / S.smear; return old < 1 ? S.blade * (1 - old) ** 2.2 * Math.min(1, speed / 5) : 0; };
        // Places set down in one go share a time; even that out, or the fan has bands.
        let when = path.map(p => p.time); for (let m = 0; m < 6; m++) when = when.map((t, i) => (when[Math.max(0, i - 1)] + 2 * t + when[Math.min(n - 1, i + 1)]) / 4);
        // Between two places the hand turns: steps small enough for a round edge.
        const at = (i, t) => { const q = [Math.max(0, i - 1), i, i + 1, Math.min(n - 1, i + 2)].map(m => path[m]), c = k => q[1][k].map((_, j) => { const [a, b, d, e] = q.map(p => p[k][j]); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }); return { at: c('at'), to: c('to'), time: when[i] + (when[i + 1] - when[i]) * t }; };
        let a = at(0, 0), la = light(a); for (let i = 0; i < n - 1; i++) for (let m = 1; m <= 3; m++) { const b = at(i, m / 3), lb = light(b); if (la + lb > .002 && k + 30 <= to.length) { put(a, 0, la); put(a, 1, la); put(b, 0, lb); put(b, 0, lb); put(a, 1, la); put(b, 1, lb); } a = b; la = lb; }
        return k / SIZE;
      },
      /// The sparks: 8 numbers each: from, how thick, to, how hot.
      hot(to) { let k = 0; for (const p of sparks) { if (k + 8 > to.length) break; const old = p.age / p.life; for (let j = 0; j < 3; j++) to[k + j] = p.x[j]; to[k + 3] = p.wide * (1 - .6 * old); for (let j = 0; j < 3; j++) to[k + 4 + j] = p.x[j] - p.v[j] * .018; to[k + 7] = 1 - old; k += 8; } return k / 8; }
    };
  }

  /// The hilt, turned on a lathe: corners of 7 numbers (place, how it faces, which metal: 0 bright, 1 black), its light end at 0, the rest below.
  function hilt() {
    const R = [[-.27, 0, 1], [-.27, .013, 1], [-.262, .0165, 0], [-.248, .0165, 0], [-.246, .0145, 1], [-.24, .0145, 1]], ring = 9;
    for (let i = 0; i < ring; i++) { const y = -.236 + i * .0125; R.push([y, .0188, 1], [y + .0075, .0188, 1], [y + .0085, .0152, 0], [y + .0115, .0152, 0]); }
    R.push([-.118, .0178, 0], [-.075, .0178, 0], [-.073, .0155, 1], [-.066, .0155, 1], [-.064, .0195, 0], [-.05, .0195, 0], [-.036, .0145, 0], [-.022, .0145, 1], [-.016, .0205, 0], [-.002, .0215, 0], [0, .0205, 0], [0, .0135, 1], [-.012, .0115, 1]);
    const out = [], N = 28; for (let i = 0; i + 1 < R.length; i++) {
      const [ya, ra, m] = R[i], [yb, rb] = R[i + 1], l = Math.hypot(yb - ya, rb - ra) || 1, nr = (yb - ya) / l, ny = (ra - rb) / l;
      for (let s = 0; s < N; s++) for (const [t, q] of [[s, 0], [s + 1, 0], [s, 1], [s, 1], [s + 1, 0], [s + 1, 1]]) { const o = t / N * 2 * Math.PI, r = q ? rb : ra; out.push(Math.cos(o) * r, q ? yb : ya, Math.sin(o) * r, Math.cos(o) * nr, ny, Math.sin(o) * nr, m); }
    }
    return new Float32Array(out);
  }
  root.ToyBlade = { Blade, hilt, SIZE, REST, HILT };
})(globalThis);
