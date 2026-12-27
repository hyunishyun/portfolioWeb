// The sword of light of the toy soldier lab. Its light follows a film of glowing fibres in the dark: the core is white, colour is only in the
// haze round it; next to the core the light falls off fast, then hardly at all for a long way; it is there at once and fades slowly; what
// stands before it stays black. Unlike the film it never lights the whole view again and again: one cut, one flash.
(function (root) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fract = v => v - Math.floor(v), hash = (x, y = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + 9.3) * 43758.5453), smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  /// m from the hand to the tip; s between two flashes at least: no more than three a second, for people who react to flashing light.
  const LONG = 1.15, REST = .36, LIVES = 1.1, SIZE = 10, PLACES = 12, STRANDS = 5;

  function Blade() {
    let tip = null, hand = null, shine = 0, want = 0, flash = 0, rest = 0, time = 0, path = [], scars = [], cables = null, wires = null, full = 0, loading = false, side = [1, 0, 0], left = 0, power = 0;
    /// How far a wire is lit: they light one after the other round the knot, ever faster, and stay lit. Never all at once, so nothing flashes.
    const lit = (place, late = 0) => smooth((full - (.07 + .75 * Math.pow((place + late) / PLACES, .7))) * 14);
    const place = k => .8 - 6.2832 * (k + .5) / PLACES;
    /// A spot at some distance from the hand, in the direction of a place on the round.
    const spread = (k, far) => { const a = place(k); return hand.map((v, j) => v + (side[j] * Math.cos(a) + (j === 1 ? Math.sin(a) : 0)) * far); };
    return {
      LONG,
      get tip() { return tip; }, get hand() { return hand; }, get flash() { return flash; }, get light() { return shine; }, get full() { return full; }, get loading() { return loading; }, get busy() { return loading || left > .01 || shine > .004 || path.length > 0 || scars.length > 0; },
      /// It is held: where its tip and the hand are, and whether it cuts.
      hold(t, h, cuts) { tip = t; hand = h; if (want === 0 && shine < .05) path = []; want = 1; path.push({ tip: t, hand: h, at: time, cuts }); if (path.length > 90) path.shift(); },
      drop() { want = 0; loading = false; power = 0; },
      clear() { path = []; scars = []; flash = 0; full = left = power = want = shine = 0; loading = false; },
      /// The charge: held still, wires light up round it and their light goes into it. right: where the right of the picture is.
      load(t, h, right) { tip = t; hand = h; side = right; path = []; loading = true; full = 0; left = 1; },
      /// Lets go of the charge and says how far it came, 0 to 1.
      release() { loading = false; want = 1; return power = full; },
      /// The colour of the light now: a charge starts deeper, as the film does, and comes to the colour of the sword.
      edge(S) { const e = S.edge, t = loading || left > .3 ? smooth((full - .15) / .6) : 1, blue = e.b / (e.r + e.g + e.b); return { r: e.r * (.3 + .7 * t), g: e.g * (1 + (1.1 * blue - .4) * (1 - t)), b: e.b * (.75 + .25 * t) }; },
      /// It met something: a line of light stays there for a moment.
      strike(a, b) { scars.push({ a, b, at: time }); if (scars.length > 60) scars.shift(); if (rest <= 0) { flash = 1; rest = REST; } },
      step(S, dt) {
        time += dt; rest -= dt; if (loading) { full = Math.min(1, full + dt / Math.max(.2, S.charge)); want = .06 + .94 * full ** 2.4; } else left *= Math.exp(-dt / .1); shine += (want - shine) * (1 - Math.exp(-(want ? 30 : 5) * dt)); flash *= Math.exp(-dt / .13);
        path = path.filter(p => time - p.at < S.trail * 1.5 + .02); scars = scars.filter(s => time - s.at < LIVES);
      },
      /// The lights for everything else: up to 'most' lines, each [ax, ay, az, how strong, bx, by, bz, how soft in m].
      lamps(S, most) {
        const out = [];
        if (tip && shine > .004) out.push([...mix(hand, tip, .12), S.blade * shine * (1 + 1.2 * flash) * (.93 + .07 * Math.sin(time * 7)), ...tip, 0]);
        // The wires: a quarter of the round each.
        if (left > .01) for (let q = 0; q < 4; q++) { let on = 0; for (let k = 0; k < PLACES / 4; k++) on += lit(q * PLACES / 4 + k); if (on > .001) out.push([...hand, S.blade * left * on * .2, ...spread(q * PLACES / 4 + 1, .7), .22]); }
        // Cuts that follow each other are one line.
        for (let i = scars.length - 1; i >= 0 && out.length < most; ) { let j = i; while (j > 0 && scars[j - 1].at > scars[i].at - .25) j--; const left = 1 - (time - scars[i].at) / LIVES; out.push([...scars[j].a, S.blade * .5 * left * left, ...scars[i].b, 0]); i = j - 1; }
        return out;
      },
      /// Ribbons that turn to the eye. 10 numbers a corner: place, where the line goes, side and its width in m, light, how black (1: a cable).
      fill(S, out, cut = 1) {
        let k = 0;
        const put = (p, d, side, wide, light, black) => { out[k++] = p[0]; out[k++] = p[1]; out[k++] = p[2]; out[k++] = d[0]; out[k++] = d[1]; out[k++] = d[2]; out[k++] = side; out[k++] = wide; out[k++] = light; out[k++] = black; };
        const line = (n, at, wide, light, black = 0) => {
          let a = at(0), da = sub(at(1 / n), a), wa = wide(0), la = light(0);
          for (let i = 1; i <= n; i++) {
            if (k + 6 * SIZE > out.length) return;
            const t = i / n, b = at(t), db = sub(b, a), wb = wide(t), lb = light(t);
            if (la + lb > .002 || black) { put(a, da, -1, wa, la, black); put(a, da, 1, wa, la, black); put(b, db, -1, wb, lb, black); put(b, db, -1, wb, lb, black); put(a, da, 1, wa, la, black); put(b, db, 1, wb, lb, black); }
            a = b; da = db; wa = wb; la = lb;
          }
        };
        if (S.cables > 0) {
          cables ??= Array.from({ length: 60 }, (_, i) => { const r = n => hash(i, n), side = i % 2 ? 1 : -1, z = -.9 + 1.7 * r(1), x = side * (.55 + 1.5 * r(2)); return { from: [x + side * r(3) * .8, 3.6, z], to: [x * .92 + (r(4) - .5) * .7, r(5) < .5 ? 0 : .3 + 1.5 * r(6), z + (r(7) - .5) * .8], sag: [(r(8) - .5) * 1.1, -.4 * r(9), (r(10) - .5) * .5], wide: r(11) < .16 ? .03 : .004 + .007 * r(12), wave: r(13) * 9 }; });
          for (const c of cables.slice(0, Math.round(S.cables))) line(18, t => { const m = mix(c.from, c.to, t), s = Math.sin(t * Math.PI), w = Math.sin(t * 9 + c.wave) * .035 * t + Math.sin(time * .5 + c.wave) * .012 * t; return [m[0] + c.sag[0] * s + w, m[1] + c.sag[1] * s, m[2] + c.sag[2] * s + w * .6]; }, t => c.wide * Math.sqrt(1 - t * t * .98), () => 0, 1);
        }
        /// One wire: from far out in a bow to the hand, then round the blade upwards.
        const wire = w => {
          const e = spread(w.k + w.off, w.far), d = sub(tip, hand).map(v => v / LONG), out = cross(side, d), turn = t => { const q = w.turn + t * w.round, r = w.near * (1 - .5 * t), a = Math.cos(q) * r, b = Math.sin(q) * r, up = (w.from + t * (w.up - w.from) * (w.up > w.from ? 1 : 0)) * LONG; return hand.map((v, j) => v + d[j] * up + side[j] * a + out[j] * b); }, end = turn(0);
          e[0] += out[0] * w.deep; e[1] += w.bow * .3; e[2] += out[2] * w.deep; const mid = mix(e, end, .55).map((v, j) => v + (j === 1 ? -Math.abs(w.bow) : side[j] * w.bow + out[j] * w.deep * .4));
          return t => { if (t > .68) return turn((t - .68) / .32); const s = t / .68; return mix(mix(e, mid, s), mix(mid, end, s), s); };
        };
        if (tip && left > .02) {
          wires ??= Array.from({ length: PLACES * STRANDS }, (_, i) => { const r = n => hash(i + 300, n); return { k: Math.floor(i / STRANDS), off: r(1) - .5, late: .9 * r(2), far: 1.2 + 1.5 * r(3), deep: (r(4) - .35) * 1.1, bow: (r(5) - .5) * .8, turn: 6.28 * r(6), round: 5 + 7 * r(7), near: .03 + .06 * r(8), from: .32 * r(14) * r(15), up: .3 + .65 * r(9), wide: r(10) < .2 ? .013 : .003 + .004 * r(11), seed: r(12) * 40, own: r(13) }; });
          for (const w of wires) w.at = wire(w);
          for (const w of wires) line(22, w.at, t => w.wide * Math.sqrt(left * smooth(t * 3.5)), () => 0, 1);
        }
        const black = k / SIZE;
        if (tip && left > .02) {
          const draws = smooth((full - .84) / .16);
          for (const w of wires) {
            // First only the thin core, then the wide light. It lies in pieces, most of it near the hand, and they move inwards.
            const on = lit(w.k, w.late), over = smooth(on * 2.2), wide = smooth(on * 1.8 - .8), spots = smooth((full + .04) * 9) * (1 - on) * (w.own > .7 ? 1 : 0); if (on + spots < .002) continue;
            const gain = S.blade * left * (.5 + .5 * w.own) * (1 + .8 * draws);
            line(30, w.at, () => .0018 + (.003 + .004 * w.own) * wide, t => {
              const run = t * 7 + w.seed - time * (1 + 2.6 * full), n = Math.floor(run), f = smooth(run - n), piece = hash(n, w.seed) * (1 - f) + hash(n + 1, w.seed) * f, near = Math.max(0, 1 - Math.abs(t - .7) * 3.2);
              return gain * smooth((t - draws * .6) * 7 + .1) * (on * over * (1.2 + 3.5 * wide) * (.15 + 2.2 * piece ** 2.5) * (.5 + 1.6 * near) + spots * 3.5 * near * Math.max(0, piece - .55) * 2.2);
            });
          }
          // Where they meet.
          line(4, t => mix(hand, tip, -.03 + .1 * t), t => .006 + .022 * full * Math.sin(Math.PI * t), t => S.blade * left * 10 * full * Math.sin(Math.PI * t));
        }
        if (tip && shine > .004) {
          const along = sub(tip, hand), l = Math.hypot(...along) || 1, d = along.map(v => v / l), u = cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), ul = Math.hypot(...u) || 1, U = u.map(v => v / ul), V = cross(d, U), n = Math.round(S.threads), bright = S.blade * shine * (1 + flash);
          line(10, t => mix(hand, tip, t), t => .011 * smooth((1 - t) * 9) * smooth(t * 20) + .0015, t => 26 * bright * smooth((1 - t) * 14));
          // The fibres: all from the hand, a bundle that is widest in the middle; pieces of light run along each.
          for (let i = 0; i < n; i++) {
            const h = hash(i, 1), turn = 6.2832 * hash(i, 2), far = (.015 + .08 * h * h) * S.fray, run = 1.5 + 3 * hash(i, 3), end = .75 + .33 * hash(i, 4);
            line(20, t => { const s = t * end, q = turn + s * (2 + 3 * h) + time * (.6 + h), r = far * smooth(s * 4) * Math.sin(Math.PI * Math.min(1, s * .95 + .02)) * (1 + .5 * Math.sin(s * 11 + time * 5 + i)), a = Math.cos(q) * r, b = Math.sin(q) * r; return hand.map((v, j) => v + along[j] * s + U[j] * a + V[j] * b); },
              () => .0016 + .002 * h, t => bright * (1 + 13 * Math.pow(Math.max(0, Math.sin(6.2832 * (t * 1.3 - time * run + h))), 5)) * smooth((1 - t) * 6));
          }
          // Its way through the air: the same fibres drawn out into curves, each fades in its own time.
          const m = path.length; if (m > 2 && S.trail > 0) for (let i = 0; i < Math.round(n * 2 * (1 + power)); i++) {
            const h = hash(i, 7), s = .3 + .7 * Math.sqrt(hash(i, 8)), life = S.trail * (.45 + 1.05 * h), from = path.findIndex(p => time - p.at < life); if (from < 0 || m - from < 3) continue;
            const count = m - 1 - from, off = .14 * S.fray * (hash(i, 9) - .5);
            line(Math.min(40, count * 2), t => { const f = from + t * count, a = Math.max(from, Math.min(m - 2, Math.floor(f))), p = path[a], q = path[a + 1], w = f - a, H = mix(p.hand, q.hand, w), T = mix(p.tip, q.tip, w), b = off * (1 - t) * (1 + Math.sin(t * 7 + i)); return H.map((v, j) => v + (T[j] - v) * s + V[j] * b); },
              t => .0012 + .006 * h * h * t, t => { const f = Math.min(m - 1, from + Math.round(t * count)), old = (time - path[f].at) / life, fast = path[f].cuts ? 1 : .35; return S.blade * (1 + power) * Math.max(shine, .3) * fast * (1 + 14 * h * h) * Math.max(0, 1 - old) ** 1.6; });
          }
        }
        for (const s of scars) { const old = (time - s.at) / LIVES, g = S.blade * 20 * (1 - old) ** 3; line(2, t => mix(s.a, s.b, t), () => .003 + .004 * (1 - old), () => g); }
        return { n: k / SIZE, black };
      }
    };
  }
  root.ToyBlade = { Blade, SIZE, REST, LONG };
})(globalThis);
