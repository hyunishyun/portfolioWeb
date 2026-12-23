// Breakable's sound rules. Levels in dB against the engine at top speed (loudest 50 ms of each, measured in the clips).
const WARNING = 2;
export const FULL_UNTIL = { before: 3, after: 12 };

// A sound in the game keeps its level up to a distance, then loses 6 dB each time the distance doubles.
export const warningLevel = (metres, fullUntil) => WARNING - 20 * Math.log10(Math.max(1, metres / fullUntil));

// Who has the crown decides the music. The bass opens at 6 m and closes again at 8 m, so it does not flicker.
export const NEAR = 6, FAR = 8;
export const MIX = {
  chase: { name: 'Chasing', drums: 0.9, bass: 0.8, other: 1, cutoff: 110 },
  near: { name: 'Close behind', drums: 0.9, bass: 0.8, other: 1, cutoff: 400 },
  crown: { name: 'You have it', drums: 1, bass: 1, other: 1, cutoff: 22000 },
  last: { name: 'Last 10 seconds', drums: 1, bass: 1, other: 1.5, cutoff: 22000 },
};
export function mixFor({ mine, last, metres }, now) {
  if (last) return 'last';
  if (mine) return 'crown';
  return metres < (now === 'near' ? FAR : NEAR) ? 'near' : 'chase';
}
