// The intro clip: seven projects, cut to the same length. `id` is the project's anchor on the home page.
export const SHOT = 3.2;
export const SHOTS = [
  { id: 'laser-duckie', name: 'Laser Duckie', what: 'A mixed-reality shooter played with bare hands' },
  { id: 'asl-love', name: 'ASL Love', what: 'Glasses that show a non-signer a word from an ASL signer' },
  { id: 'breakable', name: 'Breakable', what: 'A VR combat racing game, in progress' },
  { id: 'liftlens', name: 'LiftLens', what: 'A workout tracker for smart glasses' },
  { id: 'yad', name: 'YAD', what: 'A city on the LED wall of a music video' },
  { id: 'squeegee', name: 'Squeegee 101 VR', what: 'A window-cleaning trainer' },
  { id: 'bmw', name: 'BMW AR', what: 'A life-size car you configure on your phone' },
];

// Which project is on screen at `t` seconds, and how far into its shot the clip is (0 to 1).
export function shotAt(t) {
  const i = Math.max(0, Math.min(SHOTS.length - 1, Math.floor(t / SHOT + 1e-6)));
  return { i, part: Math.max(0, Math.min(1, t / SHOT - i)) };
}
