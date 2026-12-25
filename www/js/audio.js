// A one-voice piezo buzzer: a new sound cuts off the old one unless that matters more.
const TUNES = {
  // [hertz, seconds] pairs, and a priority
  tick: [0, [[190, 0.012]]],
  pass: [2, [[1050, 0.05], [1400, 0.07]]],
  count: [3, [[700, 0.12]]],
  go: [3, [[1400, 0.4]]],
  lap: [3, [[900, 0.07], [1200, 0.07], [900, 0.07], [1200, 0.07]]],
  crash: [4, [[420, 0.06], [300, 0.06], [380, 0.06], [240, 0.06], [300, 0.06], [180, 0.08], [220, 0.08], [120, 0.25]]],
  win: [5, [[784, 0.12], [988, 0.12], [1175, 0.12], [1568, 0.24], [1175, 0.12], [1568, 0.5]]],
  lose: [5, [[523, 0.2], [440, 0.2], [349, 0.2], [262, 0.5]]],
  over: [5, [[392, 0.25], [330, 0.25], [262, 0.25], [196, 0.7]]],
};

export class Buzzer {
  muted = false;
  until = 0;
  priority = 0;

  /** Browsers only allow sound after a tap or key press. */
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.osc = this.ctx.createOscillator();
      this.osc.type = 'square';
      this.osc.connect(this.gain).connect(this.ctx.destination);
      this.osc.start();
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }

  play(name, pitch = 1) {
    if (!this.ctx || this.muted) return;
    const [priority, notes] = TUNES[name];
    let t = this.ctx.currentTime;
    if (t < this.until && priority < this.priority) return;
    this.gain.gain.cancelScheduledValues(t);
    this.osc.frequency.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(name === 'tick' ? 0.03 : 0.07, t);
    for (const [hz, len] of notes) {
      this.osc.frequency.setValueAtTime(hz * pitch, t);
      t += len;
    }
    this.gain.gain.setValueAtTime(0, t);
    this.until = t;
    this.priority = priority;
  }

  silence() {
    if (!this.ctx) return;
    this.gain.gain.cancelScheduledValues(0);
    this.gain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.until = 0;
  }
}
