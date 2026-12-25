// Game rules. No DOM, no timers, no Math.random: everything here can run headless.
// Lateral position is in lanes: 1..5 are tarmac, 0 and 6 are the verges.
// curve > 0 is a right-hander; the bike is pushed towards the outside of a bend.

export const VMAX = 83; // m/s, about 300 km/h
export const LAPS = 3;
export const RIVALS = 19;
export const MAX_MISSES = 3;

const STEER = 3.4; // lanes per second at full lock
const DRIFT = 2.2; // lanes per second per unit of curve at VMAX
const CRASH_TIME = 2.2;
const SAFE_TIME = 2;

// Each circuit is one lap of [metres, curve]; |curve| 1 is flat out, 3 needs real braking.
// goal: finish at least this high to go on. pace: the rivals' cruising speed as a share of VMAX.
export const CIRCUITS = [
  { goal: 10, pace: 0.735, lap: [[420, 0], [200, 1], [260, 0], [180, -1], [240, 0], [170, 2], [330, 0], [200, -1]] },
  { goal: 8, pace: 0.735, lap: [[380, 0], [180, -2], [200, 0], [160, 2], [260, 0], [220, 1], [160, 0], [170, -2], [270, 0]] },
  { goal: 6, pace: 0.735, lap: [[400, 0], [130, 3], [220, 0], [200, -1], [140, 1], [240, 0], [140, -3], [300, 0], [230, 1]] },
  { goal: 4, pace: 0.730, lap: [[320, 0], [160, 2], [140, -2], [240, 0], [140, 3], [220, 0], [220, -1], [160, 0], [140, -3], [260, 0]] },
  { goal: 3, pace: 0.685, lap: [[360, 0], [140, -3], [160, 0], [140, 3], [180, 0], [160, -2], [160, 2], [220, 0], [130, 3], [130, -3], [220, 0]] },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fastest speed at which full lock still holds the line through a bend. */
export const holdSpeed = (curve) =>
  curve ? VMAX * Math.min(1, Math.sqrt(STEER / (DRIFT * Math.abs(curve)))) : VMAX;

export class Game {
  constructor(seed = 1) {
    this.random = rng(seed);
    this.events = [];
    this.state = 'attract';
    this.mode = 'A';
    this.score = 0;
    this.setupRace(0);
  }

  start(mode) {
    this.mode = mode;
    this.score = 0;
    this.setupRace(0);
    this.state = 'countdown';
  }

  setupRace(round) {
    this.round = round;
    const circuit = CIRCUITS[round % CIRCUITS.length];
    this.lap = circuit.lap;
    this.goal = circuit.goal;
    this.lapLength = this.lap.reduce((sum, [len]) => sum + len, 0);
    this.raceLength = this.lapLength * LAPS;
    this.dist = 0;
    this.x = 3;
    this.speed = 0;
    this.steer = 0;
    this.misses = 0;
    this.crash = 0; // seconds of wipe-out left
    this.safe = 0; // seconds of invulnerability left
    this.timer = 3; // countdown, or time left on the result screen
    this.lapNo = 1;
    this.best = RIVALS + 1;
    this.tickNo = 0;

    const hard = this.mode === 'B';
    const loops = Math.floor(round / CIRCUITS.length);
    const pace = circuit.pace + (hard ? 0.015 : 0) + Math.min(loops, 5) * 0.015;
    this.wander = hard ? 0.55 : 0.3; // chance per second of a lane change
    this.rivals = Array.from({ length: RIVALS }, (_, i) => ({
      dist: 16 + i * (hard ? 44 : 40) + this.random() * 12,
      lane: 1 + Math.floor(this.random() * 5),
      speed: 0,
      cruise: VMAX * (pace + (this.random() - 0.5) * 0.03),
    }));
  }

  get position() {
    return 1 + this.rivals.filter((r) => r.dist > this.dist).length;
  }

  get lane() {
    return clamp(Math.round(this.x), 0, 6);
  }

  get qualified() {
    return this.position <= this.goal;
  }

  curveAt(dist) {
    let d = ((dist % this.lapLength) + this.lapLength) % this.lapLength;
    for (const [len, curve] of this.lap) {
      if (d < len) return curve;
      d -= len;
    }
    return 0;
  }

  /** Next bend that starts within `range` metres, or 0. */
  bendAhead(range) {
    const now = this.curveAt(this.dist);
    for (let d = 10; d <= range; d += 10) {
      const c = this.curveAt(this.dist + d);
      if (c && c !== now) return c;
    }
    return 0;
  }

  /** @param input {steer: -1..1, throttle: -1 (brake)..1} */
  step(dt, input) {
    if (this.state === 'attract') {
      input = autopilot(this);
      this.ride(dt, input);
      if (this.dist >= this.raceLength || this.misses >= MAX_MISSES) this.setupRace((this.round + 1) % CIRCUITS.length);
    } else if (this.state === 'countdown') {
      const before = Math.ceil(this.timer);
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'race';
        this.events.push('go');
      } else if (Math.ceil(this.timer) !== before) this.events.push('count');
    } else if (this.state === 'race') {
      this.ride(dt, input);
      if (this.misses >= MAX_MISSES && this.crash <= 0) this.gameOver();
      else if (this.dist >= this.raceLength) this.finish();
    } else if (this.state === 'finish') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.qualified) {
          this.setupRace(this.round + 1);
          this.state = 'countdown';
        } else this.gameOver();
      }
    } else if (this.state === 'over') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'attract';
        this.setupRace(0);
      }
    }
  }

  finish() {
    this.state = 'finish';
    this.timer = 4;
    this.score += (RIVALS + 2 - this.position) * 10;
    this.events.push(this.qualified ? 'win' : 'lose');
  }

  gameOver() {
    this.state = 'over';
    this.timer = 6;
    this.events.push('over');
  }

  ride(dt, { steer, throttle }) {
    const wasCrashed = this.crash > 0;
    if (wasCrashed) {
      this.crash -= dt;
      if (this.crash <= 0) {
        this.crash = 0;
        this.safe = SAFE_TIME;
        this.x = clamp(Math.round(this.x), 1, 5);
      }
      this.steer = 0;
    } else {
      this.movePlayer(dt, clamp(steer, -1, 1), clamp(throttle, -1, 1));
    }
    this.moveRivals(dt);
    if (!wasCrashed) this.checkCollisions(dt);

    const pos = this.position;
    if (pos < this.best) {
      this.score += (this.best - pos) * 10;
      this.best = pos;
      this.events.push('pass');
    }
    const lapNo = Math.min(LAPS, 1 + Math.floor(this.dist / this.lapLength));
    if (lapNo > this.lapNo) this.events.push('lap');
    this.lapNo = lapNo;
    const tickNo = Math.floor(this.dist / 9);
    if (tickNo !== this.tickNo) this.events.push('tick');
    this.tickNo = tickNo;
  }

  movePlayer(dt, steer, throttle) {
    this.steer = steer;
    const r = this.speed / VMAX;
    let accel = (throttle > 0 ? 18 : 32) * throttle - 18 * r * r;
    if (throttle <= 0) accel -= 3;
    const offRoad = this.x < 0.5 || this.x > 5.5;
    if (offRoad && this.speed > VMAX * 0.3) accel -= 26;
    this.speed = clamp(this.speed + accel * dt, 0, VMAX);
    this.dist += this.speed * dt;

    const curve = this.curveAt(this.dist);
    this.x += (steer * STEER * Math.min(1, this.speed / 15) - curve * DRIFT * r * r) * dt;
    if (this.x < -0.4 || this.x > 6.4) {
      this.x = clamp(this.x, -0.4, 6.4);
      if (this.speed > VMAX * 0.45) this.wipeOut(); // into the barrier
    }
  }

  moveRivals(dt) {
    for (const r of this.rivals) {
      const gap = r.dist - this.dist;
      let target = Math.min(r.cruise, holdSpeed(this.curveAt(r.dist)) * 0.85);

      // Look for something to run into: another rival, or the player if coming from behind.
      let blocker = null;
      for (const o of this.rivals) {
        const d = o.dist - r.dist;
        if (o !== r && o.lane === r.lane && d > 0 && d < 12) blocker = o;
      }
      if (gap < 0 && gap > -16 && r.lane === this.lane) blocker = this;

      // Never swerve right in front of the player: a crash must be avoidable.
      const nearPlayer = gap > -9 && gap < 20;
      if (blocker) {
        const lane = r.lane + (r.lane <= 1 ? 1 : r.lane >= 5 ? -1 : this.random() < 0.5 ? 1 : -1);
        if (!nearPlayer && this.laneFree(r, lane)) r.lane = lane;
        else target = Math.min(target, Math.max(0, blocker.speed - 1));
      } else if (!nearPlayer && this.random() < this.wander * dt) {
        const lane = r.lane + (this.random() < 0.5 ? -1 : 1);
        if (lane >= 1 && lane <= 5 && this.laneFree(r, lane)) r.lane = lane;
      }
      const pull = 1 + 14 * (1 - (r.speed / VMAX) ** 2);
      r.speed += clamp(target - r.speed, -34 * dt, pull * dt);
      r.dist += r.speed * dt;
    }
  }

  laneFree(self, lane) {
    return this.rivals.every((o) => o === self || o.lane !== lane || Math.abs(o.dist - self.dist) > 12);
  }

  checkCollisions(dt) {
    const hit = this.rivals.some((r) => r.lane === this.lane && r.dist - this.dist > -4 && r.dist - this.dist < 6);
    if (this.safe > 0) {
      this.safe -= dt;
      if (this.safe <= 0) this.safe = hit ? 0.1 : 0; // stay safe until clear
    } else if (hit) this.wipeOut();
  }

  wipeOut() {
    if (this.crash > 0) return;
    this.crash = CRASH_TIME;
    this.speed = 0;
    this.misses += 1;
    this.events.push('crash');
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Plays the attract-mode demo; the tests also use it to check the race balance. */
export function autopilot(game) {
  const { x, dist, speed } = game;
  const blocked = (lane) =>
    game.rivals.some((r) => r.lane === lane && r.dist - dist > -7 && r.dist - dist < 34);
  let target = game.lane;
  if (target < 1 || target > 5 || blocked(target)) {
    const free = [1, 2, 3, 4, 5].filter((l) => !blocked(l));
    free.sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
    target = free[0] ?? clamp(target, 1, 5);
  }
  const r = speed / VMAX;
  const steer = (target - x) * 2 + (game.curveAt(dist) * DRIFT * r * r) / STEER;
  let limit = VMAX;
  for (let d = 0; d <= 90; d += 10) {
    const v = holdSpeed(game.curveAt(dist + d)) * 0.92;
    limit = Math.min(limit, Math.sqrt(v * v + 2 * 25 * d));
  }
  const inTheWay = game.rivals.some((o) => o.lane === game.lane && o.dist > dist && o.dist - dist < 14);
  return { steer: clamp(steer, -1, 1), throttle: speed > limit || inTheWay ? -1 : 1 };
}
