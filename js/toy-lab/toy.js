// The toy soldier's points of light, as in the game (ToyDots.cs, ToyDots.shader, ToyLight.hlsl of Breakable), worked out here on the
// processor: every point has its own place and speed. Metres and seconds; x right, y up, z the way the soldier faces (left-handed).
(function (root) {
  const POSES = ['rifle', 'kneel', 'grenade', 'tree', 'warrior', 'headstand'], HOLES = 12;
  const rgb = (r, g, b) => ({ r, g, b });
  /// The look of the game.
  const defaults = () => ({
    power: .45, loose: .7, room: 1.5, stagger: .3,                                                   // how much of it all
    melt: .20, run: 1.6, drip: .38, wave: 1, rim: .035, heat: 1, warm: rgb(.62, .42, 1), points: 1500, // the melted part
    wait: .27, slip: .09, flow: 1, sway: .07, hang: 1, strands: 38,                                  // running down
    core: .075, pop: 4.5, burst: 3.2, back: .45, side: 3.5, lift: 1, mess: 1,                        // the bursts
    fall: 10, drag: 1.9, swirl: 4, bounce: .45, life: 1, stir: .5,                                   // in the air
    size: 1, halftone: .7, streak: .032, longest: .55, light: 1, split: 1, glow: .45,                // a point
    deep: rgb(.05, .035, .16), mid: rgb(.33, .24, .82), high: rgb(1, .86, 1), paint: rgb(.004, .205, .055), // colours
    hue: 0, colour: 1, own: 0, vary: 0,
    hits: 4, crack: 16, blow: 9, open: 1, sort: 11, again: 3                                         // breaking whole
  });
  const fract = v => v - Math.floor(v), hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

  /// The colours as they are drawn: the points can take on the plastic's own, then all are turned round the colour wheel and made paler or stronger.
  function colours(S) {
    const a = S.hue * Math.PI / 180, c = Math.cos(a), s = Math.sin(a) / Math.sqrt(3), k = (1 - c) / 3, out = {};
    const from = { deep: [.35, 0], mid: [1.7, .01], high: [2.6, .3] };
    for (const n in from) {
      const p = ['r', 'g', 'b'].map(x => S[n][x] * (1 - S.own) + (S.paint[x] * from[n][0] + from[n][1]) * S.own), t = p.map((v, i) => v * (c + k) + p[(i + 1) % 3] * (k - s) + p[(i + 2) % 3] * (k + s)), grey = t[0] * .3 + t[1] * .59 + t[2] * .11;
      out[n] = t.map(v => Math.max(0, grey + (v - grey) * S.colour));
    }
    return out;
  }

  /// A file of media/breakable/toy-lab: points, triangles, places, places in the picture of the folds, corners, normals.
  function read(buffer) {
    const [p, t] = new Int32Array(buffer, 0, 2), at = Float32Array.from(new Int16Array(buffer, 8, p * 3), v => v / 8192), n = new Float32Array(p * 3);
    const uv = new Uint16Array(buffer, 8 + p * 6, p * 2), tris = new Uint16Array(buffer, 8 + p * 10, t * 3), raw = new Int8Array(buffer, 8 + p * 10 + t * 6, p * 3);
    for (let i = 0; i < p * 3; i += 3) { const l = Math.hypot(raw[i], raw[i + 1], raw[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] = raw[i + k] / l; }
    let top = 0; for (let i = 1; i < at.length; i += 3) top = Math.max(top, at[i]);
    return { at, n, uv, tris, top };
  }

  /// How light the picture of the figure is where its skin looks this way.
  const KEY = norm([-.55, .6, .6]), FILL = norm([.9, .1, .35]);
  function tone(x, y, z) {
    z = Math.abs(z);
    const k = Math.max(0, x * KEY[0] + y * KEY[1] + z * KEY[2]), f = Math.max(0, x * FILL[0] + y * FILL[1] + z * FILL[2]);
    return Math.min(1, .03 + .95 * k ** 1.6 + .16 * f);
  }

  /// Points in the shifted rows of a halftone picture, at most 'most': the finest rows that fit. near(x, y, z): is it wanted there?
  function rows(shape, most, finest, near, reach) {
    const { at, n, tris } = shape, use = [];
    for (let t = 0; t < tris.length; t += 3) {
      if (reach) { // {at, r}: only what comes near
        let out = false;
        for (let k = 0; k < 3 && !out; k++) { const a = at[tris[t] * 3 + k], b = at[tris[t + 1] * 3 + k], c = at[tris[t + 2] * 3 + k]; out = Math.max(a, b, c) < reach.at[k] - reach.r || Math.min(a, b, c) > reach.at[k] + reach.r; }
        if (out) continue;
      }
      use.push(t);
    }
    for (let pitch = finest; ; pitch *= 1.06) {
      const out = [], high = pitch * .8660254; let full = false;
      for (const t of use) {
        const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3;
        const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], wx = at[c] - at[a], wy = at[c + 1] - at[a + 1], wz = at[c + 2] - at[a + 2];
        const fx = Math.abs(uy * wz - uz * wy), fy = Math.abs(uz * wx - ux * wz), fz = Math.abs(ux * wy - uy * wx);
        // Every triangle takes the rows of the side it looks to most.
        const [h, v] = fz >= fx && fz >= fy ? [0, 1] : fx >= fy ? [2, 1] : [0, 2];
        const ax = at[a + h], ay = at[a + v], bx = at[b + h] - ax, by = at[b + v] - ay, cx = at[c + h] - ax, cy = at[c + v] - ay, area = bx * cy - by * cx;
        if (Math.abs(area) < 1e-9) continue;
        const x0 = ax + Math.min(0, bx, cx), x1 = ax + Math.max(0, bx, cx), y0 = ay + Math.min(0, by, cy), y1 = ay + Math.max(0, by, cy);
        for (let row = Math.ceil(y0 / high); row * high <= y1; row++) {
          const shift = row & 1 ? .5 : 0, py = row * high - ay;
          for (let i = Math.ceil(x0 / pitch - shift); (i + shift) * pitch <= x1; i++) {
            const px = (i + shift) * pitch - ax, u = (px * cy - py * cx) / area, w = (bx * py - by * px) / area, o = 1 - u - w;
            if (u < 0 || w < 0 || o <= 0) continue;
            const x = at[a] * o + at[b] * u + at[c] * w, y = at[a + 1] * o + at[b + 1] * u + at[c + 1] * w, z = at[a + 2] * o + at[b + 2] * u + at[c + 2] * w;
            if (near && !near(x, y, z)) continue;
            let nx = n[a] * o + n[b] * u + n[c] * w, ny = n[a + 1] * o + n[b + 1] * u + n[c + 1] * w, nz = n[a + 2] * o + n[b + 2] * u + n[c + 2] * w; const l = Math.hypot(nx, ny, nz) || 1;
            out.push(x, y, z, nx / l, ny / l, nz / l);
          }
        }
        if (out.length > most * 6) { full = true; break; }
      }
      if (!full) return { list: out, pitch };
    }
  }

  /// How far a spot is from the middle of a hole, in the hole's own measure (a drop: round above, drawn out below), and how far it
  /// is outside of the part that melts.
  function drop(h, x, y, z) {
    const wave = h.wave * (.025 * Math.sin(x * 31 + y * 11) + .02 * Math.sin(y * 27 - z * 19 + 2)) * Math.min(1, h.melt / .2);
    const dx = x - h.at[0], dz = z - h.at[2]; let dy = y - h.at[1]; dy *= dy < 0 ? 1 - h.drip : 1.15;
    const d = Math.hypot(dx, dy, dz); return { d, out: d - h.melt - wave };
  }

  /// One soldier, what was shot out of it, and its points of light.
  function Toy(shape) {
    let holes = [], whole = null, groups = [], time = 0, seed = 1;
    const melted = (x, y, z, all) => holes.some(h => { const q = drop(h, x, y, z); return q.out < 0 && (all || q.d <= h.age * h.run); });

    /// Points at rest become a group that moves by itself.
    function group(list, S, pitch, from) {
      const n = list.length / 6, g = { n, from, rest: new Float32Array(n * 3), nor: new Float32Array(n * 3), x: new Float32Array(n * 3), v: new Float32Array(n * 3), off: new Float32Array(n).fill(-1), lit: new Float32Array(n), tone: new Float32Array(n), h: new Float32Array(n * 3), when: new Float32Array(n), strand: new Float32Array(n), last: new Float32Array(n), pitch, live: n };
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { g.rest[i * 3 + k] = g.x[i * 3 + k] = list[i * 6 + k]; g.nor[i * 3 + k] = list[i * 6 + 3 + k]; }
        const [x, y, z] = [list[i * 6], list[i * 6 + 1], list[i * 6 + 2]];
        g.tone[i] = tone(list[i * 6 + 3], list[i * 6 + 4], list[i * 6 + 5]);
        g.h[i * 3] = hash(x * 3.7 + seed, z, y); g.h[i * 3 + 1] = hash(x + 1.7, y + 1.7 + seed, z + 1.7); g.h[i * 3 + 2] = hash(z + 3.1, x + 3.1, y + 3.1 + seed);
      }
      seed = (seed + .618) % 7;
      return g;
    }

    /// A bullet: 'at' on the skin, 'way' it flies, 'sort' the side it throws the picture to. True: that one broke it.
    function shoot(S, at, way, sort) {
      if (whole) return false;
      if (holes.length + 1 >= Math.min(S.hits, HOLES + 1)) { shatter(S, at, way, sort); return true; }
      const h = { at, way, sort, age: 0, melt: S.melt, run: S.run, drip: S.drip, wave: S.wave }, r = S.melt * 1.25 + .02;
      const made = rows(shape, S.points, .0045, (x, y, z) => drop(h, x, y, z).out < 0 && !melted(x, y, z, true), { at, r: r / Math.max(.2, 1 - S.drip) });
      const g = group(made.list, S, made.pitch, h);
      for (let i = 0; i < g.n; i++) {
        const x = g.rest[i * 3], y = g.rest[i * 3 + 1], z = g.rest[i * 3 + 2];
        g.when[i] = drop(h, x, y, z).d / h.run;
        // It runs down in strands, as thick paint does: those of one strand start together and run alike.
        g.strand[i] = hash(Math.floor(x * S.strands + Math.sin(y * 9) * .9), Math.floor(z * 12), holes.length * 7 + 2);
      }
      holes.push(h); groups.push(g);
      return false;
    }

    /// All of it breaks, from where it was struck.
    function shatter(S, at, way, sort) {
      if (whole) return;
      whole = { at, way, sort, age: 0, run: S.crack };
      const made = rows(shape, 4608, .021, (x, y, z) => !melted(x, y, z, true)), g = group(made.list, S, made.pitch, whole);
      for (let i = 0; i < g.n; i++) g.when[i] = Math.hypot(g.rest[i * 3] - at[0], g.rest[i * 3 + 1] - at[1], g.rest[i * 3 + 2] - at[2]) / S.crack;
      g.all = true; groups.push(g);
    }

    /// wind: {from, way, push}: the pointer's line and how fast it moves.
    function step(S, dt, wind) {
      time += dt;
      for (const h of holes) h.age += dt;
      if (whole) whole.age += dt;
      const calm = Math.exp(-S.drag * dt), tick = Math.floor(time * 9);
      for (const g of groups) {
        if (!g.live) continue;
        const from = g.from, { rest, nor, x, v, off, lit, h } = g; let live = 0;
        for (let i = 0; i < g.n; i++) {
          const a = i * 3, b = a + 1, c = a + 2, h1 = h[a], h2 = h[b], h3 = h[c], light = g.tone[i], since = from.age - g.when[i];
          if (off[i] > 2.3 * S.life) continue;
          live++;
          const warm = g.all ? from.age * 1.5 - g.when[i] > 0 : since >= 0;
          if (!warm) continue;
          if (lit[i] <= 0) { const k = g.all ? .5 + .9 * h2 : .2; v[a] += nor[a] * k; v[b] += nor[b] * k; v[c] += nor[c] * k; }
          lit[i] = Math.min(1, lit[i] + dt * 14);
          const ox = (h1 - .5) * S.mess, oy = (h2 - .5) * S.mess, oz = (h3 - .5) * S.mess;
          if (off[i] < 0) {
            const rx = rest[a] - from.at[0], ry = rest[b] - from.at[1], rz = rest[c] - from.at[2], far = Math.hypot(rx, ry, rz);
            if (g.all) {
              if (since > 0) {
                // It breaks off by itself, with a share of the blow of its own. The lighter the point, the faster it runs out along its row.
                const stay = fract(h2 * 7.3 + h1 * 3.1) >= S.loose, P = stay ? .06 : S.power, blow = P * S.blow * (.15 + .75 * h1 * h1), out = P * S.open * (.6 + 2.2 * h2) / (far + .2), row = P * Math.min(1, S.sort) * (1 + S.sort * light * light * (.4 + .6 * h3));
                v[a] += from.way[0] * blow + rx * out + ox * 1.6 * P + from.sort[0] * row; v[b] += from.way[1] * blow + ry * out + oy * 1.6 * P + from.sort[1] * row; v[c] += from.way[2] * blow + rz * out + oz * 1.6 * P + from.sort[2] * row;
                off[i] = 0;
              }
            } else {
              const s = g.strand[i], slow = S.wait * (.19 + .81 * hash(s, 3, 1)), last = slow + S.hang * (.25 + .55 * hash(s, 5, 2) + S.stagger * h2), core = far < S.core;
              if ((core || since > last) && fract(h2 * 7.3 + h1 * 3.1) >= S.loose) {
                // This one does not burst: it lets go and drops.
                v[a] = v[a] * .5 + ox * .25; v[b] *= .7; v[c] = v[c] * .5 + oz * .25 - from.way[2] * .12;
                off[i] = 0;
              } else if (core || since > last) {
                // The middle bursts under the bullet, a strand when it has run out: each point its own way, mostly back towards the shot.
                let wx = ox + nor[a] * .35 - from.way[0] * S.back, wy = oy + nor[b] * .35 - from.way[1] * S.back, wz = oz + nor[c] * .35 - from.way[2] * S.back;
                const k = S.power * (1.6 * Math.min(1, S.burst) + (core ? S.pop : S.burst) * h1) / (Math.hypot(wx, wy, wz) || 1), row = S.power * S.side * light * h3;
                v[a] = v[a] * .4 + wx * k + from.sort[0] * row; v[b] = v[b] * .4 + wy * k + from.sort[1] * row + S.power * S.lift * (.9 + 1.6 * h3); v[c] = v[c] * .4 + wz * k + from.sort[2] * row;
                off[i] = 0;
              } else if (since < slow) {
                // Not yet: a bad picture, its rows slip sideways and spring back.
                const slip = (hash(Math.floor(rest[b] * 40), tick, 2) - .5) * S.slip;
                v[a] += ((rest[a] + nor[a] * .015 + slip - x[a]) * 500 - v[a] * 22) * dt; v[b] += ((rest[b] + nor[b] * .015 - x[b]) * 500 - v[b] * 22) * dt; v[c] += ((rest[c] + nor[c] * .015 - x[c]) * 500 - v[c] * 22) * dt;
              } else {
                // Slowly over the skin towards the shot, so that the strands stay before the plastic below them.
                const k = 1 - Math.exp(-14 * dt), down = -(.35 + 1.5 * s) * S.flow * Math.min(1, (since - slow) * 3.5) * (.8 + .4 * h1);
                v[a] += (Math.sin(x[b] * 13 + s * 40) * S.sway - from.way[0] * .16 - v[a]) * k; v[b] += (down - from.way[1] * .16 - v[b]) * k; v[c] += (-from.way[2] * .16 - v[c]) * k;
              }
            }
          } else {
            off[i] += dt;
            if (wind && off[i] > .05) {
              // The pointer goes through the loose points and takes them along.
              const px = x[a] - wind.from[0], py = x[b] - wind.from[1], pz = x[c] - wind.from[2], t = px * wind.way[0] + py * wind.way[1] + pz * wind.way[2];
              const qx = px - wind.way[0] * t, qy = py - wind.way[1] * t, qz = pz - wind.way[2] * t, q = Math.hypot(qx, qy, qz), near = Math.min(1, Math.max(0, 1 - q / .45) * 30 * dt);
              if (near > 0) { const k = 2.5 * wind.speed / (wind.speed + 2) / (q + .1); v[a] += (wind.push[0] + qx * k - v[a]) * near; v[b] += (wind.push[1] + qy * k - v[b]) * near; v[c] += (wind.push[2] + qz * k - v[c]) * near; }
            }
          }
          if (off[i] >= 0) {
            // First it runs out flat, as a line of the picture; then it is a small thing that falls.
            v[b] -= S.fall * smooth(.12, .5, off[i]) * dt;
            const w = S.swirl * dt, X = x[a], Y = x[b], Z = x[c];
            v[a] += Math.sin(Y * 5.1 + time * 2.3 + (h1 - .5) * 3) * Math.cos(Z * 3.7 - time * 1.7) * w; v[b] += Math.sin(Z * 5.1 + time * 2.3 + (h2 - .5) * 3) * Math.cos(X * 3.7 - time * 1.7) * w; v[c] += Math.sin(X * 5.1 + time * 2.3 + (h3 - .5) * 3) * Math.cos(Y * 3.7 - time * 1.7) * w;
            v[a] *= calm; v[b] *= calm; v[c] *= calm;
            // Nothing flies further from the hit than there is room: the air gets thick there.
            const ex = X - rest[a], ey = Math.max(0, Y - rest[b]), ez = Z - rest[c], over = Math.hypot(ex, ey, ez) / S.room - .6;
            if (over > 0) { const k = Math.exp(-14 * over * dt); v[a] *= k; v[c] *= k; if (v[b] > 0) v[b] *= k; }
          }
          x[a] += v[a] * dt; x[b] += v[b] * dt; x[c] += v[c] * dt;
          if (off[i] >= 0 && x[b] < .02) { x[b] = .02; v[b] = Math.abs(v[b]) * S.bounce * (.55 + .9 * h2); v[a] *= .8; v[c] *= .8; }
        }
        g.live = live;
      }
      groups = groups.filter(g => g.live);
    }

    /// For the picture, 9 numbers a point: place, speed, light, width, and its own number: which of three colours, and a share of 1. Returns how many points there are.
    function fill(S, out) {
      let k = 0;
      for (const g of groups) for (let i = 0; i < g.n; i++) {
        const o = g.off[i], h = g.h[i * 3]; if (g.lit[i] <= 0) continue;
        const left = o < 0 ? 1 : 1 - smooth(.75 + .8 * h, 1.15 + 1.1 * h, o / S.life); if (left <= 0) continue;
        if ((k + 1) * 9 > out.length) return k;
        // Halftone: the lighter, the larger.
        const wide = .015 * (1 - S.halftone + S.halftone * Math.sqrt(g.tone[i])) * S.size * (g.pitch / .021) * g.lit[i] * left * 1.1;
        const j = k++ * 9, a = i * 3;
        out[j] = g.x[a]; out[j + 1] = g.x[a + 1]; out[j + 2] = g.x[a + 2]; out[j + 3] = g.v[a]; out[j + 4] = g.v[a + 1]; out[j + 5] = g.v[a + 2]; out[j + 6] = g.tone[i]; out[j + 7] = wide; out[j + 8] = i % 3 + g.h[a + 1] * .99;
      }
      return k;
    }

    /// Where a line meets the plastic that is still there, or null.
    function pick(from, way) {
      if (whole) return null;
      const { at, tris } = shape; let best = Infinity, hit = null;
      for (let t = 0; t < tris.length; t += 3) {
        const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3;
        const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], wx = at[c] - at[a], wy = at[c + 1] - at[a + 1], wz = at[c + 2] - at[a + 2];
        const px = way[1] * wz - way[2] * wy, py = way[2] * wx - way[0] * wz, pz = way[0] * wy - way[1] * wx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue;
        const sx = from[0] - at[a], sy = from[1] - at[a + 1], sz = from[2] - at[a + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (way[0] * qx + way[1] * qy + way[2] * qz) / det; if (w < 0 || u + w > 1) continue;
        const d = (wx * qx + wy * qy + wz * qz) / det; if (d <= 0 || d >= best) continue;
        const p = [from[0] + way[0] * d, from[1] + way[1] * d, from[2] + way[2] * d]; if (melted(...p, true)) continue;
        best = d; hit = p;
      }
      return hit;
    }
    return { shape, shoot, shatter, step, fill, pick, get holes() { return holes; }, get whole() { return whole; }, get groups() { return groups; }, get busy() { return groups.length > 0; } };
  }
  root.ToyLab = { POSES, HOLES, defaults, colours, read, rows, tone, Toy, norm };
})(globalThis);
