// Draws the glass: printed artwork, faint unlit segments, and lit ones with LCD persistence.
import { W, H, SEGMENTS, LABELS } from './segments.js';

const INK = '#161d1a';
const FONT = '"Arial Narrow", "Roboto Condensed", Arial, Helvetica, sans-serif';

export class Lcd {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = new Map(); // id -> how dark, 0..1
    this.paths = {};
    for (const [id, { polys }] of Object.entries(SEGMENTS)) {
      if (!polys) continue;
      const path = new Path2D();
      for (const poly of polys) {
        poly.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
        path.closePath();
      }
      this.paths[id] = path;
    }
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width * Math.min(devicePixelRatio || 1, 2.5)));
    if (width === this.canvas.width && this.back) return;
    this.canvas.width = width;
    this.canvas.height = Math.round((width * H) / W);
    this.scale = width / W;
    this.back = this.paintBack();
  }

  fill(ctx, id) {
    const seg = SEGMENTS[id];
    if (seg.text) {
      ctx.font = `bold ${seg.size}px ${FONT}`;
      ctx.fillText(seg.text, seg.x, seg.y);
    } else ctx.fill(this.paths[id], 'evenodd');
  }

  layer() {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d');
    ctx.scale(this.scale, this.scale);
    return [c, ctx];
  }

  paintBack() {
    const [c, ctx] = this.layer();
    ctx.fillStyle = '#b4bda3';
    ctx.fillRect(0, 0, W, H);

    // Artwork printed behind the glass, in a few flat inks.
    const sun = [240, 104, 40];
    ctx.fillStyle = '#d3a066';
    ctx.beginPath();
    ctx.arc(...sun, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#b4bda3';
    for (let i = 0; i < 4; i++) ctx.fillRect(195, 98 - i * 8, 90, 3.2 - i * 0.6);
    const ridge = (colour, pts) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, 110);
      pts.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(W, 110);
      ctx.fill();
    };
    ridge('#93aaa3', [[0, 88], [34, 74], [62, 86], [104, 68], [150, 92], [186, 104], [300, 104], [338, 88], [380, 72], [420, 88], [452, 76], [480, 86]]);
    ridge('#7f9a86', [[0, 98], [50, 92], [96, 99], [140, 96], [200, 104], [282, 104], [330, 97], [392, 94], [440, 99], [480, 93]]);
    ctx.fillStyle = '#abb795';
    ctx.fillRect(0, 104, W, H - 104);
    ctx.fillStyle = '#8d3f35';
    ctx.fillRect(0, 48, W, 1.5);
    ctx.font = `bold 9px ${FONT}`;
    for (const { text, x } of LABELS) ctx.fillText(text, x, 10.5);

    // Unlit segments: flatten them first so overlaps do not add up.
    const [ghost, g] = this.layer();
    g.fillStyle = INK;
    for (const id in SEGMENTS) if (SEGMENTS[id].ghost) this.fill(g, id);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.045;
    ctx.drawImage(ghost, 0, 0);
    return c;
  }

  draw(on, dt) {
    const { ctx, level, scale } = this;
    for (const id of on) if (!level.has(id)) level.set(id, 0);
    for (const [id, v] of level) {
      const next = on.has(id) ? Math.min(1, v + dt / 0.045) : v - dt / 0.11;
      if (next <= 0) level.delete(id);
      else level.set(id, next);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.back, 0, 0);
    ctx.fillStyle = INK;
    // The segments float above the backing, so they cast a soft offset shadow.
    for (const [offset, alpha] of [[2.2, 0.16], [0, 0.93]]) {
      ctx.setTransform(scale, 0, 0, scale, offset * scale, offset * scale);
      for (const [id, v] of level) {
        ctx.globalAlpha = v * alpha;
        this.fill(ctx, id);
      }
    }
  }
}
