const RAD = Math.PI / 180;

export const numberMean = (degs) => degs.reduce((a, b) => a + b, 0) / degs.length;

// Circular mean. `length` is the agreement: 1 when all agree, 0 when they cancel.
export function vectorMean(degs) {
  const s = degs.reduce((a, d) => a + Math.sin(d * RAD), 0) / degs.length;
  const c = degs.reduce((a, d) => a + Math.cos(d * RAD), 0) / degs.length;
  const length = Math.hypot(s, c);
  return { deg: length < 0.05 ? null : (Math.atan2(s, c) / RAD + 360) % 360, length };
}
