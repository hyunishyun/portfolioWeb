import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { SHOTS, shotAt } from '../js/logic/reel.js';
import { FRAMES, CROP, VOCAB, HERO_FPS, BOT } from '../js/logic/data.js';
import { simulatePinch } from '../js/logic/pinch.js';
import { single, hysteresis, switches } from '../js/logic/gates.js';
import { moveTarget, stepSpring } from '../js/logic/clutch.js';
import { numberMean, vectorMean } from '../js/logic/angles.js';
import { newPad, movesTo, press } from '../js/logic/cursor.js';
import { hudPixel } from '../js/logic/hud.js';
import { stepFocus, timeScale } from '../js/logic/focus.js';
import { makeLights } from '../js/logic/lights.js';
import { duneHeight, bikePitch, viewPitch, MAX_SLOPE } from '../js/logic/horizon.js';
import { contact, armour, MASS } from '../js/logic/contact.js';
import { step as drive } from '../js/logic/engine.js';
import { FULL_UNTIL, mixFor, warningLevel } from '../js/logic/sound.js';
import { headAt, headSpeed, spreadAt } from '../js/logic/shatter.js';
import { makePane, wipe, cleaned } from '../js/logic/soap.js';
import { existsSync, readFileSync } from 'node:fs';
import { effects, films, groups } from '../js/logic/vfx-library.js';
import { SHEETS, cellAt, duration, path, place, slowdown, step } from '../js/logic/sheets.js';

const near = (a, b, e = 1e-6) => ok(Math.abs(a - b) < e, `${a} is not near ${b}`);

test('measured values match the devlogs', () => {
  deepEqual(FRAMES.map((f) => f.shown), [77.6, 77.3, 66.8, 48.1, 34.2]);
  deepEqual(CROP.off.hands, [12, 15]);
  deepEqual(CROP.on.hands, [87, 89]);
  deepEqual(CROP.off.sign, [5, 7]);
  deepEqual(CROP.on.sign, [68, 74]);
  deepEqual(VOCAB.map((v) => [v.words, v.tau, ...v.coverage]), [
    [50, 0.6, 73, 63], [250, 0.89, 49, 38], [500, 0.93, 40, 31], [2458, 0.98, 9, 7]]);
  deepEqual(HERO_FPS, { before: 5.97, after: 18.55 });
  deepEqual(BOT, { before: 3.9, after: 9.5, device: [10.2, 11.1], enemies: [4, 7.5] });
});

const dip = [{ t: 0, closed: true }, { t: 1, closed: false }, { t: 1.06, closed: true }, { t: 3, closed: false }];
test('old guard drops a re-close and stays silent until release', () => {
  deepEqual(simulatePinch(dip, 4, false), [{ start: 0, end: 1 }]);
});
test('new guard waits, then fires if still closed', () => {
  deepEqual(simulatePinch(dip, 4, true), [{ start: 0, end: 1 }, { start: 1.1, end: 3 }]);
});
test('a re-close released before the guard ends never fires', () => {
  const e = [...dip.slice(0, 3), { t: 1.08, closed: false }];
  deepEqual(simulatePinch(e, 4, true), [{ start: 0, end: 1 }]);
});
test('a re-close after the guard fires in both versions', () => {
  const e = [{ t: 0, closed: true }, { t: 1, closed: false }, { t: 1.2, closed: true }];
  for (const fixed of [false, true]) deepEqual(simulatePinch(e, 2, fixed), [{ start: 0, end: 1 }, { start: 1.2, end: 2 }]);
});
test('a hold still inside the guard at the end has not fired yet', () => {
  deepEqual(simulatePinch(dip.slice(0, 3), 1.08, true), [{ start: 0, end: 1 }]);
});

test('hysteresis holds between its two lines', () => {
  deepEqual(hysteresis([0, 0.6, 0.7, 0.5, 0.45, 0.6], 0.7, 0.45), [false, false, true, true, false, false]);
  const noisy = [0.5, 0.65, 0.55, 0.65, 0.55, 0.8, 0.55, 0.65, 0.3];
  equal(switches(single(noisy, 0.6)), 8);
  equal(switches(hysteresis(noisy, 0.7, 0.45)), 2);
});

test('clutch scales by 60 and clamps in place', () => {
  const half = { x: 13, y: 7 };
  deepEqual(moveTarget({ x: 0, y: 0 }, { x: 0.1, y: 0 }, 60, half), { x: 6, y: 0 });
  equal(moveTarget({ x: 12, y: 0 }, { x: 1, y: 0 }, 60, half).x, 13);
  equal(moveTarget({ x: 13, y: 0 }, { x: -0.1, y: 0 }, 60, half).x, 7);
});
test('a long frame does not fling the duck', () => {
  let s = { x: 0, y: 0, vx: 0, vy: 0 };
  s = stepSpring(s, { x: 13, y: 7 }, 0.5);
  ok(Number.isFinite(s.x) && Math.hypot(s.vx, s.vy) <= 25 + 1e-9);
  ok(Math.hypot(s.x, s.y) <= 12.5);
  for (let i = 0; i < 600; i++) s = stepSpring(s, { x: 13, y: 7 }, 1 / 60);
  near(s.x, 13, 0.01);
});

