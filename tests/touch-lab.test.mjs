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

// ---------- what is held and fired, without a graphics card ----------
globalThis.window = globalThis; for (const f of ['gl', 'scenes', 'weapons', 'rain']) await import(`../js/touch-lab/${f}.js`);
const gl = new Proxy({}, { get: () => () => ({}) }), stage = { gl, program: () => ({ at: {} }), mesh: () => ({}), many: (m, wide, n) => Object.assign(m, { data: new Float32Array(n * wide * 4), count: 0 }), send(m, n) { m.count = n; }, set() {}, use() {}, draw() {} };
const aim = { on: true, down: true, real: true, from: [0, 1, 1.2], dir: [0, 0, -1], home: [0, 0, -1], p: [0, 1, 1.2], v: [0, 0, 0] }, off = { ...aim, on: false, down: false };
const shoot = (key, n = 90, hand = aim) => { const s = globalThis.TouchScenes.find(d => d.key === key).make(stage); s.reset(); for (let i = 0; i < n; i++) s.step(1 / 60, [hand, off], false); return s; };
test('beads fly ahead, stay in the room and rest on the floor', () => { const s = shoot('beadgun', 150); let n = 0, ahead = 0; for (let i = 0; i < s.age.length; i++) if (s.age[i] >= 0) { n++; const [x, y, z] = s.pos.subarray(i * 3, i * 3 + 3); assert.ok(Number.isFinite(x + y + z) && y > -.01 && Math.abs(x) < 3.3 && Math.abs(z) < 3.3); if (z < .5) ahead++; } assert.ok(n > 1000 && ahead > n * .7, `${ahead} of ${n}`); });
test('ribbons leave the barrel at their full length and no longer', () => { const s = shoot('ribbons'); let n = 0; for (let i = 0; i < s.age.length; i++) { if (s.age[i] < .5) continue; n++; let l = 0; for (let k = 1; k < 10; k++) { const a = (i * 10 + k) * 4; l += Math.hypot(s.pos[a] - s.pos[a - 4], s.pos[a + 1] - s.pos[a - 3], s.pos[a + 2] - s.pos[a - 2]); } assert.ok(l < s.set.len * 1.25, String(l)); } assert.ok(n > 100); });
test('the whip reaches out while the trigger is held, and comes back', () => { const s = shoot('whip'), tip = () => 1.2 - s.tails[0].at[16][2]; assert.ok(tip() > 1.4, String(tip())); for (let i = 0; i < 90; i++) s.step(1 / 60, [{ ...aim, down: false }, off], false); assert.ok(tip() < .4, String(tip())); });
test('spikes grow along the line, run on along the floor, and are gone afterwards', () => { const s = shoot('lance', 60, { ...aim, dir: [0, -.6, -.8] }); assert.ok(s.thorn.count > 200); let low = 0; for (let i = 0; i < s.thorn.count; i++) if (s.thorn.data[i * 8 + 1] < .03) low++; assert.ok(low > 40, String(low)); for (let i = 0; i < 240; i++) s.step(1 / 60, [{ ...aim, down: false }, off], false); assert.equal(s.thorn.count, 0); });
test('nothing comes out before the trigger is pulled', () => { for (const [k, n] of [['beadgun', s => s.age.filter(a => a >= 0).length], ['ribbons', s => s.age.filter(a => a >= 0).length], ['lance', s => s.thorn.count], ['flame', s => s.half.filter(h => h > 0).length]]) assert.equal(n(shoot(k, 30, { ...aim, down: false })), 0, k); });

