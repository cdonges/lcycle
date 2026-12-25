// Steering and throttle from the two sliders (touch or mouse) and the keyboard.
const KEYS = {
  ArrowLeft: ['steer', -1], KeyA: ['steer', -1], ArrowRight: ['steer', 1], KeyD: ['steer', 1],
  ArrowUp: ['throttle', 1], KeyW: ['throttle', 1],
  ArrowDown: ['throttle', -1], KeyS: ['throttle', -1], Space: ['throttle', -1],
};
const DEAD = 0.1; // counts as the middle; the knob itself is never moved there
const KEY_SPEED = 2.2; // slider travel per second while a key is held; the full range is 2
const KNOB = 46; // knob length along its track in px, as in style.css

const clamp = (v) => Math.max(-1, Math.min(1, v));

export class Controls {
  /** @param onUse called whenever the player touches a slider or presses a driving key */
  constructor(steerPad, throttlePad, onUse) {
    this.onUse = onUse;
    this.held = new Set();
    this.slider = { steer: 0, throttle: 0 }; // only the player moves these, except reset()
    this.pointer = { steer: null, throttle: null };
    this.pads = { steer: steerPad, throttle: throttlePad };
    this.bind('steer', (r, e) => ((e.clientX - r.left - KNOB / 2) / (r.width - KNOB)) * 2 - 1);
    this.bind('throttle', (r, e) => 1 - ((e.clientY - r.top - KNOB / 2) / (r.height - KNOB)) * 2);
    addEventListener('keydown', (e) => {
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      this.onUse();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.letGo());
  }

  letGo() {
    this.held.clear();
    this.pointer.steer = this.pointer.throttle = null;
  }

  /** Both sliders to the middle. Also drops any hold, or a thumb still down would undo it. */
  reset() {
    this.letGo();
    this.slider.steer = this.slider.throttle = 0;
  }

  // The whole pad is touchable, not just the knob, so thumbs can wander.
  bind(axis, read) {
    const pad = this.pads[axis];
    const track = pad.querySelector('.track');
    const at = (e) => read(track.getBoundingClientRect(), e);
    let offset = 0;
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.pointer[axis] !== null) return;
      this.pointer[axis] = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      // Taking hold of the knob must not move it; touching elsewhere brings it there.
      const gap = this.slider[axis] - at(e);
      offset = Math.abs(gap) < 0.35 ? gap : 0;
      this.slider[axis] = clamp(at(e) + offset);
      this.onUse();
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.pointer[axis]) this.slider[axis] = clamp(at(e) + offset);
    });
    const up = (e) => {
      if (e.pointerId === this.pointer[axis]) this.pointer[axis] = null;
    };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
  }

  update(dt) {
    for (const code of this.held) {
      const [axis, way] = KEYS[code];
      this.slider[axis] = clamp(this.slider[axis] + way * KEY_SPEED * dt);
    }
    const input = {};
    for (const axis of ['steer', 'throttle']) {
      const s = this.slider[axis];
      this.pads[axis].style.setProperty('--v', s.toFixed(3));
      input[axis] = Math.abs(s) < DEAD ? 0 : (s - Math.sign(s) * DEAD) / (1 - DEAD);
    }
    return input;
  }
}
