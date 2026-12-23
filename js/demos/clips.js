import { h } from './ui.js';

const CLIPS = [['beep-low', '3, 2, 1'], ['beep-high', 'GO'], ['gun-shot', 'Gun'], ['sword-hit', 'Sword'], ['hit-light', 'Light hit'], ['hit-medium', 'Medium hit'], ['hit-heavy', 'Heavy hit'], ['ram-whoosh', 'Ram'], ['emp', 'EMP']];

export function mount(el) {
  const loaded = {};
  const play = (name) => {
    const a = loaded[name] ??= new Audio(new URL(`../../media/breakable/sound/${name}.mp3`, import.meta.url));
    a.volume = 0.6; a.currentTime = 0;
    a.play().catch(() => {});
  };
  el.append(h('div', { className: 'bar', role: 'group', 'aria-label': 'First sounds of the game' },
    ...CLIPS.map(([name, label]) => h('button', { type: 'button', className: 'btn', onclick: () => play(name) }, label))));
}
