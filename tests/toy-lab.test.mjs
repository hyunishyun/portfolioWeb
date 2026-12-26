import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/toy-lab/toy.js';

const { POSES, defaults, read, rows, Toy } = globalThis.ToyLab, S = defaults();
const load = name => { const b = readFileSync(new URL(`../media/breakable/toy-lab/${name}.bin`, import.meta.url)); return read(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const front = [0, 0, -1], run = (toy, s, look = S) => { for (let i = 0; i < s * 60; i++) toy.step(look, 1 / 60, null); };
const chest = toy => toy.pick([.03, 1.35, 5], front);

test('every soldier is whole: each corner is one of its points, its feet near the ground', () => {
  for (const p of POSES) {
    const s = load(p); assert.ok(s.tris.every(i => i * 3 < s.at.length), p); assert.ok(s.top > 1.5 && s.top < 2.5, p);
    assert.ok(rows(s, 4608, .021).list.length / 6 > 3000, p);
  }
});
test('a hit melts only the part round it, and the points come from there', () => {
  const toy = Toy(load('rifle')), at = chest(toy); assert.ok(at); toy.shoot(S, at, front, [1, 0, 0]);
  const g = toy.groups[0]; assert.ok(g.n > 800 && g.n <= S.points, String(g.n));
  for (let i = 0; i < g.n; i++) assert.ok(Math.hypot(g.rest[i * 3] - at[0], g.rest[i * 3 + 1] - at[1], g.rest[i * 3 + 2] - at[2]) < .45);
  assert.equal(toy.whole, null);
});
test('they run down first, then burst, and all of them go', () => {
  const toy = Toy(load('rifle')); toy.shoot(S, chest(toy), front, [1, 0, 0]); const g = toy.groups[0];
  run(toy, .35); let held = 0, down = 0; for (let i = 0; i < g.n; i++) if (g.off[i] < 0) { held++; if (g.x[i * 3 + 1] < g.rest[i * 3 + 1] - .02) down++; }
  assert.ok(held > g.n * .5 && down > held * .3, `${held} held, ${down} running`);
  run(toy, 5); assert.equal(toy.busy, false);
});
test('through a hole one hits what is behind it', () => {
  const toy = Toy(load('rifle')), at = chest(toy); toy.shoot(S, at, front, [1, 0, 0]); const next = chest(toy);
  assert.ok(!next || next[2] < at[2] - .02);
});
test('the last hit breaks it, the number of hits is a setting', () => {
  for (const hits of [1, 4, 12]) {
    const look = { ...S, hits }, toy = Toy(load('kneel')); let n = 0;
    for (; n < 20 && !toy.whole; n++) { const x = toy.pick([.02 * (n % 5) - .04, .4 + .08 * n, 5], front) || [0, 1, 0]; toy.shoot(look, x, front, [1, 0, 0]); run(toy, .1, look); }
    assert.equal(n, hits); run(toy, 6, look); assert.equal(toy.busy, false);
  }
});
test('the ends of every slider keep the numbers finite', () => {
  const page = readFileSync(new URL('../devlog/breakable-toy-lab.html', import.meta.url), 'utf8'), out = new Float32Array(10 * 80000);
  const sliders = [...page.matchAll(/\['(\w+)', '[^']+', '[^']*', (-?[\d.]+), (-?[\d.]+), [\d.]+(?:, (\d+))?\]/g)]; assert.ok(sliders.length > 35, String(sliders.length));
  const shape = load('tree');
  for (const [, k, lo, hi, f = 1] of sliders) for (const v of [lo / f, hi / f]) {
    const look = { ...S, [k]: v }, toy = Toy(shape), at = chest(toy); assert.ok(k in S, k);
    toy.shoot(look, at, front, [1, 0, 0]); run(toy, .5, look); toy.shatter(look, at, front, [1, 0, 0]); run(toy, .5, look);
    const n = toy.fill(look, out); for (let i = 0; i < n * 10; i++) if (!Number.isFinite(out[i]) || Math.abs(out[i]) > 200) assert.fail(`${k} = ${v}: ${out[i]}`);
  }
});
test('strength and room hold the points back', () => {
  const far = look => { const toy = Toy(load('rifle')); toy.shoot(look, chest(toy), front, [1, 0, 0]); const g = toy.groups[0]; let most = 0; for (let k = 0; k < 150; k++) { toy.step(look, 1 / 60, null); for (let i = 0; i < g.n; i++) most = Math.max(most, Math.abs(g.x[i * 3] - g.rest[i * 3])); } return most; };
  const wild = far({ ...S, power: 1, loose: 1, room: 6 }), calm = far(S), none = far({ ...S, power: 0, swirl: 0 });
  assert.ok(calm < wild * .7 && none < .4, `${wild} ${calm} ${none}`);
});
test('colours: unturned they are those that were set, without colour they are grey', () => {
  const { colours } = globalThis.ToyLab, near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  assert.ok(near(colours(S).mid, [S.mid.r, S.mid.g, S.mid.b])); const g = colours({ ...S, colour: 0 }).mid; assert.ok(near(g, [g[0], g[0], g[0]]));
  assert.ok(!near(colours({ ...S, hue: 90 }).mid, colours(S).mid));
});

// ---------- the soldier that is points through and through ----------
const { Solid, stuff, holds } = globalThis.ToyLab, F = { ...S, full: 1, grain: .034 }, away = [0, 0, -1];
test('it is filled: points inside every soldier, all of them held by the ground', () => {
  for (const p of POSES) {
    const shape = load(p), f = stuff(shape, .034); assert.ok(f.n - f.outer > f.outer * .35, `${p}: ${f.outer} outside, ${f.n - f.outer} inside`);
    assert.ok(holds(f, null).every(v => v), p); assert.ok(f.depth.every(d => d >= 0), p);
    for (let i = 0; i < f.n; i++) { const y = f.list[i * 6 + 1]; assert.ok(y > -.1 && y < shape.top + .02, p); }
  }
});
test('a hit takes out what is round it; the rest shakes, stays and swings back', () => {
  const toy = Solid(load('rifle'), F), look = { ...F, breathe: 0 }, at = chest(toy); toy.shoot(look, at, front, [1, 0, 0]); const g = toy.points, had = toy.left;
  assert.ok(had > .7 && had < 1, String(had)); let shook = 0;
  for (let k = 0; k < 400; k++) { toy.step(look, 1 / 60, null, null); for (let i = 0; i < g.n; i++) if (!toy.gone[i]) shook = Math.max(shook, Math.abs(g.x[i * 3 + 2] - g.rest[i * 3 + 2])); }
  assert.ok(shook > .004 && shook < .2, String(shook));
  for (let i = 0; i < g.n; i++) if (!toy.gone[i]) assert.ok(Math.hypot(g.x[i * 3] - g.rest[i * 3], g.x[i * 3 + 1] - g.rest[i * 3 + 1], g.x[i * 3 + 2] - g.rest[i * 3 + 2]) < .002);
  assert.equal(toy.moving, false);
});
test('what no longer stands on anything falls, and at the end all of it', () => {
  const look = { ...F, hold: 0, crumble: 0, bite: .3, drip: 0 }, toy = Solid(load('tree'), look), g = toy.points; const knee = toy.pick([0, .45, 5], away) || toy.pick([.08, .45, 5], away) || toy.pick([-.08, .45, 5], away);
  assert.ok(knee); toy.shoot(look, knee, front, [1, 0, 0]); assert.equal(toy.whole, null);
  for (let i = 0; i < g.n; i++) if (g.rest[i * 3 + 1] > 1) assert.ok(toy.gone[i]);
  for (let k = 0; k < 90; k++) toy.step(look, 1 / 60, null, null); let low = 0, all = 0; for (let i = 0; i < g.n; i++) if (g.rest[i * 3 + 1] > 1) { all++; if (g.x[i * 3 + 1] < g.rest[i * 3 + 1] - .3) low++; } assert.ok(low > all * .9);
  const other = Solid(load('tree'), F); let n = 0; while (!other.whole && n < 60) { const h = other.pick([.03 * (n % 5) - .06, .3 + .05 * (n % 25), 5], front); if (h) other.shoot(F, h, front, [1, 0, 0]); n++; } assert.ok(other.whole);
});
test('it gives way under the pointer', () => {
  const toy = Solid(load('rifle'), F), at = chest(toy), g = toy.points; for (let k = 0; k < 40; k++) toy.step(F, 1 / 60, null, { at, push: [0, 0, 0] }); let most = 0;
  for (let i = 0; i < g.n; i++) most = Math.max(most, Math.hypot(g.x[i * 3] - g.rest[i * 3], g.x[i * 3 + 1] - g.rest[i * 3 + 1])); assert.ok(most > .02 && most < .3, String(most));
});
test('its sliders too keep the numbers finite', () => {
  const page = readFileSync(new URL('../devlog/breakable-toy-lab.html', import.meta.url), 'utf8'), out = new Float32Array(10 * 80000), shape = load('headstand');
  for (const [, k, lo, hi, f = 1] of page.matchAll(/\['(\w+)', '[^']+', '[^']*', (-?[\d.]+), (-?[\d.]+), [\d.]+(?:, (\d+))?\]/g)) for (const v of [lo / f, hi / f]) {
    const look = { ...F, [k]: v }, toy = Solid(shape, look), at = toy.pick([0, .9, 5], away) || [0, .9, 0], hand = { at, push: [6, 6, 6] }, go = s => { for (let i = 0; i < s * 60; i++) toy.step(look, 1 / 60, null, hand); };
    toy.shoot(look, at, front, [1, 0, 0]); go(.4); toy.shatter(look, at, front, [1, 0, 0]); go(.3);
    const n = toy.fill(look, out); for (let i = 0; i < n * 10; i++) if (!Number.isFinite(out[i]) || Math.abs(out[i]) > 200) assert.fail(`${k} = ${v}: ${out[i]}`);
  }
});
test('a slow computer takes longer steps, and the points still swing back', () => {
  const look = { ...F, stiff: 3, wobble: 1, breathe: 0 }, toy = Solid(load('rifle'), look), g = toy.points; toy.shoot(look, chest(toy), front, [1, 0, 0]); let most = 0;
  for (let k = 0; k < 400; k++) { toy.step(look, 1 / 40, null, null); for (let i = 0; i < g.n; i++) if (!toy.gone[i]) most = Math.max(most, Math.abs(g.x[i * 3] - g.rest[i * 3])); } assert.ok(most < .2, String(most));
});
