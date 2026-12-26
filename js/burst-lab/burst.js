// The box burst as the game makes it: a port of BoxBurst.Build (C#) and Fx Box (HLSL). Change a formula there, change it here.
// check.mjs compares the boxes made here with the ones Unity makes.
(function (root) {
  const F = Math.fround, { sin, cos, sqrt, max, min, round, floor, PI } = Math;
  // As Unity's compiler rounds: products and sums stay in double, what goes into Hash and Sin is a float.
  const m = (a, b) => a * F(b), add = (a, b) => a + F(b);
  const hash = n => { const s = F(sin(F(F(n) * F(127.1)))) * F(43758.5453); return F(s - floor(F(s))); };
  const R = (n, k = 1) => hash(m(n, k));
  const lerp = (a, b, t) => a + (b - a) * min(max(t, 0), 1), clamp = (x, a, b) => min(max(x, a), b);
  // Mathf.RoundToInt: halves go to the even number.
  const whole = x => { const f = floor(x), d = x - f; return Math.abs(d - .5) < 1e-6 ? f + (f % 2) : round(x); };
  const V = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], S = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const len = a => Math.hypot(...a), unit = a => { const l = len(a); return l > 1e-5 ? S(a, 1 / l) : [0, 0, 0]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Turns are 3x3 matrices, row by row.
  const mul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]); return o; };
  const on = (q, p) => [q[0] * p[0] + q[1] * p[1] + q[2] * p[2], q[3] * p[0] + q[4] * p[1] + q[5] * p[2], q[6] * p[0] + q[7] * p[1] + q[8] * p[2]];
  const euler = (x, y, z) => {
    const d = PI / 180, [cx, sx, cy, sy, cz, sz] = [cos(x * d), sin(x * d), cos(y * d), sin(y * d), cos(z * d), sin(z * d)];
    return mul([cy, 0, sy, 0, 1, 0, -sy, 0, cy], mul([1, 0, 0, 0, cx, -sx, 0, sx, cx], [cz, -sz, 0, sz, cz, 0, 0, 0, 1]));
  };
  const look = f => { const z = unit(f), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
  const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1], one = s => [s, s, s];
  const way = (turn, depth) => unit([cos(turn * PI * 2), sin(turn * PI * 2) + .12, depth]);

  const rgb = (r, g, b) => ({ r, g, b, a: 1 });
  const piece = (lit, mid, ink) => ({ amount: 1, size: 1, reach: 1, speed: 1, life: 1, lit, mid, ink });
  const PARTS = ['wedge', 'heart', 'pink', 'cream', 'brown', 'fleck'];
  const defaults = () => ({
    size: 1, drag: 4.5, fall: 2.4, scatter: 5.5, spin: 5.5, shrink: .28, line: .005, lean: 14, hole: 2, flash: 2, hold: 2, white: rgb(1.25, 1.2, 1.15),
    wedge: piece(rgb(.80, .050, .010), rgb(.36, .012, .006), rgb(.050, .002, .003)), heart: piece(rgb(.090, .004, .008), rgb(.022, .0015, .004), rgb(.30, .012, .010)),
    pink: piece(rgb(.80, .34, .60), rgb(.42, .10, .29), rgb(.055, .005, .028)), cream: piece(rgb(.80, .64, .38), rgb(.42, .26, .11), rgb(.12, .045, .014)),
    brown: piece(rgb(.42, .17, .045), rgb(.17, .055, .016), rgb(.03, .010, .005)), fleck: piece(rgb(.95, .10, .012), rgb(.92, .52, .76), rgb(.92, .78, .50))
  });

  function build(given) {
    // The game keeps floats: .8 is not quite .8 there, and a cube on the edge of a step may fall the other way.
    const set = { ...given };
    for (const p of PARTS) { set[p] = { ...given[p] }; for (const k of ['amount', 'size', 'reach', 'speed', 'life']) set[p][k] = F(set[p][k]); }
    const list = [];
    let n = 0, last = 0;
    const box = (part, home, size, turn, move, life, loose) => {
      const own = hash(add(m(++n, 1.37), .21));
      if (part < 6) { const p = set[PARTS[part]]; move = S(move, p.speed); life *= p.life; last = max(last, life); }
      list.push({ part, home, size, turn, move, life, loose, own });
    };
    // Red bars
    let p = set.wedge, count = whole(25 * p.amount);
    for (let i = 0; i < count; i++) {
      const huge = i % 5 === 0, r = R(i, 3.1);
      const long = (huge ? 1.75 + .3 * r : i % 2 === 0 ? 1.4 + .35 * r : .8 + .35 * r) * p.reach;
      const w0 = way((i + .55 * R(i, 5.7)) / count, .05 + .5 * R(i, 7.3)), turn = mul(look(w0), euler(0, 0, 45 * R(i, 2.9)));
      const wide = huge ? 4 : 2, high = huge ? 3 : i % 2 === 0 ? 2 : 1;
      for (let x = 0; x < wide; x++) for (let y = 0; y < high; y++) {
        const k0 = F(m(i, 17) + m(x, 5.3) + m(y, 11.9)), mine = hash(k0), off = [x - (wide - 1) * .5, y - (high - 1) * .5];
        const reach = long * clamp(1.06 - .24 * Math.hypot(...off) - .3 * mine, .35, 1);
        let from = .14 + .12 * mine;
        for (let k = 0; from < reach; k++) {
          const t = from / long, bit = lerp(.24, .09, t) * (.75 + .5 * hash(k0 + m(k, 2.3))), w = lerp(.095, .042, t) * p.size;
          box(0, V(S(w0, from + bit * .5), on(turn, [off[0] * w * 1.02, off[1] * w * 1.02, 0])), [w, w, bit], turn, S(w0, 3 + 2.4 * r + 3.2 * t + 1.2 * mine), .55 + .4 * mine - .12 * t, .15 + .6 * t);
          from += bit;
        }
      }
    }
    // The dark heart
    p = set.heart; count = whole(360 * p.amount);
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + .5) / count, a = i * 2.39996, deep = lerp(.5, 1, R(i, 1.9)), w = sqrt(1 - y * y);
      const s = i % 23 === 0 ? .19 : i % 6 === 0 ? .13 : lerp(.05, .095, R(i, 4.1));
      const at = S([cos(a) * w, y, sin(a) * w], .54 * p.reach * deep).map(v => round(v / .05) * .05);
      box(1, at, one(s * p.size), ID, S(unit(at), .5 + 1.1 * R(i, 6.1)), .7 + .5 * R(i, 2.3), .6);
    }
    // Pink chains
    p = set.pink; count = whole(9 * p.amount);
    for (let i = 0; i < count; i++) {
      const r = hash(add(m(i, 8.3), 1)), w0 = way(lerp(.02, .22, i / max(count - 1, 1)), -.2 - .45 * R(i, 3.7)), bend = S([-w0[1], w0[0], 0], i % 2 === 0 ? .45 : -.45), great = 2 + i * 3 % 5;
      let along = .38 + .2 * r;
      for (let k = 0; k < 11; k++) {
        const neck = k % 2 === 1 && k !== great, t = k / 10, many = k === great ? 30 : neck ? 2 : 7;
        const ball = (k === great ? .16 + .04 * r : neck ? .03 : lerp(.05, .085, hash(i * 13 + k))) * p.size;
        along += ball;
        const middle = S(V(S(w0, along), S(bend, t * t * .65)), p.reach), fly = S(w0, .9 + 3.2 * r + 1.1 * t), life = .72 + .35 * r + .12 * t;
        for (let j = 0; j < many; j++) {
          const q = i * 131 + k * 17 + j, y = 1 - 2 * (j + .5) / many, a = j * 2.39996 + i, w = sqrt(1 - y * y);
          const o = neck ? S(w0, (j - .5) * ball) : S([cos(a) * w, y, sin(a) * w], ball * .72);
          const s = neck ? .04 * p.size : k === great ? lerp(.075, .125, hash(q)) * p.size : ball * lerp(.75, 1.15, hash(q));
          box(2, V(middle, o), one(s), euler(0, 0, 24 * (R(q, 2.1) - .5)), V(fly, S(o, neck ? 0 : 2.6)), life - .2 * R(q, 3.3), .3);
        }
        along += ball;
      }
    }
    // The cream sheet
    p = set.cream;
    const lean = euler(0, 24, 32), tile = .088 * p.size, rt = sqrt(p.amount), nx = whole(20 * rt), ny = whole(14 * rt), mx = max((nx - 1) * .5, .5), my = max((ny - 1) * .5, .5);
    for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
      const u = (x - mx) / mx, v = (y - my) / my, edge = u * u * .8 + v * v * .85 + .32 * (hash(x * 7 + y * 3) - .5) + .16 * sin(x * 1.3 + y * .9);
      const px = x * 20 / nx, py = y * 14 / ny;
      if (edge > .95 || Math.hypot(px - 13.4, py - 4.6) < 2.1 || Math.hypot(px - 5.6, py - 9.4) < 1.6 || Math.hypot(px - 10, py - 10.6) < 1.1) continue;
      const ph = u * 5.2 + v * 1.4, fold = .15 * p.size * sin(ph), slope = cos(ph) * .15 * p.size * 5.2 / (mx * tile);
      box(3, V(S([-.98, .82, -.62], p.reach), on(lean, [u * mx * tile, v * my * tile, fold])), [tile * 1.02, tile * 1.02, .02 * p.size], mul(lean, euler(0, -Math.atan(slope) * 180 / PI, 0)),
        V([-1.9, 1.25, -.2], on(lean, [u * .7, v * .7, fold * 4])), .7 + .45 * hash(x * 5 + y), .45);
    }
    // Brown strings
    p = set.brown; count = whole(6 * p.amount);
    for (let i = 0; i < count; i++) {
      const w0 = way(.53 + i * .092 * 6 / count, -.45 + .17 * i * 6 / count);
      for (let k = 0; k < 26; k++) {
        const t = k / 25, s = k === 25 ? .10 : k % 6 === 5 ? .055 : .03 + .012 * hash(i * 9 + k);
        box(4, S(V(S(w0, .42 + 1.1 * t), [.05 * sin(t * 7 + i), -.36 * t * t, 0]), p.reach), one(s * p.size), ID, S(w0, .9 + 1.1 * t), .7 + .4 * t, .35);
      }
    }
    // Flecks
    p = set.fleck; count = whole(260 * p.amount);
    for (let i = 0; i < count; i++) {
      const r = hash(add(m(i, 1.7), .4)), w0 = way(i * .618, (R(i, 2.7) - .5) * 1.3);
      box(5, S(w0, lerp(.9, 2.2, r) * p.reach), one(lerp(.018, .07, R(i, 3.3) * R(i, 4.7)) * p.size), euler(360 * r, 200 * r, 0), S(w0, lerp(3.5, 8.5, r)), .5 + .55 * R(i, 5.3), .6);
    }
    // The hole
    box(6, [0, 0, 0], [.3, .3, .02], ID, [0, 0, 0], 0, 0);
    for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) {
      if (ring === 1 && j === 0) continue;
      const half = ring ? .4 : .25, thick = ring ? .03 : .05, q = euler(0, 0, 90 * k);
      box(6, on(q, [j * half * .68, half, 0]), [half * .55, thick, thick], q, [0, 0, 0], 0, 1);
    }
    const step = set.hold / 24, whiteEnds = (set.hole + set.flash) / 24;
    return { list, life: whiteEnds + (step > 0 ? Math.ceil(last / step) * step : last) };
  }

  /// Triangles for the graphics card: position, normal, face, home, move, own = 20 numbers a corner.
  function mesh(list) {
    const v = new Float32Array(list.length * 24 * 20), tris = new Uint32Array(list.length * 36);
    let o = 0, t = 0, first = 0;
    for (const b of list) for (let side = 0; side < 6; side++) {
      const ax = side >> 1, u = (ax + 1) % 3, w = (ax + 2) % 3, sign = side % 2 ? -1 : 1, no = [0, 0, 0];
      no[ax] = sign;
      const nn = on(b.turn, no);
      for (let c = 0; c < 4; c++) {
        const a = c === 1 || c === 2 ? 1 : 0, d = c >= 2 ? 1 : 0, p = [0, 0, 0];
        p[ax] = sign * .5 * b.size[ax]; p[u] = (a - .5) * b.size[u]; p[w] = (d - .5) * b.size[w];
        v.set(on(b.turn, p), o); v.set(nn, o + 3);
        v.set([a, d, b.size[u], b.size[w], ...b.home, b.part, ...b.move, b.life, b.own], o + 6);
        v[o + 19] = b.loose;
        o += 20;
      }
      const ord = sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const i of ord) tris[t++] = first + i;
      first += 4;
    }
    return { v, tris };
  }

  const held = (set, age) => { const t = age - (set.hole + set.flash) / 24, s = set.hold / 24; return max(0, s > 0 ? floor(t / s + 1e-3) * s : t); };
  root.Burst = { PARTS, defaults, build, mesh, held, hash };
})(globalThis);
