import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/toy-lab/toy.js';
import '../js/toy-lab/blade.js';

const { STYLES, MOTION, defaults, read, styled, styleOf, Toy, Solid } = globalThis.ToyLab, { Blade, SIZE, REST } = globalThis.ToyBlade, F = { ...defaults(), full: 1 }, front = [0, 0, -1], eye = [0, 1, 5];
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
test('never more than three flashes a second, however wildly one cuts', () => {
  const b = Blade(); let was = 0, flashes = 0; for (let i = 0; i < 600; i++) { b.hold([0, 1, 0], [0, 0, 0], true); b.strike([0, 1, 0], [.1, 1, 0]); if (b.flash > was + .2) flashes++; b.step(F, 1 / 60); was = b.flash; }
  assert.ok(REST > 1 / 3 && flashes <= 30, String(flashes));
});
test('a charge only ever gets brighter, and is told how far it came', () => {
  const b = Blade(), out = new Float32Array(SIZE * 72000), sum = () => b.lamps(F, 6).reduce((s, l) => s + l[3], 0); b.load([.5, 1.6, 0], [.6, .5, .2], [1, 0, 0]); let last = 0;
  for (let i = 0; i < 60 * F.charge + 5; i++) { b.step(F, 1 / 60); const now = sum(); assert.ok(now > last * .97 && now - last < .2, `${last} to ${now}`); last = now; }
  const n = b.fill(F, out); assert.ok(n > 0 && n < 72000 && finite(out, n * SIZE)); assert.equal(b.release(), 1);
  for (let i = 0; i < 60; i++) b.step(F, 1 / 60); assert.ok(b.lamps(F, 6).length <= 1);
});
test('half a charge is half as strong', () => { const b = Blade(); b.load([0, 1, 0], [0, 0, 0], [1, 0, 0]); for (let i = 0; i < 30 * F.charge; i++) b.step(F, 1 / 60); assert.ok(Math.abs(b.release() - .5) < .03); });
test('the liquid is there only while it charges and just after, and keeps to its room', () => {
  const b = Blade(), full = { ...F, goo: 60 }, out = new Float32Array(10 * 4000); b.hold([0, 1, 0], [0, 0, 0], false); b.step(full, 1 / 60); assert.equal(b.goo(full, out), 0);
  b.load([.5, 1.6, 0], [.6, .5, .2], [1, 0, 0]); let most = 0;
  for (let i = 0; i < 200; i++) { b.step(full, 1 / 60); const n = b.goo(full, out); assert.ok(n > 20 && n < 4000 && finite(out, n * 10), String(n)); for (let k = 0; k < n; k++) for (const [at, r] of [[0, 3], [4, 7]]) { assert.ok(out[k * 10 + r] >= 0 && out[k * 10 + r] < .15); most = Math.max(most, Math.hypot(out[k * 10 + at] - .55, out[k * 10 + at + 1] - 1, out[k * 10 + at + 2])); } }
  assert.ok(most > .6 && most < 4, String(most)); b.release(); b.step(full, 1 / 60); assert.ok(b.goo(full, out) > 80); for (let i = 0; i < 150; i++) b.step(full, 1 / 60); assert.equal(b.goo(full, out), 0);
});
test('what the sword leaves behind fades: the oldest of its trail first, at the end the blade too', () => {
  const b = Blade(), out = new Float32Array(SIZE * 72000), light = () => { const n = b.fill(F, out); let s = 0; for (let i = 0; i < n; i++) s += out[i * SIZE + 8]; return s; };
  for (let i = 0; i < 20; i++) { b.hold([i * .05, 1, 0], [i * .05, 0, 0], true); b.step(F, 1 / 60); } let last = Infinity;
  const side = far => { const n = b.fill(F, out); let s = 0; for (let i = 0; i < n; i++) if (far ? out[i * SIZE] < .3 : out[i * SIZE] > .5 && out[i * SIZE] < .8) s = Math.max(s, out[i * SIZE + 8]); return s; }; assert.ok(side(true) < side(false));
  for (let k = 0; k < 8; k++) { for (let i = 0; i < 12; i++) b.step(F, 1 / 60); const now = light(); assert.ok(now < last || now === 0, `${now} after ${last}`); last = now; }
  for (let i = 0; i < 60; i++) b.step(F, 1 / 60); assert.equal(light(), 0); assert.equal(b.busy, false);
});
