// Every shape the "glass" can show. Like a real LCD, nothing is ever drawn that is not
// in this fixed table; the game only switches segments on and off.
// A segment is { polys: [[x, y], ...][] } or { text, x, y, size }. No DOM in here.

export const W = 480;
export const H = 320;
export const ROWS = 6; // depth steps, 0 = level with the player
export const LANE_COUNT = 7;

const HORIZON = 104;
const BASE = 306;
const LANE = 56;
const ROW_SCALE = [1, 0.66, 0.46, 0.32, 0.22, 0.15];
export const EDGE_DASHES = 14;

const at = (scale, lateral, bend = 0) => [
  W / 2 + lateral * LANE * scale + bend * 62 * (1 - scale) ** 2,
  HORIZON + (BASE - HORIZON) * scale,
];

const oval = (cx, cy, rx, ry, n = 18) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
const mirror = (poly) => poly.map(([x, y]) => [-x, y]);
const both = (poly) => [poly, mirror(poly)];
const place = (polys, x, y, scale = 1, angle = 0) => {
  const c = Math.cos(angle) * scale;
  const s = Math.sin(angle) * scale;
  return polys.map((p) => p.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]));
};

// --- Bikes, seen from behind. Origin is where the tyre meets the road. ---

const TYRE = [[-4, -1], [-5.5, -5], [-5.5, -19], [5.5, -19], [5.5, -5], [4, -1], [2, 0], [-2, 0]];
const HELMET = [
  [[-8.5, -65], [-7, -70], [-3, -73], [3, -73], [7, -70], [8.5, -65]],
  [[-8.5, -63], [8.5, -63], [7.5, -58], [4, -56], [-4, -56], [-7.5, -58]],
];
const PIPES = both([[8, -10], [13, -12], [16, -22], [10, -21]]);
const LEGS = both([[13.5, -34], [21, -30], [20, -20], [17.5, -12], [14, -11], [17.5, -23], [12, -26]]);
const TAIL = [[-10, -30], [10, -30], [7, -21.5], [-7, -21.5]];

const PLAYER = [
  TYRE, ...HELMET, ...PIPES, ...LEGS, TAIL,
  ...both([[1.5, -54], [15, -52], [12, -32.5], [1.5, -32.5]]), // back, split by a stripe
  ...both([[17, -52], [24, -45], [23, -38], [30, -38], [30, -35], [19, -35], [18.5, -43], [15.5, -46]]),
];
const RIVAL = [
  TYRE, ...HELMET, ...PIPES, ...LEGS, TAIL,
  [[-17, -52], [-14, -54], [14, -54], [17, -52], [13, -32.5], [-13, -32.5]],
  [[-8, -49], [8, -49], [7, -38], [-7, -38]], // number plate, cut out by even-odd fill
];
const RIVAL_SMALL = [
  TYRE, oval(0, -63, 9, 9),
  [[-17, -51], [17, -51], [17, -25], [9, -22], [-9, -22], [-17, -25]],
];

const star = (outer, inner, n) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - 0.3;
    const r = i % 2 ? inner : outer * (i % 4 ? 0.82 : 1);
    return [Math.cos(a) * r, Math.sin(a) * r - 32];
  });
const WIPEOUT = [
  star(44, 25, 9), star(36, 20, 9),
  ...place([TYRE, TAIL, ...PIPES, HELMET[0], HELMET[1]], 19, -26, 0.5, -1.9),
];

const TREE = [
  [[0, -84], [13, -60], [-13, -60]],
  [[-9, -57], [9, -57], [20, -34], [-20, -34]],
  [[-13, -31], [13, -31], [25, -9], [-25, -9]],
  [[-3.5, -7], [3.5, -7], [3.5, 0], [-3.5, 0]],
];

// --- Seven-segment digits ---

