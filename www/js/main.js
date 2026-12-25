import { Game } from './sim.js';
import { segmentsFor } from './view.js';
import { Lcd } from './lcd.js';
import { Buzzer } from './audio.js';
import { Controls } from './controls.js';

const STEP = 1 / 60;
const LCD_CLOCK = 1 / 16; // the display changes in visible steps, like the real thing

const $ = (id) => document.getElementById(id);
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};

const game = new Game(Date.now());
const lcd = new Lcd($('lcd'));
const buzzer = new Buzzer();
const controls = new Controls($('steer'), $('throttle'), () => {
  // Reaching for the controls means wanting to ride: leave the demo, or a pause.
  if (game.state === 'attract') start('A');
  else paused = false;
});

let high = Number(store.get('high')) || 0;
let paused = false;
let lane = 3;
let on = new Set();
let time = 0;
let owed = 0;
let lcdOwed = LCD_CLOCK;
let last = performance.now();
buzzer.muted = store.get('muted') === '1';

const playing = () => game.state !== 'attract' && game.state !== 'over';

function start(mode) {
  buzzer.unlock();
  paused = false;
  game.start(mode);
  buzzer.play('count');
}
function pause(want = !paused) {
  paused = want && playing();
  if (paused) buzzer.silence();
}
function mute() {
  buzzer.unlock();
  buzzer.muted = !buzzer.muted;
  if (buzzer.muted) buzzer.silence();
  else buzzer.play('count');
  store.set('muted', buzzer.muted ? '1' : '0');
}

const buttons = { gameA: () => start('A'), gameB: () => start('B'), pause: () => pause(), sound: mute };
const SHORTCUTS = { Digit1: 'gameA', Digit2: 'gameB', KeyP: 'pause', Escape: 'pause', KeyM: 'sound' };
const PRESS_MS = 160; // even a quick tap must be seen

function showPress(button) {
  button.classList.add('down');
  button.pressedAt = performance.now();
}
function showRelease(button) {
  const { pressedAt } = button;
  setTimeout(() => {
    if (button.pressedAt === pressedAt) button.classList.remove('down');
  }, Math.max(0, pressedAt + PRESS_MS - performance.now()));
}
/** Buttons stay down and lit while what they stand for is on. */
function showStates() {
  const lit = {
    gameA: playing() && game.mode === 'A', gameB: playing() && game.mode === 'B', pause: paused, sound: !buzzer.muted,
  };
  for (const id in lit) $(id).setAttribute('aria-pressed', lit[id]);
}

for (const [id, action] of Object.entries(buttons)) {
  const button = $(id);
  button.addEventListener('click', action);
  button.addEventListener('pointerdown', () => showPress(button));
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
    button.addEventListener(end, () => button.classList.contains('down') && showRelease(button));
  }
}
// Nothing may keep focus, or Space (brake) and Enter (start) would press it again.
for (const b of document.querySelectorAll('button, a')) b.addEventListener('click', () => b.blur());

addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const id = e.code === 'Enter' && !playing() ? 'gameA' : SHORTCUTS[e.code];
  if (!id) return;
  e.preventDefault();
  showPress($(id));
  showRelease($(id));
  buttons[id]();
});
addEventListener('blur', () => pause(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true);
});
addEventListener('contextmenu', (e) => e.preventDefault());
new ResizeObserver(() => lcd.resize()).observe($('lcd'));

function handleEvents() {
  const demo = game.state === 'attract';
  for (const e of game.takeEvents()) {
    if (demo) continue;
    buzzer.play(e, e === 'tick' ? 0.6 + game.speed / 60 : 1);
    if (e === 'crash') controls.reset();
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  const input = controls.update(dt);
  if (!paused) {
    for (owed += dt; owed >= STEP; owed -= STEP) game.step(STEP, input);
    handleEvents();
  }
  if (game.score > high) {
    high = game.score;
    store.set('high', high);
  }
  lcdOwed += dt;
  if (lcdOwed >= LCD_CLOCK) {
    lcdOwed %= LCD_CLOCK;
    if (Math.abs(game.x - lane) > 0.58) lane = game.lane; // no flicker between two lanes
    on = segmentsFor(game, { high, muted: buzzer.muted, paused, time, lane });
    showStates();
  }
  lcd.draw(on, dt);
  requestAnimationFrame(frame);
}
lcd.resize();
requestAnimationFrame(frame);
