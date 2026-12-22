const clamp = (v, m) => Math.max(-m, Math.min(m, v));

export const moveTarget = (target, delta, gain, half) => ({
  x: clamp(target.x + delta.x * gain, half.x),
  y: clamp(target.y + delta.y * gain, half.y),
});

const STIFFNESS = 10, DAMPING = 5, MAX_SPEED = 25, MAX_STEP = 1 / 60;

// Long frames are split, so a hitch does not fling the duck.
export function stepSpring({ x, y, vx, vy }, target, dt) {
  const n = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-9));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    vx += (target.x - x) * STIFFNESS * h;
    vy += (target.y - y) * STIFFNESS * h;
    const k = Math.exp(-DAMPING * h);
    vx *= k;
    vy *= k;
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) { vx *= MAX_SPEED / speed; vy *= MAX_SPEED / speed; }
    x += vx * h;
    y += vy * h;
  }
  return { x, y, vx, vy };
}
