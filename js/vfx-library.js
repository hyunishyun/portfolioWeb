import { groups, films, effects } from './logic/vfx-library.js';
import { h, motion, reducedMotion } from './demos/ui.js';

const MEDIA = '../media/breakable/vfx/';
const $ = (id) => document.getElementById(id);
const GROUND = { black: 'On black', white: 'On white', scene: 'In the game' };
let group = '';

// Films load and play only while they are on screen.
const load = (v) => { if (!v.src) v.src = v.dataset.src; };
const play = (v) => { load(v); v.play().catch(() => {}); };
const visible = new Set();
const wanted = (v) => !reducedMotion && !motion.paused && !v.dataset.held;
const seen = new IntersectionObserver((entries) => {
  for (const { target: v, isIntersecting } of entries) {
    visible[isIntersecting ? 'add' : 'delete'](v);
    if (!isIntersecting) v.pause();
    else if (wanted(v)) play(v);
  }
}, { threshold: 0.2 });
const drop = (v) => { seen.unobserve(v); visible.delete(v); v.pause(); };
// The button in the header that pauses all motion belongs to site.js.
document.querySelector('.top').addEventListener('click', (e) => {
  if (e.target.closest('button')) visible.forEach((v) => (wanted(v) ? play(v) : v.pause()));
});
const toggle = (v) => { if (v.paused) { delete v.dataset.held; play(v); } else { v.dataset.held = '1'; v.pause(); } };

function film(name, small, label) {
  const v = h('video', { muted: true, loop: true, playsInline: true, preload: 'none', poster: `${MEDIA}${name}.jpg`, width: 720, height: 720 });
  v.muted = true;
  v.dataset.src = `${MEDIA}${name}${small ? '.small' : ''}.mp4`;
  v.setAttribute('aria-label', label);
  seen.observe(v);
  return v;
}

// A film with a button for each of its parts: the ground and the speed.
function player(name, label) {
  const v = film(name, false, label);
  v.tabIndex = 0;
  v.addEventListener('click', () => toggle(v));
  v.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(v); } });
  const parts = h('div', { className: 'fx-parts' });
  for (const [ground, slower, at] of films[name]) {
    const b = h('button', { type: 'button', className: 'btn', onclick: () => {
      delete v.dataset.held;
      load(v);
      const go = () => { v.currentTime = at + 0.01; play(v); };
      if (v.readyState) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    } });
    b.append(GROUND[ground], h('br'), slower === 1 ? 'Original speed' : `${slower}× slower`);
    parts.append(b);
  }
  return h('div', { className: 'fx-player' }, v, parts);
}

function copy(label, text) {
  const b = h('button', { type: 'button', className: 'btn' }, label);
  b.addEventListener('click', async () => {
    let done = true;
    try { await navigator.clipboard.writeText(text); } catch { done = false; }
    b.textContent = done ? 'Copied' : 'Could not copy. Please select the text';
    setTimeout(() => { b.textContent = label; }, 1800);
  });
  return b;
}

function list() {
  const q = $('fx-find').value.trim().toLowerCase();
  const hit = (f) => (!group || f.group === group) && (!q || [f.name, f.text, ...f.versions.map((v) => v.title)].join(' ').toLowerCase().includes(q));
  $('fx-groups').replaceChildren(...['', ...groups].map((g) => {
    const b = h('button', { type: 'button', className: 'btn', onclick: () => { group = g; list(); } }, `${g || 'All'} ${effects.filter((f) => !g || f.group === g).length}`);
    b.setAttribute('aria-pressed', String(g === group));
    return b;
  }));
  document.querySelectorAll('#fx-list video').forEach(drop);
  const sections = groups.map((g) => [g, effects.filter((f) => f.group === g && hit(f))]).filter(([, l]) => l.length);
  $('fx-list').replaceChildren(...sections.map(([g, l]) => h('section', {}, h('h2', {}, g), h('div', { className: 'fx-grid' }, ...l.map((f) =>
    h('a', { href: `#${f.id}` }, film(f.film, true, f.name), h('b', {}, f.name), h('span', {}, f.text), h('span', {}, `${f.versions.length} version${f.versions.length > 1 ? 's' : ''}`)))))));
  if (!sections.length) $('fx-list').append(h('p', {}, 'No effect matches. Try another word.'));
}

