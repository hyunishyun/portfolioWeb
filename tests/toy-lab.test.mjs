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
  const page = readFileSync(new URL('../devlog/breakable-toy-lab.html', import.meta.url), 'utf8'), out = new Float32Array(9 * 40000);
  const sliders = [...page.matchAll(/\['(\w+)', '[^']+', '[^']*', (-?[\d.]+), (-?[\d.]+), [\d.]+(?:, (\d+))?\]/g)]; assert.ok(sliders.length > 35, String(sliders.length));
  const shape = load('tree');
  for (const [, k, lo, hi, f = 1] of sliders) for (const v of [lo / f, hi / f]) {
    const look = { ...S, [k]: v }, toy = Toy(shape), at = chest(toy); assert.ok(k in S, k);
    toy.shoot(look, at, front, [1, 0, 0]); run(toy, .5, look); toy.shatter(look, at, front, [1, 0, 0]); run(toy, .5, look);
    const n = toy.fill(look, out); for (let i = 0; i < n * 9; i++) if (!Number.isFinite(out[i]) || Math.abs(out[i]) > 200) assert.fail(`${k} = ${v}: ${out[i]}`);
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
