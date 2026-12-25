import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, autopilot, CIRCUITS, VMAX, holdSpeed } from '../www/js/sim.js';
import { SEGMENTS } from '../www/js/segments.js';
import { segmentsFor, rowAt } from '../www/js/view.js';

const DT = 1 / 60;
function race(round, mode = 'A', seed = 1) {
  const g = new Game(seed);
  g.start(mode);
  g.setupRace(round);
  g.state = 'race';
  return g;
}
const clear = (g) => { g.rivals = []; return g; };
const run = (g, seconds, input) => { for (let t = 0; t < seconds; t += DT) g.step(DT, input); };

test('the countdown leads into the race', () => {
  const g = new Game(1);
  g.start('A');
  run(g, 3.1, { steer: 0, throttle: 1 });
  assert.equal(g.state, 'race');
  assert.deepEqual(g.takeEvents().slice(0, 3), ['count', 'count', 'go']);
});

test('throttle, coasting and brake', () => {
  const g = clear(race(0));
  run(g, 6, { steer: 0, throttle: 1 });
  const fast = g.speed;
  assert.ok(fast > VMAX * 0.8 && fast <= VMAX);
  run(g, 0.5, { steer: 0, throttle: 0 });
  const coasting = g.speed;
  assert.ok(coasting < fast);
  run(g, 0.5, { steer: 0, throttle: -1 });
  assert.ok(coasting - g.speed > fast - coasting);
  run(g, 5, { steer: 0, throttle: -1 });
  assert.equal(g.speed, 0);
});

test('bends push outwards, and holdSpeed is where full lock just holds', () => {
  for (const curve of [-3, 3]) {
    for (const [factor, holds] of [[0.95, true], [1.08, false]]) {
      const g = clear(race(0));
      g.curveAt = () => curve;
      g.speed = holdSpeed(curve) * factor;
      g.movePlayer(DT, Math.sign(curve), 0);
      assert.equal((g.x - 3) * Math.sign(curve) > 0, holds);
    }
  }
});

test('hitting a rival costs a miss; three misses end the game', () => {
  const g = race(0);
  for (let miss = 1; miss <= 3; miss++) {
    g.rivals = [{ dist: g.dist + 5, lane: g.lane, speed: 0, cruise: 0 }];
    g.safe = 0;
    g.step(DT, { steer: 0, throttle: 0 });
    assert.equal(g.misses, miss);
    g.rivals = [];
    run(g, 2.3, { steer: 0, throttle: 0 });
  }
  assert.equal(g.state, 'over');
});

test('running wide at speed hits the barrier', () => {
  const g = clear(race(0));
  g.speed = VMAX;
  run(g, 1.2, { steer: 1, throttle: 1 });
  assert.equal(g.misses, 1);
});

test('finishing below the goal ends the game, making it goes to the next round', () => {
  for (const [ahead, state, round] of [[10, 'over', 0], [9, 'countdown', 1]]) {
    const g = race(0);
    g.dist = g.raceLength - 0.1;
    g.speed = 50;
    g.rivals = Array.from({ length: ahead }, () => ({ dist: 1e6, lane: 1, speed: 0, cruise: 0 }));
    run(g, 4.2, { steer: 0, throttle: 0 });
    assert.equal(g.state, state);
    assert.equal(g.round, round);
  }
});

test('depth rows', () => {
  assert.deepEqual([-20, -7, 6.9, 7, 100, 130].map(rowAt), [-1, 0, 0, 1, 5, 6]);
});

for (const mode of ['A', 'B']) {
  test(`game ${mode}: every circuit can be won, and only real segments light up`, () => {
    CIRCUITS.forEach((_, round) => {
      let won = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const g = race(round, mode, seed);
        for (let i = 0; g.state === 'race'; i++) {
          assert.ok(i < 60 * 200, 'race never ended');
          g.step(DT, autopilot(g));
          if (seed === 1 && i % 4 === 0) {
            for (const id of segmentsFor(g, { time: i * DT, lane: g.lane, muted: true, paused: true })) {
              assert.ok(SEGMENTS[id], `no segment ${id}`);
            }
          }
        }
        if (g.state === 'finish' && g.qualified) won++;
      }
      assert.ok(won >= 3, `round ${round + 1}: autopilot only qualified ${won}/6`);
    });
  });
}
