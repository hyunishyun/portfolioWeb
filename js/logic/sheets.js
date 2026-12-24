// Every recording that is compared side by side in a devlog, as sprite sheets in media/<dir>/sheets.
// 'dir' is the project folder. Without it the sheet belongs to Breakable.
// To add a version: pack its frames with tools/sheet.sh, then add a line here. 'now' marks the one in use.
// cols x rows cells of 'ms' milliseconds each. 'white' says there is a second sheet, FILE-white.webp.
const v = (file, name, cols, rows, ms, note, extra = {}) => ({ file, name, cols, rows, ms, note, ...extra });
const now = { now: true };

export const SHEETS = {
  kill: { title: 'Gun kill', ratio: 1, across: 3, versions: [
    v('kill-v1', 'Fire', 8, 3, 200 / 3, 'The wreck explosion, used for every kind of kill'),
    v('kill-v2', 'First drawing', 6, 4, 125 / 3, 'Flat red leaves and round pink drops. The rider still sits inside the burst'),
    v('kill-v3', 'Liquid', 6, 4, 125 / 3, 'Each colour is its own liquid. The rider is gone when it bursts', { white: true }),
    v('kill-v4', 'Beads', 6, 4, 125 / 3, '12,000 beads instead of liquid. The boost boxes used this look for a day', { white: true }),
    v('kill-v5', 'Boxes', 6, 4, 125 / 3, 'More than 2,000 boxes, with the beat and the layout of the liquid', { now: true, white: true }),
  ] },
  wreck: { title: 'Wreck', ratio: 1, versions: [
    v('wreck-v1', 'Chips', 8, 3, 100 / 3, 'Small yellow chips and thin lines'),
    v('wreck-v2', 'Ring and blocks', 8, 3, 100 / 3, 'A white flash, a torn ring and hot blocks'),
    v('wreck-v3', 'Fireball', 8, 3, 100 / 3, 'Fire that cools to soot, and a shock wave on the ground', now),
  ] },
  armour: { title: 'Damage on one side', ratio: 1, versions: [
    v('armour-v1', 'Boxes', 8, 1, 400, 'Box plates that leave as pale yellow chips'),
    v('armour-v2', 'Hot edges', 8, 1, 400, 'The same boxes, now breaking off with glowing orange edges'),
    v('armour-v3', 'Real parts', 8, 1, 400, 'New bike. Its own fairings crack, hang and fly off', now),
  ] },
  box: { title: 'Boost box', ratio: 2, across: 2, versions: [
    v('box-v1', 'Pieces', 8, 3, 250 / 3, 'The cube falls into 32 white pieces'),
    v('box-v2', 'Sparks', 8, 3, 250 / 3, 'Adds sparks where it breaks'),
    v('box-v3', 'Shock ring', 8, 3, 250 / 3, 'Adds a ring of light around the break'),
    v('box-v4', 'Beads', 8, 3, 250 / 3, 'Adds beads that fly on ahead with the bike'),
    v('box-v5', 'Whole cubes', 8, 3, 250 / 3, 'Only cubes, big and small. They keep the speed of the hit', now),
  ] },
  impact: { title: 'Hit', ratio: 1, versions: [
    v('impact-v1', 'Lines', 8, 2, 50 / 3, 'Thin orange lines'),
    v('impact-v2', 'Star and ring', 8, 2, 50 / 3, 'A star first, then a torn ring and splinters to one side'),
    v('impact-v3', 'Hot core', 8, 2, 50 / 3, 'Adds a core that cools and breaks up', now),
  ] },
  muzzle: { title: 'Muzzle flash', ratio: 4 / 3, versions: [
    v('muzzle-v1', 'Dot', 8, 1, 25 / 6, 'A round, soft dot'),
    v('muzzle-v2', 'Tongue', 8, 1, 25 / 6, 'An uneven star with a tongue that points forward'),
    v('muzzle-v3', 'Jets', 8, 1, 25 / 6, 'A bigger flame with a jet to the side and a wisp of smoke', now),
  ] },
  nitro: { title: 'Nitro of a rival', ratio: 1.6, versions: [
    v('nitro-v1', 'Puffs', 8, 2, 100 / 3, 'Soft blue dots, the same for everyone'),
    v('nitro-v2', 'Blocks', 8, 2, 100 / 3, 'A flame with a trail of blocks, red because it belongs to a rival'),
    v('nitro-v3', 'Flame', 8, 2, 100 / 3, 'A longer flame and a pressure ring at the start', now),
  ] },
  emp: { title: 'EMP wave', ratio: 1, versions: [
    v('emp-v1', 'Circle', 8, 1, 50, 'One thin blue circle'),
    v('emp-v2', 'Cubes', 8, 2, 50, 'A wave of small cubes and a bolt to whoever it jams'),
    v('emp-v3', 'Front edge', 8, 2, 50, 'Adds a bright edge that shows how far it reaches', now),
  ] },
  shell: { title: 'Armour Up', ratio: 1.6, versions: [
    v('shell-v1', 'Box', 4, 1, 2300 / 3, 'A yellow box around the car'),
    v('shell-v2', 'Plates', 4, 1, 2300 / 3, 'Square plates that follow the body. White, because yellow means damage', now),
  ] },
  decoy: { title: 'Decoy', ratio: 30 / 13, versions: [
    v('decoy-v1', 'Box', 8, 1, 400, 'A pink box behind its owner'),
    v('decoy-v2', 'Hologram', 8, 1, 400, 'A scanned copy of the bike that falls apart at the end', now),
  ] },
  sword: { title: 'Sword trail', ratio: 1, versions: [
    v('sword-v1', 'Fan', 8, 2, 100 / 3, 'One smooth fan of colour'),
    v('sword-v2', 'White edge', 8, 2, 100 / 3, 'A white edge, and a sheet that tears'),
    v('sword-v3', 'Threads', 8, 2, 100 / 3, 'The sheet becomes fine threads along the cut', now),
  ] },
  strike: { title: 'Sword hit', ratio: 1, versions: [
    v('strike-v1', 'Rays', 8, 1, 100 / 3, 'Yellow rays that shrink'),
    v('strike-v2', 'Rays and ring', 8, 1, 100 / 3, 'Adds the torn ring of the other hits and sparks that fly up', now),
  ] },
  smoke: { title: 'Low health', ratio: 1, versions: [
    v('smoke-v1', 'Puffs', 8, 2, 100, 'Soft grey puffs'),
    v('smoke-v2', 'Torn smoke', 8, 2, 100, 'Torn, folded smoke with embers inside', now),
  ] },
  film: { title: 'Kill film', ratio: 200 / 112, across: 2, versions: [
    v('film-v1', 'Version 1', 6, 4, 400 / 3, 'The head breaks the moment it is hit'),
    v('film-v2', 'Version 2', 6, 4, 400 / 3, 'The head is thrown back first, stops, then breaks'),
    v('film-v3', 'Version 3', 6, 4, 400 / 3, 'It is thrown back and breaks in the same motion', now),
  ] },
  break: { title: 'Rider break in Unity', ratio: 1, versions: [
    v('break-side', 'From the side', 6, 4, 800 / 9, 'The bike loses its parts, then the rider breaks from the head down', { white: true }),
    v('break-front', 'From the front', 6, 4, 800 / 9, 'The pieces spread to both sides and keep moving with the bike', { white: true }),
  ] },
  hands: { dir: 'duckie', title: 'The three gestures', ratio: 400 / 190, across: 3, versions: [
    v('hand-fly', 'Fly', 6, 6, 120, 'Left hand. Close the fist and the duck follows it'),
    v('hand-aim', 'Aim', 6, 6, 120, 'Right hand. A fist drags the yellow cursor'),
    v('hand-shoot', 'Fire', 6, 6, 120, 'Right hand. Point the index finger out of the fist, like a finger gun'),
  ] },
  fire: { dir: 'duckie', title: 'Fire', ratio: 336 / 230, versions: [
    v('fire-v1', 'Pinch', 6, 6, 120, 'Three fingers grip to aim, then thumb and index pinch'),
    v('fire-v2', 'Finger gun', 6, 6, 120, 'A fist aims, and the index finger fires', now),
  ] },
  menu: { dir: 'duckie', title: 'Menu', ratio: 336 / 230, versions: [
    v('menu-v1', 'Floating dot', 6, 6, 120, 'Grip with three fingers and drag a dot onto the button'),
    v('menu-v2', 'Ray', 6, 6, 120, 'Point a ray and pinch, as in the other Quest menus', now),
  ] },
  lesson: { dir: 'duckie', title: 'Tutorial', ratio: 336 / 230, versions: [
    v('lesson-v1', 'One word', 6, 6, 120, 'A ghost hand and one word for each step'),
    v('lesson-v2', 'A sentence', 6, 6, 120, 'The ghost hand has a sentence under it that names the hand to use', now),
  ] },
  reader: { dir: 'asl', title: 'Reader', ratio: 3 / 4, versions: [
    v('reader-v1', 'My own hand', 6, 4, 500 / 3, 'Quest. A practice letter in magenta beside my tracked hand'),
    v('reader-v2', 'The partner', 6, 4, 925 / 3, 'Quest. Its camera reads the person in front, here me in a mirror spelling Y, E, S'),
    v('reader-v3', 'The glasses', 6, 4, 500 / 3, 'Ray-Ban Display. The phone reads the glasses camera and shows the word hello'),
  ] },
};

export const path = (sheet, file) => `media/${sheet.dir ?? 'breakable'}/sheets/${file}.webp`;

export const cells = (version) => version.cols * version.rows;
export const duration = (sheet) => Math.max(...sheet.versions.map((x) => cells(x) * x.ms));
// The finest step any version has, so the slider can stop on every cell.
export const step = (sheet) => Math.min(...sheet.versions.map((x) => x.ms));
// The cell shown at a time. A shorter version waits on its last cell.
export const cellAt = (version, ms) => Math.max(0, Math.min(cells(version) - 1, Math.floor(ms / version.ms + 1e-6)));
export const place = (version, cell) => ({ col: cell % version.cols, row: Math.floor(cell / version.cols) });
// How much slower than the game the loop runs, so that every cell can be seen.
export const slowdown = (sheet, msPerCell = 110) => Math.max(1, msPerCell / step(sheet));
