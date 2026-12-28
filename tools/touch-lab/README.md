# The filmed explosions of "Missile rain"

Four small fluid simulations, drawn once and shipped as pictures (`media/breakable/touch-lab/boom-*.webp`: 64 frames each, as fire, openness to light, and cover). Needs numpy, scipy, numba and Pillow; run from the repository root, with folders outside it for the frames.

    python3 tools/touch-lab/boom.py 144 3 /tmp/c 64           # grid, seed, folder, frames: a fireball
    python3 tools/touch-lab/burn.py 112 5 /tmp/e 64           # a fire that keeps burning
    python3 tools/touch-lab/look.py /tmp/c /tmp/lc 0 256 64 1 .34   # folder, result, angle, size, frames, crop, thickness
    python3 tools/touch-lab/pack.py /tmp/lc a                 # result, letter

a and b are one fireball from two sides (angles 0 and 90), c is the burst of earth (seed 21, crop .62, thickness .62), d is the fire (burn.py, crop .8, thickness .55).
