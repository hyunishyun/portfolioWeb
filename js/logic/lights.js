function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeLights(seed) {
  const r = random(seed);
  return Array.from({ length: 718 }, () => ({ on: r() > 0.35, brightness: 0.3 + r() * 0.7, size: 0.5 + r() * 0.5 }));
}
