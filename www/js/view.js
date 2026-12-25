// Turns the game state into the set of LCD segments that should be on.
import { VMAX, LAPS } from './sim.js';
import { DIGIT_ON, NUMBERS, EDGE_DASHES } from './segments.js';

const ROW_START = [-7, 7, 20, 38, 60, 88, 122]; // metres ahead where each depth step begins
const TREE_GAP = 47;

export const rowAt = (gap) => ROW_START.findLastIndex((start) => gap >= start);

function number(on, name, value) {
  const { digits } = NUMBERS[name];
  const text = String(Math.max(0, Math.floor(value)) % 10 ** digits).padStart(digits);
  [...text].forEach((ch, i) => {
    if (ch !== ' ') for (const k of DIGIT_ON[+ch]) on.add(`${name}${i}${k}`);
  });
}

/** @param opts {high, muted, paused, time (s), lane (last lane shown)} */
export function segmentsFor(game, { high = 0, muted = false, paused = false, time = 0, lane = 3 } = {}) {
  const on = new Set();
  const blink = Math.floor(time * 4) % 2 === 0;
  const { state } = game;

  number(on, 'score', state === 'attract' ? high : game.score);
  number(on, 'round', (game.round % 9) + 1);
  number(on, 'lap', game.lapNo);
  number(on, 'laps', LAPS);
  on.add('lapdash');
  number(on, 'speed', game.speed * 3.6);
  // The grid shows the target position with GOAL lit; after that it is the real one.
  if (state === 'countdown') {
    on.add('goal');
    number(on, 'pos', game.goal);
  } else if (state !== 'finish' || blink) number(on, 'pos', game.position);

  for (let i = 0; i < game.misses; i++) on.add(`miss${i}`);
  for (let i = 0; i < Math.round((game.speed / VMAX) * 12); i++) on.add(`rev${i}`);
  if (paused && blink) on.add('pause');
  if (state === 'over') on.add('over');
  if (state === 'attract' && blink) on.add('demo');
  if (state === 'finish') on.add('finish');
  if (state !== 'attract') on.add(`game${game.mode}`);
  if (muted) on.add('mute');

  if (state === 'countdown') {
    // Chevrons count down as start lights.
    for (let i = 0; i < Math.ceil(game.timer); i++) on.add(`left${i}`).add(`right${i}`);
  } else {
    const warn = game.bendAhead(150);
    const here = game.curveAt(game.dist);
    const bend = here || (blink ? warn : 0);
    for (let i = 0; i < Math.abs(bend); i++) on.add(`${bend > 0 ? 'right' : 'left'}${i}`);
  }

  const shape = Math.max(-2, Math.min(2, game.curveAt(game.dist + 45)));
  const phase = Math.floor(game.dist / 9) % 3;
  for (let i = 0; i < EDGE_DASHES; i++) {
    if ((i + phase) % 3) on.add(`edge${shape}_-1_${i}`).add(`edge${shape}_1_${i}`);
  }
  const first = Math.ceil((game.dist + ROW_START[1]) / TREE_GAP);
  for (let n = first; n * TREE_GAP < game.dist + ROW_START[6]; n++) {
    on.add(`tree${shape}_${(n * 7) % 5 < 2 ? -1 : 1}_${rowAt(n * TREE_GAP - game.dist)}`);
  }
  for (const r of game.rivals) {
    const row = rowAt(r.dist - game.dist);
    if (row >= 0 && row < 6) on.add(`rival${shape}_${row}_${r.lane}`);
  }

  if (game.crash > 0) {
    if (blink || game.crash > 1.4) on.add(`crash${lane}`);
  } else if (game.safe <= 0 || Math.floor(time * 8) % 2) {
    const lean = Math.abs(game.steer) < 0.3 || game.speed < 5 ? 0 : Math.sign(game.steer);
    on.add(`bike${lane}_${lean}`);
  }
  return on;
}
