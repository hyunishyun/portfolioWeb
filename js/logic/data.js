// Measured values from Hyun's devlogs. Never interpolate between them.
export const HERO_FPS = { before: 5.97, after: 18.55 };

// Right word shown, 295 validation clips, webcam framing.
export const FRAMES = [
  { label: '30 fps', fps: 30, speed: 1, shown: 77.6 },
  { label: '15 fps', fps: 15, speed: 1, shown: 77.3 },
  { label: '6.5 fps', fps: 6.5, speed: 1, shown: 66.8 },
  { label: '6.5 fps, 2× speed', fps: 6.5, speed: 2, shown: 48.1 },
  { label: '6.5 fps, 3× speed', fps: 6.5, speed: 3, shown: 34.2 },
];

// Signer small in a wide view, offline, validation clips. Ranges in percent.
export const CROP = {
  off: { hands: [12, 15], sign: [5, 7] },
  on: { hands: [87, 89], sign: [68, 74] },
};

// Coverage in percent: webcam framing, then signer small in a wide view.
export const VOCAB = [
  { words: 50, tau: 0.6, coverage: [73, 63] },
  { words: 250, tau: 0.89, coverage: [49, 38] },
  { words: 500, tau: 0.93, coverage: [40, 31] },
  { words: 2458, tau: 0.98, coverage: [9, 7] },
];

// Speeds in metres per second.
export const BOT = { before: 3.9, after: 9.5, device: [10.2, 11.1], enemies: [4, 7.5] };