test('angles average as directions, not numbers', () => {
  equal(numberMean([350, 10]), 180);
  const m = vectorMean([350, 10]);
  near(Math.min(m.deg, 360 - m.deg), 0);
  ok(m.length > 0.98);
  near(vectorMean([80, 100]).deg, 90);
});
test('opposite directions have no mean', () => equal(vectorMean([0, 180]).deg, null));

const four = (fixed) => {
  let p = newPad(fixed);
  for (let i = 0; i < 4; i++) p = press(p, 'plus');
  return p;
};
test('adding 20 lb costs four moves before and one after', () => {
  const a = four(false), b = four(true);
  deepEqual([a.weight, a.moves, a.cursor, a.order], [155, 4, 0, ['minus', 'plus', 'done']]);
  deepEqual([b.weight, b.moves, b.cursor, b.order], [155, 1, 0, ['plus', 'minus', 'done']]);
  equal(movesTo(b, 'plus'), 0);
  equal(movesTo(b, 'minus'), 1);
});

test('black is see-through and brightness is opacity', () => {
  deepEqual(hudPixel(0, 0, 0), [0, 0, 0, 0]);
  deepEqual(hudPixel(128, 64, 0), [255, 127, 0, 128]);
  deepEqual(hudPixel(255, 255, 255), [255, 255, 255, 255]);
});

test('focus eases over 0.3 s of real time', () => {
  near(stepFocus(0, true, 0.15), 0.5);
  equal(stepFocus(0, true, 0.3), 1);
  equal(stepFocus(1, false, 5), 0);
  near(timeScale(1), 0.15);
  equal(timeScale(0), 1);
});

test('exactly 718 lights, repeatable and varied', () => {
  const l = makeLights(1);
  equal(l.length, 718);
  deepEqual(l, makeLights(1));
  ok(l.some((x) => x.on) && l.some((x) => !x.on));
  ok(new Set(l.map((x) => x.brightness)).size > 100);
});

test('soap comes off once', () => {
  let p = makePane(10, 10);
  equal(cleaned(p), 0);
  p = wipe(p, 0.5, 0.5, 0.2);
  const once = cleaned(p);
  ok(once > 0 && once < 1);
  equal(cleaned(wipe(p, 0.5, 0.5, 0.2)), once);
  equal(cleaned(wipe(p, 0.5, 0.5, 2)), 1);
});

test('the view ignores the tilt of the bike unless it is locked to it', () => {
  const xs = Array.from({ length: 400 }, (_, i) => i / 4);
  const tilts = xs.map(bikePitch);
  ok(Math.max(...tilts) > 10 && Math.min(...tilts) < -10);
  ok(tilts.every((d) => Math.abs(d) <= MAX_SLOPE));
  ok(tilts.every((d) => viewPitch(d, false) === 0));
  ok(tilts.every((d) => viewPitch(d, true) === d));
  const uphill = xs.find((x) => duneHeight(x + 0.1) > duneHeight(x) + 0.01);
  ok(bikePitch(uphill) > 0);
});

test('a hit is shared by weight, and 10 m/s breaks a fresh panel between equals', () => {
  const even = contact(10, MASS.bike, MASS.bike);
  near(even.wearA, 1); near(even.kickA, even.kickB);
  equal(armour(even.wearA), 'Off');
  const uneven = contact(6, MASS.bike, MASS.car);
  ok(uneven.kickA > uneven.kickB && uneven.wearA > uneven.wearB);
  near(uneven.kickA / uneven.kickB, 1.5);
  near(contact(100, 1, 1).kickA + contact(100, 1, 1).kickB, 10);
});
test('a brush of 2 m/s or less pushes but marks nothing', () => {
  const c = contact(2, MASS.bike, MASS.car);
  ok(c.kickA > 0);
  equal(armour(c.wearA), 'Intact');
  deepEqual([0.2, 0.5].map(armour), ['Cracked', 'Loose']);
});

test('the head keeps its speed through the break, or stops first', () => {
  const speeds = (keep) => Array.from({ length: 40 }, (_, i) => headSpeed(i / 40, keep));
  ok(speeds(true).every((v) => v === 1));
  ok(speeds(false).some((v) => v === 0));
  for (const keep of [true, false]) near(headAt(0.9, keep) - headAt(0.7, keep), 0.2);
  ok(headAt(0.9, true) > headAt(0.9, false));
  equal(spreadAt(0.04, true), 0);
  ok(spreadAt(0.1, true) > 0 && spreadAt(0.1, false) === 0);
});

