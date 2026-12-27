// The sword of light of the toy soldier lab. Its light follows a film of glowing fibres in the dark: the core is white, colour is only in the
// haze round it; next to the core the light falls off fast, then hardly at all for a long way; it is there at once and fades slowly; what
// stands before it stays black. Unlike the film it never lights the whole view again and again: one cut, one flash.
(function (root) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fract = v => v - Math.floor(v), hash = (x, y = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + 9.3) * 43758.5453), smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  /// m from the hand to the tip; s between two flashes at least: no more than three a second, for people who react to flashing light.
  const LONG = 1.15, REST = .36, LIVES = 1.1, SIZE = 9, DROPS = 110, STILL = .15;

  function Blade() {
    let tip = null, hand = null, shine = 0, want = 0, flash = 0, rest = 0, time = 0, path = [], scars = [], spray = [], beat = 0, moved = 0, full = 0, loading = false, side = [1, 0, 0], left = 0, power = 0;
    return {
      LONG,
      get tip() { return tip; }, get hand() { return hand; }, get flash() { return flash; }, get light() { return shine; }, get full() { return full; }, get loading() { return loading; }, get busy() { return loading || spray.length > 0 || left > .01 || shine > .004 || path.length > 0 || scars.length > 0; },
      /// It is held: where its tip and the hand are, and whether it cuts.
      hold(t, h, cuts) { tip = t; hand = h; if (want === 0 && shine < .05) path = []; want = 1; moved = time; path.push({ tip: t, hand: h, at: time, cuts }); if (path.length > 90) path.shift(); },
      drop() { want = 0; loading = false; power = 0; },
      clear() { path = []; scars = []; spray = []; flash = beat = 0; full = left = power = want = shine = 0; loading = false; },
      /// The charge: held still, black liquid climbs up it, splashes out and is drawn in again. right: where the right of the picture is.
      load(t, h, right) { tip = t; hand = h; side = right; path = []; loading = true; full = 0; left = 1; },
      /// Lets go of the charge and says how far it came, 0 to 1.
      release() {
        loading = false; want = 1; moved = time; power = full; const d = sub(tip, hand).map(v => v / LONG), out = cross(side, d);
        // What clung to the blade flies off.
        spray = Array.from({ length: Math.round(DROPS * full) }, (_, i) => { const r = n => hash(i + 900, n), a = 6.2832 * r(1), f = (.6 + 3.4 * r(2) * r(3)) * (.4 + .6 * full), s = LONG * r(4) * full; return { x: hand.map((v, j) => v + d[j] * s), v: hand.map((_, j) => (side[j] * Math.cos(a) + out[j] * Math.sin(a) * .6 + d[j] * (r(5) - .3)) * f - side[j] * 1.2), r: .008 + .034 * r(6) ** 3, age: 0, life: .5 + .8 * r(7) }; });
        return power;
      },
      /// The colour of the light now: a charge starts deeper, as the film does, and comes to the colour of the sword.
      edge(S) { const e = S.edge, t = loading || left > .3 ? smooth((full - .15) / .6) : 1, blue = e.b / (e.r + e.g + e.b); return { r: e.r * (.3 + .7 * t), g: e.g * (1 + (1.1 * blue - .4) * (1 - t)), b: e.b * (.75 + .25 * t) }; },
      /// It met something: a line of light stays there for a moment.
      strike(a, b) { scars.push({ a, b, at: time }); if (scars.length > 60) scars.shift(); if (rest <= 0) { flash = 1; rest = REST; } },
      step(S, dt) {
        time += dt; rest -= dt; beat += dt * (.8 + 1.1 * full); if (loading) { full = Math.min(1, full + dt / Math.max(.2, S.charge)); want = .06 + .94 * full ** 2.4; } else if (time - moved > STILL) want = 0; if (!loading) left *= Math.exp(-dt / .1); shine += (want - shine) * (1 - Math.exp(-(want ? 30 : 5) * dt)); flash *= Math.exp(-dt / .13);
        for (const p of spray) { p.age += dt; p.v[1] -= 6 * dt; for (let j = 0; j < 3; j++) { p.v[j] *= Math.exp(-1.2 * dt); p.x[j] += p.v[j] * dt; } if (p.x[1] < p.r && p.v[1] < 0) { p.x[1] = p.r; p.v = [0, 0, 0]; } } spray = spray.filter(p => p.age < p.life);
        path = path.filter(p => time - p.at < S.trail * 1.5 + .02); scars = scars.filter(s => time - s.at < LIVES);
      },
      /// The lights for everything else: up to 'most' lines, each [ax, ay, az, how strong, bx, by, bz, how soft in m].
      lamps(S, most) {
        const out = [];
        if (tip && shine > .004) out.push([...mix(hand, tip, .12), S.blade * shine * (1 + 1.2 * flash) * (.93 + .07 * Math.sin(time * 7)), ...tip, 0]);
        // What shines out between the liquid.
        if (left > .01) out.push([...hand, S.blade * left * (.12 + 2.1 * full ** 1.5), ...mix(hand, tip, .8), .2]);
        // Cuts that follow each other are one line.
        for (let i = scars.length - 1; i >= 0 && out.length < most; ) { let j = i; while (j > 0 && scars[j - 1].at > scars[i].at - .25) j--; const left = 1 - (time - scars[i].at) / LIVES; out.push([...scars[j].a, S.blade * .5 * left * left, ...scars[i].b, 0]); i = j - 1; }
        return out;
      },
      /// Ribbons of light that turn to the eye, how many corners. 9 numbers a corner: place, where the line goes, side and its width in m, light.
      fill(S, out) {
        let k = 0;
        const put = (p, d, side, wide, light) => { out[k++] = p[0]; out[k++] = p[1]; out[k++] = p[2]; out[k++] = d[0]; out[k++] = d[1]; out[k++] = d[2]; out[k++] = side; out[k++] = wide; out[k++] = light; };
        const line = (n, at, wide, light) => {
          let a = at(0), da = sub(at(1 / n), a), wa = wide(0), la = light(0);
          for (let i = 1; i <= n; i++) {
            if (k + 6 * SIZE > out.length) return;
            const t = i / n, b = at(t), db = sub(b, a), wb = wide(t), lb = light(t);
            if (la + lb > .002) { put(a, da, -1, wa, la); put(a, da, 1, wa, la); put(b, db, -1, wb, lb); put(b, db, -1, wb, lb); put(a, da, 1, wa, la); put(b, db, 1, wb, lb); }
            a = b; da = db; wa = wb; la = lb;
          }
        };
        if (tip && shine > .004) {
          const along = sub(tip, hand), l = Math.hypot(...along) || 1, d = along.map(v => v / l), u = cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), ul = Math.hypot(...u) || 1, U = u.map(v => v / ul), V = cross(d, U), n = Math.round(S.threads), calm = 1 - left, bright = S.blade * shine * (1 + flash);
          line(36, t => mix(hand, tip, t), () => .01, t => 26 * bright * smooth((1 - t) * 4) ** 2 * smooth(t * 8));
          // The fibres: all from the hand, a bundle that is widest in the middle; pieces of light run along each.
          for (let i = 0; i < n; i++) {
            const h = hash(i, 1), turn = 6.2832 * hash(i, 2), far = (.015 + .08 * h * h) * S.fray, run = 1.5 + 3 * hash(i, 3), end = .75 + .33 * hash(i, 4);
            line(20, t => { const s = t * end, q = turn + s * (2 + 3 * h) + time * (.6 + h), r = far * smooth(s * 4) * Math.sin(Math.PI * Math.min(1, s * .95 + .02)) * (1 + .5 * Math.sin(s * 11 + time * 5 + i)), a = Math.cos(q) * r, b = Math.sin(q) * r; return hand.map((v, j) => v + along[j] * s + U[j] * a + V[j] * b); },
              () => .0016 + .002 * h, t => calm * bright * (1 + 13 * Math.pow(Math.max(0, Math.sin(6.2832 * (t * 1.3 - time * run + h))), 5)) * smooth((1 - t) * 6));
          }
          // Its way through the air: the same fibres drawn out into curves, each fades in its own time.
          const m = path.length; if (m > 2 && S.trail > 0) for (let i = 0; i < Math.round(n * 2 * (1 + power)); i++) {
            const h = hash(i, 7), s = .3 + .7 * Math.sqrt(hash(i, 8)), life = S.trail * (.45 + 1.05 * h), from = path.findIndex(p => time - p.at < life); if (from < 0 || m - from < 3) continue;
            const count = m - 1 - from, off = .14 * S.fray * (hash(i, 9) - .5);
            line(Math.min(40, count * 2), t => { const f = from + t * count, a = Math.max(from, Math.min(m - 2, Math.floor(f))), p = path[a], q = path[a + 1], w = f - a, H = mix(p.hand, q.hand, w), T = mix(p.tip, q.tip, w), b = off * (1 - t) * (1 + Math.sin(t * 7 + i)); return H.map((v, j) => v + (T[j] - v) * s + V[j] * b); },
              t => .0012 + .006 * h * h * t * t, t => { const f = Math.min(m - 1, from + Math.round(t * count)), old = (time - path[f].at) / life, fast = path[f].cuts ? 1 : .35; return S.blade * (1 + power) * fast * (1 + 14 * h * h) * Math.exp(-5 * old) * Math.max(0, 1 - old); });
          }
        }
        for (const s of scars) { const old = (time - s.at) / LIVES, g = S.blade * 20 * Math.exp(-6 * old) * (1 - old); line(2, t => mix(s.a, s.b, t), () => .003 + .004 * (1 - old), () => g); }
        return k / SIZE;
      },
      /// The black liquid of the charge: 10 numbers a piece, from (place, radius) to (place, radius), how much light runs in it, 0. Pieces that
      /// touch run together (stage.js). It climbs up the blade; arms shoot out, stretch thin, throw drops, and all is drawn in again.
      goo(S, out) {
        let k = 0;
        const piece = (a, ra, b, rb, light = 0) => { if (k + 10 > out.length || ra + rb < .0008) return; out[k++] = a[0]; out[k++] = a[1]; out[k++] = a[2]; out[k++] = ra; out[k++] = b[0]; out[k++] = b[1]; out[k++] = b[2]; out[k++] = rb; out[k++] = light; out[k++] = 0; };
        const strand = (n, at, wide, light) => { let a = at(0), ra = wide(0); for (let i = 1; i <= n; i++) { const t = i / n, b = at(t), rb = wide(t); piece(a, ra, b, rb, light ? light(t) : 0); a = b; ra = rb; } };
        for (const p of spray) { const r = p.r * Math.sqrt(1 - p.age / p.life); piece(p.x, r, p.x.map((v, j) => v - p.v[j] * .05), r * .3); }
        if (!tip || left < .02 || !(S.goo > 0)) return k / 10;
        const d = sub(tip, hand).map(v => v / LONG), away = cross(side, d), on = s => hand.map((v, j) => v + d[j] * s * LONG), level = smooth(full * 1.25 + .12), body = Math.sqrt(left);
        // Round the blade, with gaps for its light: thick below, a lip that creeps upwards.
        for (let i = 0; i < 5; i++) {
          const h = hash(i, 50), top = level * (.75 + .25 * hash(i, 51));
          strand(22, t => { const s = -.03 + t * top, q = i * 1.257 + s * (7 + 3 * h) + Math.sin(beat * 2.1 + s * 9 + i) * .5, r = .026 + .018 * Math.sin(s * 23 - beat * 7 + i * 2); return on(s).map((v, j) => v + side[j] * Math.cos(q) * r + away[j] * Math.sin(q) * r); },
            t => body * (.015 + .03 * (1 - t) ** 4 + .02 * Math.max(0, Math.sin(t * top * 19 - beat * 6 + i * 1.7)) ** 3) * Math.min(1, (1 - t) * 9 + .25), t => full * Math.max(0, Math.sin(t * 8 - beat * 8 + i * 2.4)) ** 5);
        }
        const N = Math.round(S.goo);
        for (let i = 0; i < N; i++) {
          const gate = smooth((full * 1.15 + .12 - i / N) * 7); if (gate < .02) continue;
          const T = .5 + .75 * hash(i, 60), c = beat / T + hash(i, 61), n = Math.floor(c), u = c - n, h = m => hash(i * 7 + n * 131, m);
          // Out at once, held for a moment, slowly back.
          const e = u < .2 ? 1 - (1 - u / .2) ** 3 : 1 - smooth((u - .5) / .5), far = (.2 + 1.05 * h(1) * h(2)) * (.5 + .5 * full) * gate, s0 = Math.min(level, h(3)) * .96, root = on(s0), turn = 6.2832 * h(4), depth = (h(5) - .6) * .9;
          const go = [0, 1, 2].map(j => side[j] * Math.cos(turn) + d[j] * Math.sin(turn) * .75 + away[j] * depth), wave = 5 + 5 * h(6), thin = (.006 + .016 * h(7) ** 2) / (.55 + 1.1 * e * far), knob = .01 + .032 * h(8) ** 2;
          const at = (s, e) => { const l = far * e * s, w = Math.sin(s * wave - beat * 6 + 6 * h(9)) * .09 * far * s * e; return root.map((v, j) => v + go[j] * l + d[j] * Math.cos(turn) * w - side[j] * Math.sin(turn) * w - (j === 1 ? .3 * l * s : 0)); };
          const r = s => body * gate * Math.min(1, e * 4 + .15) * (.055 * (1 - s) ** 4 + thin * (1 + .35 * Math.sin(s * 17 + 9 * h(10))) + knob * Math.exp(-(((s - 1) / .1) ** 2)));
          strand(14, s => at(s, e), r, s => full * .6 * (1 - s) ** 2 * Math.max(0, Math.sin(s * 6 + beat * 9 + 6 * h(11))) ** 10);
          if (h(12) > .45 && e > .15) { const f = .35 + .35 * h(13), from = at(f, e), l = far * e * (.25 + .35 * h(14)), b = turn + (h(15) > .5 ? 1 : -1) * (.5 + .7 * h(16)); strand(7, s => from.map((v, j) => v + (side[j] * Math.cos(b) + d[j] * Math.sin(b) * .8 + away[j] * depth) * l * s - (j === 1 ? .25 * l * s * s : 0)), s => body * gate * (thin * (1.3 - .7 * s) + .5 * knob * Math.exp(-(((s - 1) / .14) ** 2)))); }
          // The drops it throws go on, slow down, and are drawn back into the blade.
          if (u > .12) for (let m = 0; m < 4; m++) {
            const g = q => hash(i * 31 + n * 57 + m * 7, q), t = (u - .12) * T, from = at(1, 1), v = (.35 + 1.1 * g(1)) * (.5 + far), back = smooth((u - .5 - .1 * g(2)) / .38), spot = t => { const l = v * (1 - Math.exp(-5 * t)) / 1.6, p = from.map((x, j) => x + (go[j] + (g(3 + j) - .5) * 1.1) * l - (j === 1 ? 1.1 * t * t : 0)); return mix(p, on(level * g(7)), back * back); }, a = spot(t), size = body * gate * (.005 + .022 * g(8) ** 4) * smooth((1 - u) * 9);
            piece(a, size, spot(Math.max(0, t - .025)), size * .5);
          }
        }
        return k / 10;
      }
    };
  }
  root.ToyBlade = { Blade, SIZE, REST, LONG };
})(globalThis);
