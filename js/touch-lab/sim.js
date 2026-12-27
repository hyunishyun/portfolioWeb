// What moves in the touch lab: air on a grid (for the explosion) and a hash that keeps thousands of bodies out of each other.
// No drawing here, so node can test it.
(function (root) {
  const min1 = x => Math.min(1, x);
  /// Air in a box, in metres. Heat makes it rise, a source makes it swell, hands push it. The floor is closed, the sides and the top are open.
  class Air {
    constructor(nx, ny, nz, h) {
      Object.assign(this, { nx, ny, nz, h, sx: 1, sy: nx, sz: nx * ny, n: nx * ny * nz, ox: -nx * h / 2, oz: -nz * h / 2, wind: .25, lift: 7, curl: .35, cool: .55 });
      for (const k of ['u', 'v', 'w', 't', 'u1', 'v1', 'w1', 't1', 'p', 'd', 'g', 'mass']) this[k] = new Float32Array(this.n);
      this.busy = 0;
    }
    clear() { for (const k of ['u', 'v', 'w', 't', 'p', 'g', 'mass']) this[k].fill(0); this.busy = 0; }
    /// Heat, an upward push and swelling in a ball at (x, y, z).
    feed(x, y, z, r, heat, up, swell, dt) {
      this.ball(x, y, z, r, (i, k) => { const a = k * Math.min(1, dt * 14); this.t[i] += (heat - this.t[i]) * a; this.v[i] += (up - this.v[i]) * a * .6; this.g[i] += swell * k; });
      this.busy = 6;
    }
    /// A stretch of a jet: hot air that already flies at (vx, vy, vz).
    blast(x, y, z, r, heat, vx, vy, vz, swell, dt) {
      this.ball(x, y, z, r, (i, k) => { const a = min1(k * 2) * Math.min(1, dt * 16); this.t[i] += (heat - this.t[i]) * a * .8; this.u[i] += (vx - this.u[i]) * a; this.v[i] += (vy - this.v[i]) * a; this.w[i] += (vz - this.w[i]) * a; this.g[i] += swell * k; });
      this.busy = 6;
    }
    /// A hand of radius r takes the air along.
    push(x, y, z, r, vx, vy, vz, dt) {
      this.ball(x, y, z, r, (i, k) => { const a = k * Math.min(1, dt * 12); this.u[i] += (vx - this.u[i]) * a; this.v[i] += (vy - this.v[i]) * a; this.w[i] += (vz - this.w[i]) * a; });
      this.busy = Math.max(this.busy, 2);
    }
    ball(x, y, z, r, f) {
      const { h, nx, ny, nz } = this, gx = (x - this.ox) / h - .5, gy = y / h - .5, gz = (z - this.oz) / h - .5, q = r / h, lo = (g, n) => Math.max(1, Math.ceil(g - q)), hi = (g, n) => Math.min(n - 2, Math.floor(g + q));
      for (let c = lo(gz); c <= hi(gz, nz); c++) for (let b = Math.max(0, Math.ceil(gy - q)); b <= hi(gy, ny); b++) for (let a = lo(gx); a <= hi(gx, nx); a++) {
        const s = ((a - gx) ** 2 + (b - gy) ** 2 + (c - gz) ** 2) / (q * q); if (s < 1) f(a + b * this.sy + c * this.sz, (1 - s) * (1 - s));
      }
    }
    step(dt) {
      if (this.busy <= 0) return; this.busy -= dt;
      const { nx, ny, nz, sy, sz, h, u, v, w, t, u1, v1, w1, t1, p, d, g } = this, k = dt / h, keep = Math.exp(-this.cool * dt), slow = Math.exp(-.12 * dt);
      // Every cell looks upstream for what arrives in it.
      for (let c = 1; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
        const i = a + b * sy + c * sz; let x = a - u[i] * k, y = b - v[i] * k, z = c - w[i] * k;
        x = x < 0 ? 0 : x > nx - 1.001 ? nx - 1.001 : x; y = y < 0 ? 0 : y > ny - 1.001 ? ny - 1.001 : y; z = z < 0 ? 0 : z > nz - 1.001 ? nz - 1.001 : z;
        const X = x | 0, Y = y | 0, Z = z | 0, e = x - X, f = y - Y, l = z - Z, j = X + Y * sy + Z * sz, E = 1 - e, F = 1 - f, L = 1 - l;
        const A = E * F * L, B = e * F * L, C = E * f * L, D = e * f * L, G = E * F * l, H = e * F * l, I = E * f * l, J = e * f * l, j1 = j + sy, j2 = j + sz, j3 = j2 + sy;
        u1[i] = (A * u[j] + B * u[j + 1] + C * u[j1] + D * u[j1 + 1] + G * u[j2] + H * u[j2 + 1] + I * u[j3] + J * u[j3 + 1]) * slow;
        v1[i] = (A * v[j] + B * v[j + 1] + C * v[j1] + D * v[j1 + 1] + G * v[j2] + H * v[j2 + 1] + I * v[j3] + J * v[j3 + 1]) * slow;
        w1[i] = (A * w[j] + B * w[j + 1] + C * w[j1] + D * w[j1 + 1] + G * w[j2] + H * w[j2 + 1] + I * w[j3] + J * w[j3 + 1]) * slow;
        t1[i] = (A * t[j] + B * t[j + 1] + C * t[j1] + D * t[j1 + 1] + G * t[j2] + H * t[j2 + 1] + I * t[j3] + J * t[j3 + 1]) * keep;
      }
      // Heat rises; small whirls that the grid would lose are given back.
      for (let c = 2; c < nz - 2; c++) for (let b = 1; b < ny - 2; b++) for (let a = 2; a < nx - 2; a++) {
        const i = a + b * sy + c * sz; d[i] = Math.hypot(w1[i + sy] - w1[i - sy] - v1[i + sz] + v1[i - sz], u1[i + sz] - u1[i - sz] - w1[i + 1] + w1[i - 1], v1[i + 1] - v1[i - 1] - u1[i + sy] + u1[i - sy]);
      }
      const eps = this.curl * dt / h;
      for (let c = 2; c < nz - 2; c++) for (let b = 1; b < ny - 2; b++) for (let a = 2; a < nx - 2; a++) {
        const i = a + b * sy + c * sz; v1[i] += t1[i] * this.lift * dt; u1[i] += t1[i] * this.wind * dt * Math.min(3, b * h);
        if (d[i] < .02) continue;
        let X = d[i + 1] - d[i - 1], Y = d[i + sy] - d[i - sy], Z = d[i + sz] - d[i - sz]; const m = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) + 1e-4); X *= m; Y *= m; Z *= m;
        const wx = w1[i + sy] - w1[i - sy] - v1[i + sz] + v1[i - sz], wy = u1[i + sz] - u1[i - sz] - w1[i + 1] + w1[i - 1], wz = v1[i + 1] - v1[i - 1] - u1[i + sy] + u1[i - sy];
        u[i] = (Y * wz - Z * wy) * eps * h * 5; v[i] = (Z * wx - X * wz) * eps * h * 5; w[i] = (X * wy - Y * wx) * eps * h * 5; u1[i] += u[i]; v1[i] += v[i]; w1[i] += w[i];
      }
      // What flows in must flow out, but for the swelling of the source.
      for (let c = 1; c < nz - 1; c++) for (let a = 1; a < nx - 1; a++) for (let b = 0; b < ny - 1; b++) {
        const i = a + b * sy + c * sz, under = b ? v1[i - sy] : -v1[i]; d[i] = (u1[i + 1] - u1[i - 1] + v1[i + sy] - under + w1[i + sz] - w1[i - sz]) * .5 * h - g[i] * h * h;
      }
      const om = 1.7 / 6;
      for (let q = 0; q < 9; q++) for (let red = 0; red < 2; red++) for (let c = 1; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 1 + ((b + c + red) & 1); a < nx - 1; a += 2) {
        const i = a + b * sy + c * sz; p[i] += om * (p[i + 1] + p[i - 1] + p[i + sy] + (b ? p[i - sy] : p[i]) + p[i + sz] + p[i - sz] - d[i] - 6 * p[i]);
      }
      const s = .5 / h;
      for (let c = 1; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
        const i = a + b * sy + c * sz; u[i] = u1[i] - (p[i + 1] - p[i - 1]) * s; v[i] = v1[i] - (p[i + sy] - (b ? p[i - sy] : p[i])) * s; w[i] = w1[i] - (p[i + sz] - p[i - sz]) * s; t[i] = t1[i]; if (!b && v[i] < 0) v[i] = 0;
      }
      g.fill(0);
    }
    /// The air at a place: out = [u, v, w, heat, crowd].
    at(x, y, z, out) {
      const { nx, ny, nz, sy, sz, h, u, v, w, t, mass: q } = this; x = (x - this.ox) / h - .5; y = y / h - .5; z = (z - this.oz) / h - .5;
      const top = y > ny - 2.01; x = x < 1 ? 1 : x > nx - 2.01 ? nx - 2.01 : x; y = y < 0 ? 0 : top ? ny - 2.01 : y; z = z < 1 ? 1 : z > nz - 2.01 ? nz - 2.01 : z; // the outermost cells always stand still, so past the sides the air is that of the last moving ones
      const X = x | 0, Y = y | 0, Z = z | 0, e = x - X, f = y - Y, l = z - Z, j = X + Y * sy + Z * sz, E = 1 - e, F = 1 - f, L = 1 - l;
      const A = E * F * L, B = e * F * L, C = E * f * L, D = e * f * L, G = E * F * l, H = e * F * l, I = E * f * l, J = e * f * l, j1 = j + sy, j2 = j + sz, j3 = j2 + sy;
      const g = s => A * s[j] + B * s[j + 1] + C * s[j1] + D * s[j1 + 1] + G * s[j2] + H * s[j2 + 1] + I * s[j3] + J * s[j3 + 1];
      out[0] = g(u); out[1] = g(v); out[2] = g(w); out[3] = g(t); out[4] = g(q); return out;
    }
    /// Counts how much stands in each cell, so that a cube knows if it is inside the cloud or on its skin.
    crowd(pos, size, n) {
      const { mass, nx, ny, nz, h, sy, sz } = this, v = 1 / (h * h * h); mass.fill(0);
      for (let i = 0; i < n; i++) { const s = size[i]; if (s <= 0) continue; const a = (pos[i * 3] - this.ox) / h | 0, b = pos[i * 3 + 1] / h | 0, c = (pos[i * 3 + 2] - this.oz) / h | 0; if (a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz) mass[a + b * sy + c * sz] += s * s * s * v; }
    }
  }

  /// Bodies in cells of one size, found again by where they are. 'each' gets every pair that shares or touches a cell, once.
  class Hash {
    constructor(max, cell) { this.cell = cell; this.size = 1 << 15; this.head = new Int32Array(this.size); this.next = new Int32Array(max); }
    key(a, b, c) { return ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & (this.size - 1); }
    fill(pos, n, alive) { const { head, next, cell } = this; head.fill(-1); for (let i = 0; i < n; i++) { if (alive[i] <= 0) continue; const k = this.key(Math.floor(pos[i * 3] / cell), Math.floor(pos[i * 3 + 1] / cell), Math.floor(pos[i * 3 + 2] / cell)); next[i] = head[k]; head[k] = i; } }
    /// Pushes overlapping bodies apart by 'k' of the overlap. 'touch(i, j)' is told who met.
    part(pos, rad, n, k, touch) {
      const { head, next, cell } = this;
      for (let i = 0; i < n; i++) {
        const r = rad[i]; if (r <= 0) continue; const I = i * 3; let x = pos[I], y = pos[I + 1], z = pos[I + 2]; const a = Math.floor(x / cell), b = Math.floor(y / cell), c = Math.floor(z / cell);
        let met = 0;
        for (let q = 0; q < 27 && met < 14; q++) for (let j = head[this.key(a + q % 3 - 1, b + (q / 3 | 0) % 3 - 1, c + (q / 9 | 0) - 1)]; j >= 0; j = next[j]) {
          if (j <= i) continue; const J = j * 3, dx = x - pos[J], dy = y - pos[J + 1], dz = z - pos[J + 2], s = dx * dx + dy * dy + dz * dz, R = r + rad[j]; if (s >= R * R || s < 1e-10) continue;
          const d = Math.sqrt(s), m = k * (R - d) / d, wj = r * r / (r * r + rad[j] * rad[j]), wi = 1 - wj; met++;
          x += dx * m * wi; y += dy * m * wi; z += dz * m * wi; pos[J] -= dx * m * wj; pos[J + 1] -= dy * m * wj; pos[J + 2] -= dz * m * wj; if (touch) touch(i, j);
        }
        pos[I] = x; pos[I + 1] = y; pos[I + 2] = z;
      }
    }
  }

  /// Numbers that come out the same every time.
  const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /// A smooth wind that goes nowhere in the end: whirls of about 1 / f metres.
  function whirl(x, y, z, t, f, out) {
    x *= f; y *= f; z *= f; const s = Math.sin, c = Math.cos;
    out[0] = c(y * 1.1 + t * .7 + s(z * 1.3)) - s(z * 1.7 - t * .5 + c(y * .8)); out[1] = c(z * 1.2 - t * .6 + s(x * 1.5)) - s(x * 1.4 + t * .4 + c(z * .9)); out[2] = c(x * 1.3 + t * .5 + s(y * 1.2)) - s(y * 1.6 - t * .7 + c(x * 1.1)); return out;
  }
  const api = { Air, Hash, dice, whirl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TouchSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