test('sheets: every file exists, holds its grid and has one version in the game', () => {
  for (const [key, sheet] of Object.entries(SHEETS)) {
    ok(sheet.versions.length > 1, key);
    ok(sheet.versions.filter((x) => x.now).length <= 1, key);
    for (const x of sheet.versions) for (const file of [x.file, ...(x.white ? [`${x.file}-white`] : [])]) {
      const b = readFileSync(new URL(`../${path(sheet, file)}`, import.meta.url));
      equal(b.toString('latin1', 12, 16), 'VP8 ', file);
      const w = b.readUInt16LE(26) & 0x3fff, height = b.readUInt16LE(28) & 0x3fff;
      equal(w % x.cols, 0, file);
      equal(height % x.rows, 0, file);
      ok(Math.abs((w / x.cols) / (height / x.rows) / sheet.ratio - 1) < 0.02, `${file} ratio ${w}x${height}`);
    }
  }
});

test('sheets: versions share one clock, and a shorter one waits on its last cell', () => {
  const emp = SHEETS.emp, [circle, , edge] = emp.versions;
  equal(duration(emp), 800);
  equal(step(emp), 50);
  equal(cellAt(circle, 0), 0);
  equal(cellAt(circle, 350), 7);
  equal(cellAt(circle, 790), 7);
  equal(cellAt(edge, 790), 15);
  deepEqual(place(edge, 9), { col: 1, row: 1 });
  for (let i = 0; i < 24; i++) equal(cellAt(SHEETS.kill.versions[2], i * SHEETS.kill.versions[2].ms), i);
  equal(slowdown(SHEETS.shell), 1);
});
test('sheets: each project keeps its sheets in its own folder', () => {
  equal(path(SHEETS.kill, 'kill-v1'), 'media/breakable/sheets/kill-v1.webp');
  equal(path(SHEETS.menu, 'menu-v1'), 'media/duckie/sheets/menu-v1.webp');
  equal(path(SHEETS.reader, 'reader-v1'), 'media/asl/sheets/reader-v1.webp');
});
test('reel: each shot names the project on screen', () => {
  equal(shotAt(0).i, 0);
  equal(shotAt(3.19).i, 0);
  equal(shotAt(3.2).i, 1);
  equal(shotAt(3.2 * 5).i, 5);
  equal(shotAt(22.5).i, 6);
  equal(SHOTS.slice(0, 3).map((s) => s.id).join(), 'laser-duckie,asl-love,breakable');
  ok(Math.abs(shotAt(4.8).part - 0.5) < 1e-9);
});
test('reel: every shot links to a project on the home page', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const s of SHOTS) ok(page.includes(`id="${s.id}"`), s.id);
});

test('a warning at 20 m went from 14 dB under the engine to 2 dB under, and is unchanged up close', () => {
  equal(Math.round(warningLevel(20, FULL_UNTIL.before)), -14);
  equal(Math.round(warningLevel(20, FULL_UNTIL.after)), -2);
  equal(warningLevel(2, FULL_UNTIL.before), warningLevel(2, FULL_UNTIL.after));
});
test('the bass follows the crown, and does not flicker between 6 and 8 m', () => {
  const rival = (metres, now) => mixFor({ mine: false, last: false, metres }, now);
  equal(rival(20, 'chase'), 'chase'); equal(rival(5, 'chase'), 'near');
  equal(rival(7, 'chase'), 'chase'); equal(rival(7, 'near'), 'near'); equal(rival(8, 'near'), 'chase');
  equal(mixFor({ mine: true, last: false, metres: 20 }), 'crown');
  equal(mixFor({ mine: true, last: true, metres: 20 }), 'last');
});

test('the demo engine nears top speed on the throttle and coasts down without it', () => {
  const v = { s: 0, load: 0, decel: 0 };
  for (let t = 0; t < 6; t += 0.02) drive(v, 1, 0, 0.02);
  ok(v.s > 0.8 && v.s <= 1 && v.load > 0.99);
  const top = v.s;
  for (let t = 0; t < 6; t += 0.02) drive(v, 0, 0, 0.02);
  ok(v.s < top * 0.7 && v.s >= 0 && v.load < 0.01);
});

test('every effect in the VFX library has its films, and every version an instruction', () => {
  equal(new Set(effects.map((f) => f.id)).size, effects.length);
  for (const f of effects) {
    ok(groups.includes(f.group), f.id);
    for (const v of f.versions) ok(v.how && v.ask && v.title && v.date, `${f.id}: ${v.title}`);
    for (const name of [f.film, ...(f.extra ?? []).map((x) => x.film), ...f.versions.map((v) => v.film)].filter(Boolean)) {
      ok(films[name], name);
      for (const end of ['.mp4', '.small.mp4', '.jpg']) ok(existsSync(new URL(`../media/breakable/vfx/${name}${end}`, import.meta.url)), name + end);
    }
  }
});
