// Breakable's contact rule: the hit is shared by weight, and wear of 1 takes a panel off.
export const MASS = { bike: 1, car: 1.5 };

// closing: how fast the two come together, in m/s.
export function contact(closing, massA, massB) {
  const share = massB / (massA + massB);
  const kick = Math.min(10, Math.max(0, closing) * 1.12);
  const wear = Math.max(0, closing - 2) / 4;
  return { kickA: kick * share, kickB: kick * (1 - share), wearA: wear * share, wearB: wear * (1 - share) };
}

// What a fresh panel looks like after one hit.
export const armour = (wear) => (wear >= 1 - 1e-9 ? 'Off' : wear >= 0.4 ? 'Loose' : wear > 0 ? 'Cracked' : 'Intact');
