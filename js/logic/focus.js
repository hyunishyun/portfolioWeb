const EASE_SECONDS = 0.3, SLOW = 0.15;

export const stepFocus = (amount, open, dt) =>
  open ? Math.min(1, amount + dt / EASE_SECONDS) : Math.max(0, amount - dt / EASE_SECONDS);

export const timeScale = (amount) => 1 + (SLOW - 1) * amount;