test('missile rain: the missile gets faster and arrives overhead, and every warhead comes down and strikes the ground', () => {
  const s = globalThis.TouchScenes.find(d => d.key === 'rain-cubes').make(stage); s.reset = () => {}; s.shells = []; s.flares = []; s.fireAt = []; s.due = []; s.lines.data.fill(0);
  const to = [6, 95, -45], D = s.lines.data, n = s.next; s.shoot([.4, 1.2, 1], [0, -.1, -1], to); const m = s.shells[0], T = m.at - m.from, end = s.way(D, m.row, T), go = t => { const a = s.way(D, m.row, t), b = s.way(D, m.row, t + .01); return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 100; }; for (let c = 0; c < 3; c++) assert.ok(Math.abs(end[c] - to[c]) < .05, String(end)); assert.ok(go(T - .02) > 2 * go(0));
  for (let i = 0; i < 116; i++) s.step(1 / 60, [], false); assert.equal(s.shells.length, 0); assert.equal(s.due.length, 52); for (const f of s.due) assert.ok(f.p[1] > -4 && f.p[1] < 4 && Math.hypot(f.p[0], f.p[2] - 1.5) > 12, String(f.p)); // on the ground, and not on the one who fires
  for (let o = (n + 1) * 16; o < (n + 53) * 16; o += 16) { let y = 999; for (let t = 0; t < D[o + 7]; t += .1) { const h = s.way(D, o, t)[1]; assert.ok(h < y); y = h; } } // never up, as fireworks would
  let most = 0; for (let i = 0; i < 420; i++) { s.step(1 / 60, [], false); most = Math.max(most, s.flares.length); } assert.equal(s.due.length, 0); assert.ok(most > 15, String(most)); assert.ok(s.fireAt.length > 0); assert.ok(s.lampK.every(k => Number.isFinite(k) && k >= 0));
});
test('missile rain: each explosion is handed to the picture with its age and its kind, for the shadow, the screen and two eyes', () => {
  const s = globalThis.TouchScenes.find(d => d.key === 'rain-cubes').make(stage); for (let i = 0; i < 30; i++) s.step(1 / 60, [aim, off], false); const F = s.fires.data, n = s.fires.count; assert.ok(n > 0 && s.tails.count > 0);
  for (let i = 0; i < n; i++) { assert.ok(F[i * 12 + 3] > 0); assert.ok([0, 1, 2].includes(F[i * 12 + 5])); assert.ok(F[i * 12 + 8] >= 0); } for (const v of [{ shadow: true }, { view: true }, {}]) s.draw(stage, v);
});
test('missile rain: strikes near each other feed one column of smoke, it outlives the fire and then goes; there are never too many', () => {
  const s = globalThis.TouchScenes.find(d => d.key === 'rain-cubes').make(stage), quiet = n => { for (let i = 0; i < n; i++) s.step(1 / 30, [off, off], false); }; quiet(1200); assert.equal(s.plumes.length, 0); assert.equal(s.smoke.count, 0);
  s.feed([0, 0, -60], s.t, 9); s.feed([5, 0, -62], s.t, 9); assert.equal(s.plumes.length, 1); s.feed([40, 0, -60], s.t, 9); assert.equal(s.plumes.length, 2); quiet(240); assert.equal(s.plumes.length, 2); assert.equal(s.smoke.count, 2); quiet(240); assert.equal(s.plumes.length, 0);
  for (let i = 0; i < 200; i++) s.feed([(i * 37) % 180 - 90, 0, -30 - (i * 53) % 100], s.t, 9); quiet(1); assert.ok(s.smoke.count <= 20 && s.smoke.count > 5);
  s.feed([0, 0, -200], s.t, 9); assert.ok(s.plumes.some(f => f.p[2] === -200), 'a strike at a new place gets its smoke at once, however many columns stand'); quiet(1); assert.ok(s.smoke.data.every(Number.isFinite));
});
test('missile rain: holding the trigger keeps sending shells, letting go stops them', () => { const s = globalThis.TouchScenes.find(d => d.key === 'rain-cubes').make(stage); let n = 0; const was = s.shoot; s.shoot = function (...a) { n++; return was.apply(this, a); }; const go = (k, h) => { for (let i = 0; i < k; i++) s.step(1 / 60, [h, off], false); return n; }; assert.equal(go(60, { ...aim, down: false }), 0); const held = go(600, aim); assert.ok(held > 3 && held < 12, String(held)); assert.equal(go(120, { ...aim, down: false }), held); });
