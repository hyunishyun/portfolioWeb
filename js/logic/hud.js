// Port of HudPixels.kt: on an additive display black is see-through.
export function hudPixel(r, g, b) {
  const a = Math.max(r, g, b);
  if (a === 0) return [0, 0, 0, 0];
  const f = (v) => Math.floor((v * 255) / a);
  return [f(r), f(g), f(b), a];
}
