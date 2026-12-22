// Slope limit from the bike's scene settings, in degrees.
export const MAX_SLOPE = 45;

// Made-up dunes, in metres.
export const duneHeight = (x) => 1.5 * Math.sin(x * 0.32) + 0.5 * Math.sin(x * 0.75 + 1);

// Degrees, nose up is positive.
export function bikePitch(x) {
  const slope = (duneHeight(x + 0.05) - duneHeight(x - 0.05)) / 0.1;
  const deg = Math.atan(slope) * 180 / Math.PI;
  return Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, deg));
}

export const viewPitch = (bike, locked) => (locked ? bike : 0);
