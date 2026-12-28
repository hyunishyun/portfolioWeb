// The toy soldier's points of light, as in the game (ToyDots.cs, ToyDots.shader, ToyLight.hlsl of Breakable), worked out here on the
// processor: every point has its own place and speed. Metres and seconds; x right, y up, z the way the soldier faces (left-handed).
(function (root) {
  const POSES = ['rifle', 'kneel', 'grenade', 'tree', 'warrior', 'headstand'], HOLES = 12;
  /// How a burst moves and nothing else: colours, points and the kind of soldier stay. What a style leaves out goes back to the start.
  const MOTION = ['power', 'loose', 'room', 'stagger', 'life', 'wait', 'slip', 'flow', 'sway', 'hang', 'core', 'pop', 'burst', 'back', 'side', 'lift', 'mess', 'fall', 'drag', 'swirl', 'bounce', 'streak', 'longest', 'blow', 'open', 'sort', 'crumble', 'lump', 'whirl', 'pull'];
  const FREE = { power: 1, loose: 1, room: 6 };
  const STYLES = {
    Burst: {},
    Collapse: { power: 0, loose: .9, room: .2, stagger: .05, life: .5, crumble: .7 },
    Drip: { power: 0, loose: 0, core: 0, flow: .8, hang: 2.2, wait: .5, swirl: 0, bounce: .15, life: 1.8 },
    Explode: { ...FREE, blow: 14, open: 3.5, pop: 9, burst: 7, swirl: 7 },
    Fireworks: { ...FREE, wait: .06, hang: .15, core: .1, pop: 11, burst: 9, back: .1, side: 1, fall: 5, drag: 2.6, swirl: 2, streak: .06, longest: 1, life: 1.4, open: 5, sort: 2 },
    Lines: { ...FREE, side: 16, sort: 26, blow: 2, open: .2, mess: .15, burst: .6, pop: .8, back: .1, lift: 0, fall: 2.5, drag: 3, swirl: 0, streak: .09, longest: 1.6 },
    Pieces: { ...FREE, lump: .15, power: .8, blow: 6, open: 2.2, sort: 0, side: 0, burst: 2.4, pop: 3.2, back: .8, drag: .3, swirl: 0, streak: 0, life: 1.7, bounce: .5, crumble: 0, slip: 0, stagger: 0 },
    Dust: { ...FREE, wait: .5, slip: .02, flow: .3, burst: 1, pop: 1.6, side: 6, swirl: 26, drag: 3.4, fall: 1.5, life: 2, streak: .02, blow: 3, sort: 5 },
    'Float up': { ...FREE, fall: -2.2, drag: 1.6, swirl: 9, life: 2.6, burst: .8, pop: 1.2, lift: .3, side: .6, flow: .2, blow: 1.5, sort: 1.5, open: .5 },
    Whirl: { ...FREE, whirl: 26, fall: -1.4, drag: 1.5, swirl: 2, life: 2.4, burst: 1, pop: 1.5, side: 0, blow: 1, sort: 0, open: .4, streak: .04 },
    'Black hole': { ...FREE, pull: 9, fall: 6, drag: 1.4, swirl: 0, life: 1.5, burst: .5, pop: .8, side: 0, blow: .5, sort: 0, open: 0, streak: .04, longest: .8 },
    'Bouncing balls': { ...FREE, power: .55, fall: 14, bounce: 1, drag: .1, swirl: 0, life: 2.6, streak: 0, slip: 0, side: 1, sort: 2 }
  };
  const styled = (S, name) => { const d = defaults(), out = { ...S }; for (const k of MOTION) out[k] = STYLES[name][k] ?? d[k]; return out; };
  /// The style a set of settings has just now, or nothing.
  const styleOf = S => Object.keys(STYLES).find(n => { const t = styled(S, n); return MOTION.every(k => Math.abs(t[k] - S[k]) < 1e-6); });
  const rgb = (r, g, b) => ({ r, g, b });
  /// The look of the game.
  const defaults = () => ({
    power: .45, loose: .7, room: 1.5, stagger: .3,                                                   // how much of it all
    melt: .20, run: 1.6, drip: .38, wave: 1, rim: .035, heat: 1, warm: rgb(.62, .42, 1), points: 1500, // the melted part
    wait: .27, slip: .09, flow: 1, sway: .07, hang: 1, strands: 38,                                  // running down
    core: .075, pop: 4.5, burst: 3.2, back: .45, side: 3.5, lift: 1, mess: 1,                        // the bursts
    fall: 10, drag: 1.9, swirl: 4, bounce: .45, life: 1, stir: .5,                                   // in the air
    size: 1, halftone: .7, streak: .032, longest: .55, light: 1, split: 1, glow: .45,                // a point
    deep: rgb(.05, .035, .16), mid: rgb(.33, .24, .82), high: rgb(1, .86, 1), paint: rgb(.004, .205, .055), inside: rgb(1, .42, .05), // colours
    hue: 0, colour: 1, own: 0, vary: 0,
    lump: 0, whirl: 0, pull: 0, ram: 14,                                                             // in pieces, round and round, inwards; ridden down
    cut: .05, slide: 1.6, sparks: 6, blade: 1, beam: rgb(.025, .13, .95), thick: .032, long: 1.05, smear: .12, air: .3, night: .1, burn: 1.8, // the sword of light
    hits: 4, crack: 16, blow: 9, open: 1, sort: 11, again: 3,                                        // breaking whole
    full: 0, grain: .024, bite: .16, inner: 1, crumble: .5, shock: 1, spread: 5, stiff: 1, wobble: .35, touch: 2.2, breathe: .3, hold: .4 // full 1: all of it is points, inside too
  });
  const fract = v => v - Math.floor(v), hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

  /// The colours as they are drawn: the points can take on the plastic's own, then all are turned round the colour wheel and made paler or stronger.
  function colours(S) {
    const a = S.hue * Math.PI / 180, c = Math.cos(a), s = Math.sin(a) / Math.sqrt(3), k = (1 - c) / 3, out = {};
    const from = { deep: [.35, 0], mid: [1.7, .01], high: [2.6, .3], inside: [.9, .05] };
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

  // ---------- how one point moves: point i of a group g, 'since' seconds after the melting or the crack reached it ----------
  /// The point whose lot decides for this one: its own, or one for all of a piece.
  function lead(g, S) {
    if (!(S.lump > 0)) return null;
    if (g.size === S.lump) return g.lead;
    const first = new Map(), to = new Int32Array(g.n);
    for (let i = 0; i < g.n; i++) { const a = i * 3, key = [0, 1, 2].map(k => Math.floor(g.rest[a + k] / S.lump + 50)).join(); if (!first.has(key)) first.set(key, i); to[i] = first.get(key); }
    g.size = S.lump; return g.lead = to;
  }
  const stays = (g, i, S) => fract(g.h[i * 3 + 1] * 7.3 + g.h[i * 3] * 3.1) >= S.loose;

  /// It breaks off by itself, with a share of the blow of its own. The lighter the point, the faster it runs out along its row.
  function blast(g, i, from, S, since, r = i) {
    if (since <= 0) return;
    const { rest, v, h } = g, a = i * 3, b = a + 1, c = a + 2, d = r * 3, h1 = h[d], h2 = h[d + 1], h3 = h[d + 2], light = g.tone[r], rx = rest[d] - from.at[0], ry = rest[d + 1] - from.at[1], rz = rest[d + 2] - from.at[2], far = Math.hypot(rx, ry, rz);
    if (r !== i || S.lump > 0) v[a] = v[b] = v[c] = 0;
    const P = from.ram ? 1 : stays(g, r, S) ? .06 : S.power, m = 1.6 * P * S.mess, blow = P * S.blow * (.15 + .75 * h1 * h1), out = P * S.open * (.6 + 2.2 * h2) / (far + .2), row = P * Math.min(1, S.sort) * (1 + S.sort * light * light * (.4 + .6 * h3));
    v[a] += from.way[0] * blow + rx * out + (h1 - .5) * m + from.sort[0] * row; v[b] += from.way[1] * blow + ry * out + (h2 - .5) * m + from.sort[1] * row; v[c] += from.way[2] * blow + rz * out + (h3 - .5) * m + from.sort[2] * row;
    if (from.ram) { const k = from.ram * (.75 + .45 * h2); v[a] += from.way[0] * k; v[b] += from.way[1] * k + from.ram * .12 * h3; v[c] += from.way[2] * k; }
    g.off[i] = 0;
  }

  /// The melted part: it shakes, runs down in strands and bursts, the middle at once.
  function pour(g, i, from, S, since, dt, tick, r = i) {
    const { rest, nor, x, v, h } = g, a = i * 3, b = a + 1, c = a + 2, d = r * 3, h1 = h[d], h2 = h[d + 1], h3 = h[d + 2], light = g.tone[r], ox = (h1 - .5) * S.mess, oy = (h2 - .5) * S.mess, oz = (h3 - .5) * S.mess;
    const s = g.strand[r], slow = S.wait * (.19 + .81 * hash(s, 3, 1)), last = slow + S.hang * (.25 + .55 * hash(s, 5, 2) + S.stagger * h2), core = Math.hypot(rest[d] - from.at[0], rest[d + 1] - from.at[1], rest[d + 2] - from.at[2]) < S.core;
    if ((core || since > last) && stays(g, r, S)) {
      // This one does not burst: it lets go and drops.
      v[a] = v[a] * .5 + ox * .25; v[b] *= .7; v[c] = v[c] * .5 + oz * .25 - from.way[2] * .12;
      g.off[i] = 0;
    } else if (core || since > last) {
      // The middle bursts under the bullet, a strand when it has run out: each point its own way, mostly back towards the shot.
      let wx = ox + nor[d] * .35 - from.way[0] * S.back, wy = oy + nor[d + 1] * .35 - from.way[1] * S.back, wz = oz + nor[d + 2] * .35 - from.way[2] * S.back;
      const k = S.power * (1.6 * Math.min(1, S.burst) + (core ? S.pop : S.burst) * h1) / (Math.hypot(wx, wy, wz) || 1), row = S.power * S.side * light * h3;
      v[a] = v[a] * .4 + wx * k + from.sort[0] * row; v[b] = v[b] * .4 + wy * k + from.sort[1] * row + S.power * S.lift * (.9 + 1.6 * h3); v[c] = v[c] * .4 + wz * k + from.sort[2] * row;
      g.off[i] = 0;
    } else if (since < slow) {
      // Not yet: a bad picture, its rows slip sideways and spring back.
      const slip = (hash(Math.floor(rest[b] * 40), tick, 2) - .5) * S.slip;
      v[a] += ((rest[a] + nor[a] * .015 + slip - x[a]) * 500 - v[a] * 22) * dt; v[b] += ((rest[b] + nor[b] * .015 - x[b]) * 500 - v[b] * 22) * dt; v[c] += ((rest[c] + nor[c] * .015 - x[c]) * 500 - v[c] * 22) * dt;
    } else {
      // Slowly over the skin towards the shot, so that the strands stay before the plastic below them. What lay deeper has further to come.
      const k = 1 - Math.exp(-14 * dt), down = -(.35 + 1.5 * s) * S.flow * Math.min(1, (since - slow) * 3.5) * (.8 + .4 * h1), out = .16 + 3 * (g.deep ? g.deep[i] : 0);
      v[a] += (Math.sin(x[b] * 13 + s * 40) * S.sway - from.way[0] * out - v[a]) * k; v[b] += (down - from.way[1] * out - v[b]) * k; v[c] += (-from.way[2] * out - v[c]) * k;
    }
  }

  /// The pointer goes through the loose points and takes them along.
  function blown(g, i, wind, dt) {
    const { x, v } = g, a = i * 3, b = a + 1, c = a + 2, px = x[a] - wind.from[0], py = x[b] - wind.from[1], pz = x[c] - wind.from[2], t = px * wind.way[0] + py * wind.way[1] + pz * wind.way[2];
    const qx = px - wind.way[0] * t, qy = py - wind.way[1] * t, qz = pz - wind.way[2] * t, q = Math.hypot(qx, qy, qz), near = Math.min(1, Math.max(0, 1 - q / .45) * 30 * dt);
    if (near > 0) { const k = 2.5 * wind.speed / (wind.speed + 2) / (q + .1); v[a] += (wind.push[0] + qx * k - v[a]) * near; v[b] += (wind.push[1] + qy * k - v[b]) * near; v[c] += (wind.push[2] + qz * k - v[c]) * near; }
  }

  /// Loose: first it runs out flat, as a line of the picture; then it is a small thing that falls.
  function air(g, i, S, dt, time, calm, from) {
    const { rest, x, v, h } = g, a = i * 3, b = a + 1, c = a + 2, w = S.swirl * dt, X = x[a], Y = x[b], Z = x[c];
    v[b] -= S.fall * smooth(.12, .5, g.off[i]) * dt;
    v[a] += Math.sin(Y * 5.1 + time * 2.3 + (h[a] - .5) * 3) * Math.cos(Z * 3.7 - time * 1.7) * w; v[b] += Math.sin(Z * 5.1 + time * 2.3 + (h[b] - .5) * 3) * Math.cos(X * 3.7 - time * 1.7) * w; v[c] += Math.sin(X * 5.1 + time * 2.3 + (h[c] - .5) * 3) * Math.cos(Y * 3.7 - time * 1.7) * w;
    v[a] *= calm; v[b] *= calm; v[c] *= calm;
    // Round and round the soldier's middle, drawn in a little so that they stay.
    if (S.whirl > 0) { const r = Math.hypot(X, Z) + .25, k = S.whirl * S.power * dt / r, turn = smooth(0, .5, g.off[i]); v[a] += (Z - X * .45) * k * turn; v[c] += (-X - Z * .45) * k * turn; }
    // All to one spot, then out from it.
    if (S.pull > 0 && from?.at) {
      const t = .4 + .25 * h[b], was = g.off[i] - dt, px = X - from.at[0], py = Y - from.at[1], pz = Z - from.at[2];
      if (g.off[i] < t) { const k = 1 - Math.exp(-S.pull * 2.5 * dt); v[a] += (-px * S.pull - v[a]) * k; v[b] += (-py * S.pull - v[b]) * k; v[c] += (-pz * S.pull - v[c]) * k; }
      else if (was < t) { const u = h[a] * 2 - 1, q = Math.sqrt(1 - u * u), o = h[c] * 6.2832, k = S.pull * S.power * (.25 + .5 * h[b]); v[a] = q * Math.cos(o) * k; v[b] = u * k + 1; v[c] = q * Math.sin(o) * k; }
    }
    // Nothing flies further from the hit than there is room: the air gets thick there.
    const over = Math.hypot(X - rest[a], Math.max(0, Y - rest[b]), Z - rest[c]) / S.room - .6;
    if (over > 0 && !from?.ram) { const k = Math.exp(-14 * over * dt); v[a] *= k; v[c] *= k; if (v[b] > 0) v[b] *= k; }
  }
  function land(g, i, S) {
    const { x, v } = g, a = i * 3, b = a + 1;
    if (x[b] < .02) { x[b] = .02; v[b] = Math.abs(v[b]) * S.bounce * (.55 + .9 * g.h[b]); v[a] *= .8; v[a + 2] *= .8; }
  }
  /// How much of a loose point is left: the last of its life it gets smaller.
  const left = (g, i, S) => g.off[i] < 0 ? 1 : 1 - smooth(.75 + .8 * g.h[i * 3], 1.15 + 1.1 * g.h[i * 3], g.off[i] / S.life);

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
    function shatter(S, at, way, sort, ram = 0) {
      if (whole) return;
      whole = { at, way, sort, age: 0, run: ram ? 400 : S.crack, ram };
      const made = rows(shape, 4608, .021, (x, y, z) => !melted(x, y, z, true)), g = group(made.list, S, made.pitch, whole);
      for (let i = 0; i < g.n; i++) g.when[i] = Math.hypot(g.rest[i * 3] - at[0], g.rest[i * 3 + 1] - at[1], g.rest[i * 3 + 2] - at[2]) / whole.run;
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
        const from = g.from, { nor, x, v, off, lit, h } = g, by = lead(g, S); let live = 0;
        for (let i = 0; i < g.n; i++) {
          const a = i * 3, b = a + 1, c = a + 2, h2 = h[b], r = by ? by[i] : i, since = from.age - g.when[r];
          if (off[i] > 2.3 * S.life) continue;
          live++;
          const warm = g.all ? from.age * 1.5 - g.when[r] > 0 : since >= 0;
          if (!warm) continue;
          if (lit[i] <= 0) { const k = g.all ? .5 + .9 * h2 : .2; v[a] += nor[a] * k; v[b] += nor[b] * k; v[c] += nor[c] * k; }
          lit[i] = Math.min(1, lit[i] + dt * 14);
          if (off[i] < 0) { if (g.all) blast(g, i, from, S, since, r); else pour(g, i, from, S, since, dt, tick, r); }
          else { off[i] += dt; if (wind && off[i] > .05) blown(g, i, wind, dt); }
          if (off[i] >= 0) air(g, i, S, dt, time, calm, from);
          x[a] += v[a] * dt; x[b] += v[b] * dt; x[c] += v[c] * dt;
          if (off[i] >= 0) land(g, i, S);
        }
        g.live = live;
      }
      groups = groups.filter(g => g.live);
    }

    /// For the picture, 10 numbers a point: place, speed, light, width, its own number (which of three colours, and a share of 1), and how hot it is (below zero: a point from inside a full soldier, less one). Returns how many points there are.
    function fill(S, out) {
      let k = 0;
      for (const g of groups) for (let i = 0; i < g.n; i++) {
        if (g.lit[i] <= 0) continue;
        const more = left(g, i, S); if (more <= 0) continue;
        if ((k + 1) * 10 > out.length) return k;
        // Halftone: the lighter, the larger.
        const wide = .015 * (1 - S.halftone + S.halftone * Math.sqrt(g.tone[i])) * S.size * (g.pitch / .021) * g.lit[i] * more * 1.1;
        const j = k++ * 10, a = i * 3;
        out[j] = g.x[a]; out[j + 1] = g.x[a + 1]; out[j + 2] = g.x[a + 2]; out[j + 3] = g.v[a]; out[j + 4] = g.v[a + 1]; out[j + 5] = g.v[a + 2]; out[j + 6] = g.tone[i]; out[j + 7] = wide; out[j + 8] = i % 3 + g.h[a + 1] * .99; out[j + 9] = 0;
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
  // ---------- the soldier that is points through and through ----------
  /// Fills a figure: the rows of its skin, and inside a grid packed like oranges. Every point knows its neighbours, how deep it lies and
  /// whether it stands on the ground through them.
  function stuff(shape, grain) {
    const skin = rows(shape, 60000, grain).list, { at, tris } = shape, list = [], cols = new Map(), px = grain * 1.12, pz = px * .8660254, py = px * .8164966;
    // Upright lines through the figure: between the two times a line meets the skin it is inside.
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3, bx = at[b] - at[a], bz = at[b + 2] - at[a + 2], cx = at[c] - at[a], cz = at[c + 2] - at[a + 2], area = bx * cz - bz * cx;
      if (Math.abs(area) < 1e-10) continue;
      const z0 = at[a + 2] + Math.min(0, bz, cz), z1 = at[a + 2] + Math.max(0, bz, cz), x0 = at[a] + Math.min(0, bx, cx), x1 = at[a] + Math.max(0, bx, cx);
      for (let r = Math.ceil(z0 / pz * 2); r * pz / 2 <= z1; r++) for (let q = Math.ceil(x0 / px * 2); q * px / 2 <= x1; q++) {
        // Off the corners of the mesh by a hair, so that a line never runs along an edge.
        const X = q * px / 2 + 1.31e-5 - at[a], Z = r * pz / 2 + 2.17e-5 - at[a + 2], u = (X * cz - Z * cx) / area, w = (bx * Z - bz * X) / area;
        if (u < 0 || w < 0 || u + w >= 1) continue;
        const key = r * 4096 + q; if (!cols.has(key)) cols.set(key, []); cols.get(key).push([at[a + 1] + u * (at[b + 1] - at[a + 1]) + w * (at[c + 1] - at[a + 1]), Math.sign(area)]);
      }
    }
    const inside = [];
    for (const [key, cross] of cols) {
      const q = ((key + 2048) % 4096 + 4096) % 4096 - 2048, r = (key - q) / 4096; cross.sort((a, b) => a[0] - b[0]);
      let turns = 0;
      for (let k = 0; k + 1 < cross.length; k++) {
        turns += cross[k][1]; if (!turns) continue;
        for (let l = Math.ceil(cross[k][0] / py); l * py < cross[k + 1][0]; l++) {
          // Layer upon layer, each in the hollows of the one below. Lines are half a step apart: each layer uses those that are its own.
          const odd = l & 1, row = r - odd; if (row & 1) continue; const half = (row >> 1) & 1; if ((q - odd - half) & 1) continue;
          inside.push([q * px / 2, l * py, r * pz / 2]);
        }
      }
    }
    const cell = grain * 1.9, grid = new Map(), id = (x, y, z) => (Math.floor(x / cell) + 128) * 65536 + (Math.floor(y / cell) + 128) * 256 + Math.floor(z / cell) + 128;
    const near = (x, y, z, r, take) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const n of grid.get(id(x + i * cell, y + j * cell, z + k * cell)) || []) { const o = n * 6, d = Math.hypot(list[o] - x, list[o + 1] - y, list[o + 2] - z); if (d < r && take(n, d)) return true; } return false; };
    const add = (...p) => { const n = list.length / 6, key = id(p[0], p[1], p[2]); list.push(...p); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(n); };
    // Where the skin folds the rows of two sides meet: not two points in one place.
    for (let i = 0; i < skin.length; i += 6) if (!near(skin[i], skin[i + 1], skin[i + 2], grain * .5, () => true)) add(...skin.slice(i, i + 6));
    const outer = list.length / 6;
    for (const p of inside) if (!near(...p, grain * .72, n => n < outer)) add(...p, 0, 0, 0);
    const n = list.length / 6, next = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) near(list[i * 6], list[i * 6 + 1], list[i * 6 + 2], cell, j => { if (j !== i) next[i].push(j); });
    // How many points lie over it, up to the skin.
    const depth = new Int16Array(n).fill(-1); let ring = []; for (let i = 0; i < outer; i++) { depth[i] = 0; ring.push(i); }
    while (ring.length) { const more = []; for (const i of ring) for (const j of next[i]) if (depth[j] < 0) { depth[j] = depth[i] + 1; more.push(j); } ring = more; }
    let low = Infinity; for (let i = 0; i < n; i++) low = Math.min(low, list[i * 6 + 1]);
    const feet = []; for (let i = 0; i < n; i++) if (list[i * 6 + 1] < low + .05) feet.push(i);
    const full = { list, n, outer, next, depth, feet, grain };
    // A strap or a barrel that hangs in the air by a hair is tied to what is next to it.
    for (let tries = 0; tries < 40; tries++) {
      const held = holds(full, null), out = held.indexOf(0); if (out < 0) break;
      const part = [out], seen = new Set(part); for (let k = 0; k < part.length; k++) for (const j of next[part[k]]) if (!seen.has(j)) { seen.add(j); part.push(j); }
      let best = Infinity, tie = null;
      for (let k = 0; k < part.length; k += Math.ceil(part.length / 60)) for (let j = 0; j < n; j++) if (held[j]) { const a = part[k] * 6, b = j * 6, d = Math.hypot(list[a] - list[b], list[a + 1] - list[b + 1], list[a + 2] - list[b + 2]); if (d < best) { best = d; tie = [part[k], j]; } }
      if (!tie) break; next[tie[0]].push(tie[1]); next[tie[1]].push(tie[0]);
    }
    return full;
  }
  /// Which points still stand on the ground, through those that are left.
  function holds(full, gone) {
    const held = new Uint8Array(full.n), way = []; for (const i of full.feet) if (!gone?.[i]) { held[i] = 1; way.push(i); }
    while (way.length) for (const j of full.next[way.pop()]) if (!held[j] && !gone?.[j]) { held[j] = 1; way.push(j); }
    return held;
  }

  /// Filled once per fineness; the last three are kept.
  function fullOf(shape, grain) {
    const kept = shape.full ??= new Map(); if (!kept.has(grain)) { if (kept.size > 2) kept.delete(kept.keys().next().value); kept.set(grain, stuff(shape, grain)); }
    return kept.get(grain);
  }

  /// Every point stands in its place on a spring. A hit sends a wave through all of them, takes a bite out, and what then hangs in the air falls.
  function Solid(shape, S0) {
    const full = fullOf(shape, S0.grain), { list, n, next, outer } = full, f = () => new Float32Array(n);
    const g = { n, rest: new Float32Array(n * 3), nor: new Float32Array(n * 3), x: new Float32Array(n * 3), v: new Float32Array(n * 3), off: f().fill(-1), tone: f(), h: new Float32Array(n * 3), when: f().fill(1e9), strand: f(), deep: f(), hot: f(), bare: f(), cut: new Uint8Array(n) };
    // gone: no longer part of the soldier. why: the hit, or what else frees it. shown: it lies open now.
    const gone = new Uint8Array(n), shown = new Uint8Array(n), why = new Array(n).fill(null), holes = []; let whole = null, waves = [], pieces = [], time = 0, moving = 1, loose = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 6, a = i * 3, [x, y, z] = [list[o], list[o + 1], list[o + 2]];
      for (let k = 0; k < 3; k++) { g.rest[a + k] = g.x[a + k] = list[o + k]; g.nor[a + k] = list[o + 3 + k]; }
      g.h[a] = hash(x * 3.7 + 1, z, y); g.h[a + 1] = hash(x + 1.7, y + 2.7, z + 1.7); g.h[a + 2] = hash(z + 3.1, x + 3.1, y + 4.1);
      g.tone[i] = i < outer ? tone(list[o + 3], list[o + 4], list[o + 5]) : .5;
      if (i < outer) shown[i] = g.bare[i] = 1;
    }
    /// It is no longer part of the soldier: from when seconds on 'from' moves it. What comes from inside shines by itself.
    function free(i, from, when) { gone[i] = 1; why[i] = from; g.when[i] = when; if (!shown[i]) { shown[i] = 1; g.tone[i] = .35 + .5 * g.h[i * 3 + 2]; } }
    /// What lies next to a gap is seen from now on, lit from the side of the gap, and glows for a moment.
    function bare() {
      for (let i = 0; i < n; i++) {
        if (gone[i] || shown[i]) continue;
        let x = 0, y = 0, z = 0; for (const j of next[i]) if (gone[j]) { x += g.rest[j * 3] - g.rest[i * 3]; y += g.rest[j * 3 + 1] - g.rest[i * 3 + 1]; z += g.rest[j * 3 + 2] - g.rest[i * 3 + 2]; }
        const l = Math.hypot(x, y, z); if (!l) continue;
        shown[i] = 1; g.hot[i] = 1; g.tone[i] = tone(x / l, y / l, z / l);
      }
    }

    function shoot(S, at, way, sort) {
      if (whole) return false;
      const h = { at, way, sort, age: 0, melt: S.bite, run: S.run, drip: S.drip, wave: S.wave, open: 0 }; holes.push(h); waves.push(h);
      for (let i = 0; i < n; i++) {
        if (gone[i]) continue;
        const a = i * 3, x = g.rest[a], y = g.rest[a + 1], z = g.rest[a + 2], q = drop(h, x, y, z);
        if (q.out < 0) {
          free(i, h, q.d / h.run); g.deep[i] = Math.max(0, (x - at[0]) * way[0] + (y - at[1]) * way[1] + (z - at[2]) * way[2]);
          g.strand[i] = hash(Math.floor(x * S.strands + Math.sin(y * 9) * .9), Math.floor(z * 12), holes.length * 7 + 2);
        } else if (q.out < .09 * S.crumble && g.h[a + 2] < S.crumble * .7 * (1 - q.out / (.09 * S.crumble))) {
          // The edge does not hold: one after the other comes loose.
          const own = { age: 0, drop: true, way }; free(i, own, .25 + 1.6 * g.h[a + 1] * (1 + S.stagger)); waves.push(own);
        }
      }
      // What no longer stands on anything comes down in one piece, tips over and goes to bits on the ground.
      const held = holds(full, gone), cut = []; let stand = 0; for (let i = 0; i < n; i++) if (held[i]) stand++; else if (!gone[i]) cut.push(i);
      if (cut.length) {
        const mid = [0, 1, 2].map(k => cut.reduce((s, i) => s + g.rest[i * 3 + k], 0) / cut.length), part = { age: 0, drop: true, way, mid }; waves.push(part);
        for (const i of cut) free(i, part, .3 + .12 * g.h[i * 3] * S.stagger);
      }
      bare(); moving = 1;
      if (stand < n * S.hold) shatter(S, at, way, sort);
      return !!whole;
    }
    function shatter(S, at, way, sort, ram = 0) {
      if (whole) return;
      whole = { at, way, sort, age: 0, run: ram ? 400 : S.crack, all: true, ram };
      for (let i = 0; i < n; i++) if (!gone[i]) { const a = i * 3; if (!shown[i]) g.hot[i] = .4; free(i, whole, Math.hypot(g.rest[a] - at[0], g.rest[a + 1] - at[1], g.rest[a + 2] - at[2]) / whole.run); }
      moving = 1;
    }

    // ---------- a blade ----------
    /// It goes through on the plane from 'eye' between two lines of sight, a and b: a thin layer of points flies off, and what is cut off
    /// stays in one piece for a while. Returns where it met the soldier, first and last, or null.
    function slash(S, eye, a, b) {
      if (whole) return null;
      let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; if (Math.hypot(...N) < 1e-5) return null; N = norm(N);
      const go = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), way = norm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), half = Math.max(S.cut / 2, S0.grain * .98), slack = .012, { rest } = g, met = [];
      // How far along the stroke a place lies, as tangents.
      const along = (x, y, z) => { const d = x * way[0] + y * way[1] + z * way[2]; return [(x * go[0] + y * go[1] + z * go[2]) / d, d]; }, ta = along(...a)[0], tb = along(...b)[0];
      const edge = { at: null, way, go, age: 0, edge: true };
      let first = Infinity, last = -Infinity, front = Infinity, back = 0, from = null, to = null;
      for (let i = 0; i < n; i++) {
        if (gone[i]) continue; const k = i * 3, x = rest[k] - eye[0], y = rest[k + 1] - eye[1], z = rest[k + 2] - eye[2], off = x * N[0] + y * N[1] + z * N[2]; if (Math.abs(off) > half + .03) continue;
        const [t, d] = along(x, y, z); if (d <= 0 || t < ta - slack || t > tb + slack) continue;
        if (Math.abs(off) > half) { g.hot[i] = 1; g.cut[i] = 1; if (shown[i]) continue; shown[i] = 1; g.tone[i] = .5; continue; }
        met.push([i, t]); if (t < first) first = t; if (t > last) last = t; front = Math.min(front, d); back = Math.max(back, d);
      }
      if (!met.length) return null;
      const spot = t => { const c = (ta + tb) / 2, q = norm([way[0] + go[0] * (t - c), way[1] + go[1] * (t - c), way[2] + go[2] * (t - c)]), m = front / (q[0] * way[0] + q[1] * way[1] + q[2] * way[2]) - .03; return eye.map((v, k) => v + q[k] * m); };
      from = spot(first); to = spot(last); edge.at = from; const h = { at: from, way, sort: go, age: 0, cut: true }; holes.push(h); waves.push(edge);
      for (const [i, t] of met) { g.hot[i] = 1; g.cut[i] = 2; free(i, edge, .05 * (t - first) / Math.max(1e-6, last - first) + .03 * g.h[i * 3]); }
      const held = holds(full, gone), cut = []; let stand = 0; for (let i = 0; i < n; i++) if (held[i]) stand++; else if (!gone[i]) cut.push(i);
      while (cut.length) {
        // One cut can take off several pieces, each goes its own way.
        const inside = new Set(cut), ids = [cut[0]]; inside.delete(cut[0]); for (let k = 0; k < ids.length; k++) for (const j of next[ids[k]]) if (inside.delete(j)) ids.push(j);
        const mid = [0, 1, 2].map(k => ids.reduce((s, i) => s + rest[i * 3 + k], 0) / ids.length); let low = Infinity; for (const i of ids) low = Math.min(low, rest[i * 3 + 1]);
        let up = N; if (up[1] < 0) up = up.map(v => -v);
        // Down the slope of the cut, or on with the blade where it is level.
        let down = [up[0] * up[1], up[1] * up[1] - 1, up[2] * up[1]]; const steep = Math.hypot(...down); down = steep > .15 ? down.map(v => v / steep) : [0, 0, 0];
        const p = { piece: true, at: mid, way: go, sort: go, age: 0, drop: true, mid, low, move: [0, 0, 0], v: go.map((v, k) => v * .45 + up[k] * .12 + down[k] * .25), down, steep, turn: 0, spin: 0, axis: norm([go[2] + 1e-6, 0, -go[0]]), over: false };
        pieces.push(p); waves.push(p);
        for (const i of ids) { if (!shown[i]) for (const j of next[i]) if (why[j] === edge) { shown[i] = 1; g.tone[i] = .5; g.hot[i] = 1; g.cut[i] = 1; break; } gone[i] = 1; why[i] = p; g.when[i] = .1 * g.h[i * 3 + 1]; }
        for (let k = cut.length - 1; k >= 0; k--) if (!inside.has(cut[k])) cut.splice(k, 1);
      }
      bare(); moving = 1;
      return { from, to, left: stand / n };
    }
    /// The layer under the blade: sparks along its way.
    function flung(i, from, S) { const a = i * 3, h = g.h, k = S.sparks * .5 * (.15 + 1.1 * h[a] * h[a + 1]); for (let j = 0; j < 3; j++) g.v[a + j] += from.go[j] * k - from.way[j] * k * .35 * h[a + 2] + (h[a + j] - .5) * k; g.off[i] = 0; }
    /// A cut off piece slides, then falls and tips over; on the ground or after S.slide seconds it goes to points.
    function glide(p, S, dt) {
      const fall = Math.max(0, S.fall) * .45, slides = Math.exp(-p.age * 2.2);
      for (let k = 0; k < 3; k++) { p.v[k] += (p.down[k] * fall * p.steep * slides + (k === 1 ? -fall * (1 - slides) : 0)) * dt; p.move[k] += p.v[k] * dt; }
      p.spin += (1.5 * (1 - slides)) * dt; p.turn += p.spin * dt; p.c = Math.cos(p.turn); p.s = Math.sin(p.turn);
      p.over = p.age > S.slide || p.low + p.move[1] < .03;
    }
    /// True while the piece holds this point. Let go, the burst that is set takes it from there.
    function carried(i, p) {
      const a = i * 3, r = [0, 1, 2].map(k => g.rest[a + k] - p.mid[k]), A = p.axis, d = r[0] * A[0] + r[1] * A[1] + r[2] * A[2], C = 1 - p.c, q = [A[1] * r[2] - A[2] * r[1], A[2] * r[0] - A[0] * r[2], A[0] * r[1] - A[1] * r[0]];
      if (g.off[i] >= 0) return false;
      const to = [0, 1, 2].map(k => p.mid[k] + p.move[k] + r[k] * p.c + q[k] * p.s + A[k] * d * C);
      for (let k = 0; k < 3; k++) { g.v[a + k] = p.v[k] + p.spin * (k === 0 ? A[1] * r[2] - A[2] * r[1] : k === 1 ? A[2] * r[0] - A[0] * r[2] : A[0] * r[1] - A[1] * r[0]); }
      if (!p.over) { for (let k = 0; k < 3; k++) g.x[a + k] = to[k]; return true; }
      // From here on it is where it fell: rest and the middle move along, so that the burst starts there.
      for (let k = 0; k < 3; k++) g.x[a + k] = g.rest[a + k] = to[k];
      p.rest ??= { at: p.mid.map((v, k) => v + p.move[k]), way: p.way, sort: p.sort, age: 0, all: true }; if (!waves.includes(p.rest)) waves.push(p.rest);
      why[i] = p.rest; g.when[i] = .12 * g.h[a + 1]; return true;
    }

    /// hand: {at, push}: where the pointer touches the soldier and how fast it goes there.
    function step(S, dt, wind, hand) {
      time += dt; const calm = Math.exp(-S.drag * dt), tick = Math.floor(time * 9), k = 420 * S.stiff, damp = Math.exp(-(3 + 26 * (1 - S.wobble)) * dt), cool = Math.exp(-1.6 * dt), burnt = Math.exp(-3 / Math.max(.1, S.burn) * dt), { rest, x, v, off, h } = g;
      for (const p of pieces) glide(p, S, dt); pieces = pieces.filter(p => !p.over);
      const was = waves.map(w => w.age); for (const w of waves) w.age += dt; if (whole) whole.age += dt;
      const by = lead(g, S), live = waves.map((w, i) => [w, was[i] * S.spread, w.age * S.spread]).filter(([w, a]) => w.at && !w.piece && !w.all && a < 3 && S.shock > 0); let most = 0; loose = 0;
      for (let i = 0; i < n; i++) {
        const a = i * 3, b = a + 1, c = a + 2; if (off[i] > 2.3 * S.life) continue;
        if (shown[i]) g.bare[i] = Math.min(1, g.bare[i] + dt * 5); else g.bare[i] *= Math.exp(-3 * dt); g.hot[i] = g.cut[i] ? g.hot[i] * burnt : i < outer ? g.hot[i] * cool : g.hot[i] + (.02 - g.hot[i]) * (1 - cool);
        const from = why[i], r = by && why[by[i]] === from ? by[i] : i, since = from ? from.age - g.when[r] : -1;
        if (from?.piece) { if (carried(i, from)) { loose++; continue; } }
        if (off[i] < 0 && since >= 0 && !from.drop && !from.all && !from.edge) pour(g, i, from, S, since, dt, tick, r);
        else if (off[i] < 0 && since > 0) {
          if (from.all) blast(g, i, from, S, since, r);
          else if (from.edge) flung(i, from, S);
          else {
            if (from.mid) { const tip = 1.1, rx = x[a] - from.mid[0], ry = x[b] - from.mid[1], rz = x[c] - from.mid[2], ax = from.way[2], az = -from.way[0]; v[a] += tip * -az * ry + from.way[0] * .5; v[b] += tip * (az * rx - ax * rz); v[c] += tip * ax * ry + from.way[2] * .5; }
            else { v[a] += (h[a] - .5) * .3 - from.way[0] * .25; v[c] += (h[c] - .5) * .3 - from.way[2] * .25; }
            off[i] = 0;
          }
        } else if (off[i] < 0) {
          // It stands: a spring holds it, the wave of a hit and the pointer push it, and it is never quite still.
          for (const [w, r0, r1] of live) {
            const rx = rest[a] - w.at[0], ry = rest[b] - w.at[1], rz = rest[c] - w.at[2], d = Math.hypot(rx, ry, rz); if (d < r0 || d >= r1) continue;
            const p = S.shock * 1.5 * Math.exp(-d * 1.7), o = .7 * p / (d + .05); v[a] += rx * o + w.way[0] * p; v[b] += ry * o + w.way[1] * p; v[c] += rz * o + w.way[2] * p;
          }
          if (hand && S.touch > 0) {
            const px = x[a] - hand.at[0], py = x[b] - hand.at[1], pz = x[c] - hand.at[2], d = Math.hypot(px, py, pz), near = 1 - d / .24;
            if (near > 0) { if (!shown[i]) g.bare[i] = Math.min(.9, g.bare[i] + near * dt * 9); const p = near * S.touch * dt, o = 70 / (d + .03); v[a] += (px * o + hand.push[0] * 26) * p; v[b] += (py * o + hand.push[1] * 26) * p; v[c] += (pz * o + hand.push[2] * 26) * p; }
          }
          const life = S.breathe * .012, ex = rest[a] + life * Math.sin(rest[b] * 9 + time * 1.9 + h[a]), ey = rest[b] + life * .6 * Math.sin(rest[c] * 11 + rest[a] * 7 + time * 1.4 + h[b]), ez = rest[c] + life * Math.sin(rest[b] * 7 - time * 1.6 + rest[a] * 5 + h[c]);
          v[a] = (v[a] + (ex - x[a]) * k * dt) * damp; v[b] = (v[b] + (ey - x[b]) * k * dt) * damp; v[c] = (v[c] + (ez - x[c]) * k * dt) * damp;
          most = Math.max(most, Math.abs(v[a]) + Math.abs(v[b]) + Math.abs(v[c]));
        } else { off[i] += dt; if (wind && off[i] > .05) blown(g, i, wind, dt); }
        if (gone[i]) loose++;
        if (off[i] >= 0) air(g, i, S, dt, time, calm, from);
        x[a] += v[a] * dt; x[b] += v[b] * dt; x[c] += v[c] * dt;
        if (off[i] >= 0) land(g, i, S);
      }
      moving = most; waves = waves.filter(w => w.age < 12);
    }
    function fill(S, out) {
      let k = 0;
      for (let i = 0; i < n && (k + 1) * 10 <= out.length; i++) {
        const more = left(g, i, S); if (more <= 0) continue;
        const a = i * 3, deep = i >= outer, open = g.bare[i];
        // Inside there is a light of its own, dim until something opens the soldier.
        const light = deep ? S.inner * (.04 + (.1 + .6 * g.tone[i]) * open) : g.tone[i] ** 1.4, wide = S.grain * .54 * (deep ? .85 : 1 - S.halftone + S.halftone * Math.sqrt(light)) * S.size * more * (g.cut[i] === 2 ? (g.h[a + 2] < .3 ? .5 : 0) : 1), j = k++ * 10;
        out[j] = g.x[a]; out[j + 1] = g.x[a + 1]; out[j + 2] = g.x[a + 2]; out[j + 3] = g.v[a]; out[j + 4] = g.v[a + 1]; out[j + 5] = g.v[a + 2]; out[j + 6] = light; out[j + 7] = wide; out[j + 8] = i % 3 + g.h[a + 1] * .99; out[j + 9] = deep ? -1 - g.hot[i] * (g.cut[i] ? 1 : open) : g.hot[i];
      }
      return k;
    }
    /// The first point on a line that still stands, or null.
    function pick(from, way) {
      if (whole) return null; let best = Infinity, hit = null; const r = S0.grain * .8, { x } = g;
      for (let i = 0; i < n; i++) {
        if (gone[i]) continue; const a = i * 3, px = x[a] - from[0], py = x[a + 1] - from[1], pz = x[a + 2] - from[2], t = px * way[0] + py * way[1] + pz * way[2];
        if (t > 0 && t < best && px * px + py * py + pz * pz - t * t < r * r) { best = t; hit = [x[a], x[a + 1], x[a + 2]]; }
      }
      return hit;
    }
    return { solid: true, shape, full, shoot, slash, shatter, step, fill, pick, gone, points: g, holes, get whole() { return whole; }, get moving() { return moving > .02; }, get busy() { return loose > 0; }, get left() { let k = 0; for (let i = 0; i < n; i++) k += !gone[i]; return k / n; } };
  }
  root.ToyLab = { MOTION, STYLES, styled, styleOf, POSES, HOLES, defaults, colours, read, rows, stuff, holds, tone, Toy, Solid, norm };
})(globalThis);