function version(f, v, i) {
  const now = i === f.versions.length - 1;
  const marks = v.film && films[v.film];
  const same = v.film === f.film;
  const side = h('div', {});
  if (!marks) side.append(h('p', { className: 'fx-none' }, 'No film was made of this version.'));
  else if (same) side.append(film(v.film, true, `${f.name}, ${v.title}`), h('p', { className: 'cap' }, 'The current version'));
  else side.append(player(v.film, `${f.name}, ${v.title}`), h('p', { className: 'cap' },
    marks[0][0] === 'scene' ? 'Only a recording from inside the game is left'
      : marks.some((m) => m[0] === 'white') ? 'The film of that version'
        : 'A recording made at the time, on black only. The slow part looks choppy'));
  const text = h('div', {},
    h('p', { className: 'fx-when' }, v.date, now ? h('b', {}, 'In the game now') : ''),
    h('h3', {}, `${i + 1}. ${v.title}`), h('p', {}, v.how));
  if (v.pin) text.append(h('p', { className: 'fx-when' }, 'Reference: ', h('a', { href: v.pin }, 'a picture on Pinterest')));
  text.append(h('div', { className: 'fx-ask' }, h('header', {}, h('h4', {}, 'Instruction'), copy('Copy', v.ask)), h('p', {}, v.ask),
    v.own ? h('small', {}, 'The AI agent took this step by itself. The instruction was written afterwards.') : ''));
  return h('li', {}, side, text);
}

const title = document.title;
let place = 0; // where the reader was in the list
function show() {
  const f = effects.find((e) => e.id === location.hash.slice(1));
  const wasList = !$('fx-home').hidden;
  $('fx-home').hidden = !!f;
  $('fx-one').hidden = !f;
  document.querySelectorAll('#fx-one video').forEach(drop);
  if (!f) { $('fx-one').replaceChildren(); document.title = title; if (!wasList) scrollTo({ top: place, behavior: 'instant' }); return; }
  document.title = `${f.name}, Breakable VFX library`;
  const i = effects.indexOf(f), before = effects[i - 1], after = effects[i + 1];
  const all = `${f.name}\n\n${f.versions.map((v, n) => `${n + 1}. ${v.title} (${v.date})\n${v.ask}`).join('\n\n')}`;
  const link = (e, text) => (e ? h('a', { href: `#${e.id}` }, h('span', {}, text), e.name) : h('span', {}));
  $('fx-one').replaceChildren(
    h('p', {}, h('a', { className: 'fx-back', href: '#all' }, 'All effects')),
    h('div', { className: 'fx-head' }, h('div', {}, h('h1', {}, f.name), h('p', {}, f.text)), copy('Copy all instructions', all)),
    h('div', { className: 'fx-main' }, player(f.film, f.name)),
    f.note ? h('p', { className: 'cap' }, f.note) : '',
    ...(f.extra ?? []).flatMap((x) => [h('h3', { className: 'fx-extra' }, x.title), h('div', { className: 'fx-main' }, player(x.film, `${f.name}. ${x.title}`))]),
    h('ol', { className: 'fx-versions' }, ...f.versions.map((v, n) => version(f, v, n))),
    h('nav', { className: 'fx-next' }, link(before, 'Previous effect'), link(after, 'Next effect')));
  scrollTo({ top: 0, behavior: 'instant' });
}

$('fx-hero').append(film('kill_standing', false, 'An enemy bursts into more than two thousand small boxes'));
$('fx-find').addEventListener('input', list);
addEventListener('hashchange', show);
$('fx-list').addEventListener('click', () => { place = scrollY; });
list();
show();
