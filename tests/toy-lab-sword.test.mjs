import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/toy-lab/toy.js';
import '../js/toy-lab/blade.js';

const { STYLES, MOTION, defaults, read, styled, styleOf, Toy, Solid } = globalThis.ToyLab, { Blade, hilt, SIZE, REST } = globalThis.ToyBlade, F = { ...defaults(), full: 1 }, front = [0, 0, -1], eye = [0, 1, 5];
const load = name => { const b = readFileSync(new URL(`../media/breakable/toy-lab/${name}.bin`, import.meta.url)); return read(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, rifle = load('rifle');
const ray = (x, y) => { const v = [x - eye[0], y - eye[1], -eye[2]], l = Math.hypot(...v); return v.map(c => c / l); };
const finite = (out, n) => { for (let i = 0; i < n; i++) if (!Number.isFinite(out[i])) return false; return true; };

for (const make of [Toy, Solid]) test(`every way to burst ends, with real numbers: ${make.name}`, () => {
  for (const name in STYLES) {
    const look = { ...styled({ ...F, full: make === Solid ? 1 : 0, points: 600, grain: .034 }, name) }; assert.equal(styleOf(look), name);
    const toy = make(rifle, look), out = new Float32Array(10 * 80000), at = toy.pick([.03, 1.35, 5], front); toy.shoot(look, at, front, [1, 0, 0]);
    for (let i = 0; i < 20; i++) toy.step(look, 1 / 30, null); toy.shatter(look, at, front, [1, 0, 0]);
    for (let i = 0; i < 40; i++) toy.step(look, 1 / 30, null); assert.ok(finite(out, toy.fill(look, out) * 10), name);
    for (let i = 0; i < 260; i++) toy.step(look, 1 / 20, null); assert.equal(toy.busy, false, name);
  }
});
test('a way to burst changes how it bursts and nothing else', () => {
  const look = { ...F, size: .4, hue: 90 }; for (const name in STYLES) { const s = styled(look, name); for (const k in look) if (!MOTION.includes(k)) assert.deepEqual(s[k], look[k], `${name} ${k}`); for (const k in STYLES[name]) assert.ok(MOTION.includes(k), k); }
});
test('ridden down, all of it goes at once and forwards', () => {
  const toy = Solid(rifle, F), g = toy.points; toy.shatter(F, [0, 1, 0], front, [1, 0, 0], 14); for (let i = 0; i < 6; i++) toy.step(F, 1 / 60, null); let ahead = 0;
  for (let i = 0; i < g.n; i++) if (g.off[i] >= 0 && g.x[i * 3 + 2] < g.rest[i * 3 + 2] - .2) ahead++; assert.ok(ahead > g.n * .9, `${ahead} of ${g.n}`);
});
test('the sword takes the upper part off in one piece, which bursts a little later', () => {
  const look = { ...F, breathe: 0 }, toy = Solid(rifle, look), g = toy.points; let met = null;
  for (let i = 0; i < 10; i++) met = toy.slash(look, eye, ray(-1 + i * .2, 1), ray(-.8 + i * .2, 1)) || met;
  assert.ok(met && met.left > .2 && met.left < .8, String(met?.left)); assert.equal(toy.whole, null);
  for (let i = 0; i < g.n; i++) assert.equal(toy.gone[i], g.rest[i * 3 + 1] > .9 ? toy.gone[i] : 0);
  for (let i = 0; i < 12; i++) toy.step(look, 1 / 60, null); const up = []; for (let i = 0; i < g.n; i++) if (g.rest[i * 3 + 1] > 1.3) up.push(i); assert.ok(up.length > 500);
  for (let k = 1; k < up.length; k += 37) { const d = f => Math.hypot(f[up[k] * 3] - f[up[0] * 3], f[up[k] * 3 + 1] - f[up[0] * 3 + 1], f[up[k] * 3 + 2] - f[up[0] * 3 + 2]); assert.ok(Math.abs(d(g.x) - d(g.rest)) < .03); }
  for (let i = 0; i < 400; i++) toy.step(look, 1 / 60, null); assert.equal(toy.busy, false);
});
test('beside the soldier it cuts nothing', () => { const toy = Solid(rifle, F); assert.equal(toy.slash(F, eye, ray(2, 1), ray(3, 1)), null); assert.equal(toy.left, 1); });
test('the cut glows and cools, and leaves the rest of the soldier alone', () => {
  const look = { ...F, breathe: 0 }, toy = Solid(rifle, look), g = toy.points; for (let i = 0; i < 10; i++) toy.slash(look, eye, ray(-1 + i * .2, 1), ray(-.8 + i * .2, 1));
  for (let i = 0; i < g.n; i++) if (g.rest[i * 3 + 1] < .6) assert.equal(g.cut[i], 0);
  const mean = () => { let s = 0, n = 0; for (let i = 0; i < g.n; i++) if (g.cut[i] === 1) { s += g.hot[i]; n++; } assert.ok(n > 50, String(n)); return s / n; }; let last = mean(); assert.ok(last > .95);
  for (let k = 0; k < 6; k++) { for (let i = 0; i < 20; i++) toy.step(look, 1 / 60, null); const now = mean(); assert.ok(now < last); last = now; } assert.ok(last < .08, String(last));
});
const up = [0, 1, 0], swept = n => new Float32Array(SIZE * n);
test('never more than three flashes a second, however wildly one cuts', () => {
  const b = Blade(); let was = 0, flashes = 0; for (let i = 0; i < 600; i++) { b.hold([0, 0, 0], up, true); b.strike(F, [0, 1, 0], [.1, 1, 0]); if (b.flash > was + .2) flashes++; b.step(F, 1 / 60); was = b.flash; }
  assert.ok(REST > 1 / 3 && flashes <= 30, String(flashes));
});
test('the light shoots out of the hilt, goes back when the sword rests, and then all of it is gone', () => {
  const b = Blade(); assert.equal(b.rod(F), null); b.hold([0, 1, 0], up, false); let last = 0;
  for (let i = 0; i < 15; i++) { b.step(F, 1 / 60); const l = b.tip[1] - 1; assert.ok(l >= last && l <= F.long + 1e-9); last = l; } assert.ok(last > F.long * .99); assert.equal(b.rod(F).r, F.thick / 2);
  for (let i = 0; i < 50; i++) b.step(F, 1 / 60); assert.equal(b.out, 1); for (let i = 0; i < 50; i++) b.step(F, 1 / 60); assert.equal(b.rod(F), null); for (let i = 0; i < 120; i++) b.step(F, 1 / 60); assert.equal(b.busy, false); assert.equal(b.hand, null);
});
test('a swing leaves a fan, brightest at the blade, that is gone in a moment; held still there is none', () => {
  const b = Blade(), to = swept(1500), go = a => [Math.sin(a), Math.cos(a), 0]; for (let i = 0; i < 20; i++) { b.hold([0, 0, 0], go(i * .1), false); b.step(F, 1 / 60); }
  const n = b.fan(F, to); assert.ok(n > 30 && n <= 1500 && finite(to, n * SIZE)); assert.ok(to[(n - 1) * SIZE + 3] > .3 && to[3] < .05, `${to[3]} to ${to[(n - 1) * SIZE + 3]}`);
  for (let i = 0; i < 12; i++) b.step(F, 1 / 60); assert.equal(b.fan(F, to), 0); assert.equal(b.out, 1);
  const c = Blade(); for (let i = 0; i < 60; i++) { c.hold([0, 0, 0], up, false); c.step(F, 1 / 60); } const m = c.fan(F, to); for (let i = 0; i < m; i++) assert.ok(to[i * SIZE + 3] < .01);
});
test('sparks fly from the cut, fall and go out; the lights are few', () => {
  const b = Blade(), to = new Float32Array(8 * 264); for (let i = 0; i < 90; i++) { b.hold([0, 1, 0], up, true); b.strike({ ...F, sparks: 30 }, [0, 1, 0], [.1, 1, 0]); b.step(F, 1 / 60); assert.ok(b.lamps(F, 5).length <= 5); } const n = b.hot(to); assert.ok(n > 20 && n <= 264 && finite(to, n * 8));
  for (let i = 0; i < 200; i++) b.step(F, 1 / 60); assert.equal(b.hot(to), 0); assert.equal(b.busy, false);
});
test('the hilt is closed round, with the light at its top', () => { const h = hilt(); assert.equal(h.length % 21, 0); let top = -1; for (let i = 0; i < h.length; i += 7) { top = Math.max(top, h[i + 1]); assert.ok(Math.abs(Math.hypot(h[i + 3], h[i + 4], h[i + 5]) - 1) < 1e-4); } assert.equal(top, 0); });
