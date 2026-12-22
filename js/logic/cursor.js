// The glasses redraw the whole screen on every press, so the cursor returns to slot 0.
export const newPad = (fixed) => ({ fixed, order: ['minus', 'plus', 'done'], cursor: 0, weight: 135, moves: 0 });

export const movesTo = (pad, id) => Math.abs(pad.order.indexOf(id) - pad.cursor);

export function press(pad, id) {
  const next = { ...pad, moves: pad.moves + movesTo(pad, id), cursor: 0 };
  if (id === 'done') return next;
  next.weight = Math.max(0, pad.weight + (id === 'plus' ? 5 : -5));
  if (pad.fixed) next.order = [id, id === 'plus' ? 'minus' : 'plus', 'done'];
  return next;
}
