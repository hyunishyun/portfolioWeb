// Two ways to break a head that was just hit. Times in seconds, speed 1 = the speed the hit gave it.
const HIT = 0.08, PAUSE = 0.45, LAG = 0.042;

export const headSpeed = (t, keep) => (keep || t < HIT || t >= PAUSE ? 1 : 0);
export const headAt = (t, keep) => (keep ? t : Math.min(t, HIT) + Math.max(0, t - PAUSE));
export const spreadAt = (t, keep) => Math.max(0, t - (keep ? LAG : PAUSE));
