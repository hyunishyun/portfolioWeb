// The touch lab without a screen: how the air and the bodies behave. Run: node --test tests/
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
await import('../js/touch-lab/sim.js'); const { Air, Hash, dice } = globalThis.TouchSim;
const D = 1 / 30, highest = a => { let top = 0; for (let i = 0; i < a.n; i++) if (a.t[i] > .05) top = Math.max(top, ((i / a.nx | 0) % a.ny + .5) * a.h); return top; };
const burn = (air, n, f) => { for (let i = 0; i < n; i++) { air.feed(0, .12, 0, .22, 1, 2.2, 9, D); f?.(i); air.step(D); } };

test('heat rises, and all numbers stay sane', () => { const a = new Air(24, 32, 24, .1); burn(a, 12); const low = highest(a); burn(a, 25); assert.ok(highest(a) > low + .4); for (const k of ['u', 'v', 'w', 't', 'p']) assert.ok(a[k].every(Number.isFinite), k); });
test('nothing blows through the floor', () => { const a = new Air(24, 32, 24, .1); burn(a, 30); for (let z = 0; z < a.nz; z++) for (let x = 0; x < a.nx; x++) assert.ok(a.v[x + z * a.sz] >= 0); });
test('a hand that sweeps takes the smoke along', () => {
  const side = push => { const a = new Air(24, 32, 24, .1); burn(a, 30); for (let i = 0; i < 12; i++) { if (push) a.push(-.4 + i * .06, .9, 0, .4, 3, 0, 0, D); a.step(D); } let m = 0, s = 0; for (let i = 0; i < a.n; i++) { s += a.t[i]; m += a.t[i] * (i % a.nx); } return m / s; };
  assert.ok(side(true) > side(false) + .5);
});
test('a very hard blast does not run away', () => { const a = new Air(24, 32, 24, .1); for (let i = 0; i < 90; i++) { a.feed(0, .12, 0, .3, 1, 8, 80, D); a.push(.2, .5, 0, .4, -6, 6, 6, D); a.step(D); } assert.ok(a.u.every(x => Math.abs(x) < 60)); });
test('a jet flies where it points, spreads on the floor and never goes under it', () => {
  const o = [0, 0, 0, 0, 0], jet = (y, dx, dy, dz) => { const a = new Air(40, 28, 40, .1); for (let i = 0; i < 45; i++) { for (const d of [.1, .4, .7, 1]) if (y + dy * d > .06) a.blast(dx * d, y + dy * d, dz * d, .2, 1, dx * 6, dy * 6, dz * 6, 5, D); a.step(D); } assert.ok(a.u.every(x => Math.abs(x) < 40)); return a; };
  const flat = jet(1, 0, 0, -1); assert.ok(flat.at(0, 1, -1.4, o)[2] < -1.5, 'blows ahead'); assert.ok(Math.abs(o[0]) < .8, 'not to the side');
  const down = jet(1, 0, -1, 0); assert.ok(down.at(.5, .1, 0, o)[0] > .4 && down.at(-.5, .1, 0, o)[0] < -.4, 'runs out along the floor'); for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) assert.ok(down.v[x + z * down.sz] >= 0);
});
test('air at rest costs nothing', () => { const a = new Air(24, 32, 24, .1); a.step(D); assert.ok(a.v.every(x => x === 0)); });
test('bodies come apart and nobody is lost', () => {
  const n = 400, r = dice(1), pos = Float32Array.from({ length: n * 3 }, () => r() * .3), rad = new Float32Array(n).fill(.02), h = new Hash(n, .05), over = () => { let s = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s += Math.max(0, .04 - Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2])); return s; };
  const was = over(); for (let i = 0; i < 30; i++) { h.fill(pos, n, rad); h.part(pos, rad, n, .5); } assert.ok(over() < was * .1, `${was} ${over()}`); assert.ok(pos.every(Number.isFinite));
});
test('every file the page asks for is there', () => { const page = fs.readFileSync(new URL('../devlog/breakable-touch-lab.html', import.meta.url), 'utf8'); for (const [, f] of page.matchAll(/src="\.\.\/([^"?]+)/g)) assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), f); });
