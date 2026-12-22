// Turns pinch edges into the spans in which the gun fires, in seconds.
// A re-close less than `guard` after opening was dropped by the old rule.
// The fixed rule waits for the guard to end and fires if still closed.
export function simulatePinch(edges, end, fixed, guard = 0.1) {
  const spans = [];
  let openedAt = -Infinity;
  let start = null;
  const finish = (t) => {
    if (start !== null && t > start) spans.push({ start, end: t });
    start = null;
  };
  for (const { t, closed } of edges) {
    if (t > end) break;
    if (closed) {
      const ready = openedAt + guard;
      if (t >= ready) start = t;
      else start = fixed ? ready : null;
    } else {
      finish(t);
      openedAt = t;
    }
  }
  finish(end);
  return spans;
}
