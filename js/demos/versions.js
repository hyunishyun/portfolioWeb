import { choice, h } from './ui.js';

const GAMES = [
  ['Arena roguelite', '10/07–10/13', 'Flying with a fist, firing with a pinch', 'Aiming by pointing: hard, and no control over depth', 'On 10/12 a full run with the new cursor ended in a victory at 6:41'],
  ['Quidditch 3v3', '10/14–10/18', 'The sport, and using the height', 'Aim assist felt "like just clicking". Clap and palm push did not register', 'On 10/19 the first tournament round ended 0:8 in 92.5 seconds'],
  ['1v1 ball duel', '10/19–10/20', 'The cursor aim system', 'Ball physics, tempo, difficulty', 'On 10/20: "It just wasn\'t fun, and it was too hard"'],
  ['Wave shooter', '10/20–now', 'Move, aim and fire: the two gestures that had worked', 'On 10/21 there was no threat: one hit taken per run', 'On 10/22, after the fixes: fun 5/5, fairness 5/5'],
];

export function mount(el) {
  const cells = ['When', 'What felt good', 'What failed', 'The headset said'].map((k) => [h('dt', {}, k), h('dd')]);
  const list = h('dl', { className: 'facts', 'aria-live': 'polite' }, ...cells.map(([a, b]) => h('div', {}, a, b)));
  cells.forEach(([dt]) => { dt.style.cssText = 'font:500 15px/1.5 var(--sans);letter-spacing:0;white-space:normal'; });
  const pick = choice('Version', GAMES.map((g) => g[0]), (i) => cells.forEach(([, dd], k) => { dd.textContent = GAMES[i][k + 1]; }));
  el.append(pick.el, list);
  pick.start();
}