const DW = 15;
const DH = 27;
const DIGIT = (() => {
  const t = 3.6;
  const g = 0.6;
  const bar = (y) => [[g + 1, y], [t, y - t / 2], [DW - t, y - t / 2], [DW - g - 1, y], [DW - t, y + t / 2], [t, y + t / 2]];
  const post = (x, y0, y1) => [[x, y0 + g + 1], [x + t / 2, y0 + t], [x + t / 2, y1 - t], [x, y1 - g - 1], [x - t / 2, y1 - t], [x - t / 2, y0 + t]];
  const top = t / 2;
  const mid = DH / 2;
  const low = DH - t / 2;
  const slant = (p) => p.map(([x, y]) => [x + (DH - y) * 0.09, y]);
  const raw = {
    a: bar(top), b: post(DW - top, top, mid), c: post(DW - top, mid, low), d: bar(low),
    e: post(top, mid, low), f: post(top, top, mid), g: bar(mid),
  };
  return Object.fromEntries(Object.entries(raw).map(([k, p]) => [k, slant(p)]));
})();
export const DIGIT_ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
export const NUMBERS = {
  score: { x: 14, digits: 5 },
  round: { x: 132, digits: 1 },
  lap: { x: 190, digits: 1 },
  laps: { x: 222, digits: 1 },
  pos: { x: 284, digits: 2 },
  speed: { x: 404, digits: 3 },
};
export const LABELS = [
  { text: 'SCORE', x: 14 }, { text: 'ROUND', x: 126 }, { text: 'LAP', x: 190 },
  { text: 'POSITION', x: 284 }, { text: 'KM/H', x: 404 },
];

function build() {
  const seg = {};
  const add = (id, polys, ghost = true) => { seg[id] = { polys, ghost }; };

  for (const [name, { x, digits }] of Object.entries(NUMBERS)) {
    for (let i = 0; i < digits; i++) {
      for (const [k, poly] of Object.entries(DIGIT)) add(`${name}${i}${k}`, place([poly], x + i * 20, 15));
    }
  }
  add('lapdash', [[[210, 27], [217, 27], [217, 30], [210, 30]]]);

  for (let i = 0; i < 3; i++) add(`miss${i}`, place(HELMET, 26 + i * 25, 134, 1));
  for (let i = 0; i < 12; i++) {
    const h = 6 + i * 1.6;
    add(`rev${i}`, [[[374 + i * 8, 76], [374 + i * 8, 76 - h], [379.5 + i * 8, 76 - h], [379.5 + i * 8, 76]]]);
  }
  for (let i = 0; i < 3; i++) {
    const chevron = [[0, -9], [8, -9], [16, 0], [8, 9], [0, 9], [8, 0]];
    add(`right${i}`, place([chevron], 252 + i * 18, 64));
    add(`left${i}`, place([mirror(chevron)], 228 - i * 18, 64));
  }
  const words = { over: ['GAME OVER', 128], finish: ['FINISH', 206], goal: ['GOAL', 262], pause: ['PAUSE', 308] };
  for (const [id, [text, x]] of Object.entries(words)) seg[id] = { text, x, y: 92, size: 12, ghost: true };
  seg.demo = { text: 'DEMO', x: 128, y: 69, size: 12, ghost: true };
  seg.gameA = { text: 'GAME A', x: 374, y: 92, size: 10, ghost: true };
  seg.gameB = { text: 'GAME B', x: 422, y: 92, size: 10, ghost: true };
  seg.mute = { text: 'SOUND OFF', x: 14, y: 92, size: 10, ghost: true };

  for (let bend = -2; bend <= 2; bend++) {
    const straight = bend === 0;
    for (let i = 0; i < EDGE_DASHES; i++) {
      const near = 1.06 * 0.862 ** i;
      const far = near * 0.885;
      for (const side of [-1, 1]) {
        const a = at(near, side * 2.62, bend);
        const b = at(far, side * 2.62, bend);
        const w0 = 6 * near + 0.8;
        const w1 = 6 * far + 0.8;
        add(`edge${bend}_${side}_${i}`, [[[a[0] - w0, a[1]], [a[0] + w0, a[1]], [b[0] + w1, b[1]], [b[0] - w1, b[1]]]], straight);
      }
    }
    for (let row = 0; row < ROWS; row++) {
      const s = ROW_SCALE[row];
      for (let lane = 1; lane <= 5; lane++) {
        add(`rival${bend}_${row}_${lane}`, place(s > 0.3 ? RIVAL : RIVAL_SMALL, ...at(s, lane - 3, bend), s * 0.86), straight);
      }
      if (row > 0) {
        for (const side of [-1, 1]) add(`tree${bend}_${side}_${row}`, place(TREE, ...at(s, side * 4.35, bend), s * 1.05), straight);
      }
    }
  }
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    for (const lean of [-1, 0, 1]) {
      add(`bike${lane}_${lean}`, place(PLAYER, ...at(1, lane - 3), 1, lean * 0.36), lean === 0);
    }
    add(`crash${lane}`, place(WIPEOUT, ...at(1, lane - 3)), false);
  }
  return seg;
}

export const SEGMENTS = build();
