import { drawPattern } from './patterns.js';

const TAU = Math.PI * 2;

const COLORS = {
  dark: { flake: '#f4f6fa', top: '#ffffff', low: '#ccd8e8', edge: '#8fa3bf' },
  light: { flake: '#ffffff', top: '#ffffff', low: '#bdd3e8', edge: '#7f9dbb' },
};

export class Painter {
  constructor(ctx) {
    this.ctx = ctx;
    this.grain = ctx.createPattern(drawGrain(), 'repeat');
    this.setTheme(false);
  }

  setTheme(isLight) {
    this.isLight = isLight;
    this.colors = isLight ? COLORS.light : COLORS.dark;
  }

  flake(x, y, r, alpha) {
    const { ctx, colors } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors.flake;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (this.isLight) {
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drift({ left, top, drift }) {
    let first = -1;
    for (let i = 0; i <= drift.count; i += 1) {
      if (first >= 0 && !drift.isLinked(i)) {
        if (i - first > 2) this.run(left, top, drift, first, i - 1);
        first = -1;
      }
      if (first < 0 && i < drift.count && !Number.isNaN(drift.base[i])) first = i;
    }
  }

  run(left, top, drift, first, last) {
    const { ctx, colors } = this;
    const { step, base, h } = drift;
    let highest = 0;
    let level = Infinity;
    ctx.beginPath();
    for (let i = first; i <= last; i += 1) {
      highest = Math.max(highest, h[i]);
      level = Math.min(level, base[i]);
      ctx.lineTo(left + i * step, top + base[i] - h[i]);
    }
    if (highest < 0.4) return;
    for (let i = last; i >= first; i -= 1) ctx.lineTo(left + i * step, top + base[i] + Math.min(drift.joined ? 4 + 2 * Math.sin(i / 19 + drift.phase) : 5, h[i] * 0.6));
    ctx.closePath();
    const shade = ctx.createLinearGradient(0, top + level - highest, 0, top + level + 5);
    shade.addColorStop(0, colors.top);
    shade.addColorStop(1, colors.low);
    ctx.fillStyle = shade;
    ctx.fill();
    if (highest > 6) {
      this.grain.setTransform(new DOMMatrix([1, 0, 0, 1, left, top])); // the grain goes with the ledge
      ctx.fillStyle = this.grain;
      ctx.fill();
    }
    if (this.isLight) {
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  ball({ x, y, r, angle, up, down, pattern }) {
    if (r < 0.5) return;
    const { ctx, colors } = this;
    ctx.save();
    ctx.translate(x, y);
    const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    shade.addColorStop(0, '#ffffff');
    shade.addColorStop(0.6, '#eff3f8');
    shade.addColorStop(1, colors.low);
    ctx.fillStyle = shade;
    ctx.strokeStyle = colors.edge;
    ctx.globalAlpha = 1;
    ctx.lineWidth = this.isLight ? 1 : 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (!up && !down) {
      // The pattern shows that the ball rolls.
      ctx.rotate(angle);
      drawPattern(ctx, r, pattern);
    }
    ctx.restore();
  }

  /** Back half first, then the front one, so that the whirl looks round. */
  tornado(tornado, isFront) {
    const { ctx, colors } = this;
    const { height, age } = tornado;
    ctx.save();
    ctx.strokeStyle = this.isLight ? colors.edge : colors.flake;
    ctx.lineCap = 'round';
    for (let i = 0; i <= 30; i += 1) {
      const rise = i / 30;
      const radius = tornado.radius(rise);
      const start = (isFront ? 0 : Math.PI) + Math.sin(age * 7 + i) * 0.35;
      ctx.globalAlpha = (isFront ? 0.2 : 0.11) * (1 - rise * 0.45);
      ctx.lineWidth = 7 + radius * 0.17;
      ctx.beginPath();
      ctx.ellipse(tornado.middle(rise), height * (1 - rise * 1.05), radius, radius * 0.2 + 2, 0, start, start + Math.PI * 0.95);
      ctx.stroke();
    }
    ctx.restore();
    for (const { turn, rise, wide, r } of tornado.specks) {
      const place = (rise + age * 0.45) % 1;
      const angle = turn + age * (11 - 5 * place);
      if (Math.sin(angle) > 0 !== isFront) continue;
      const radius = tornado.radius(place) * wide;
      this.flake(tornado.middle(place) + Math.cos(angle) * radius, height * (1 - place * 1.05) + Math.sin(angle) * radius * 0.2, r, isFront ? 0.95 : 0.5);
    }
  }
}

/** Soft shadows made of grains, as in deep snow. */
function drawGrain() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 512, height: 128 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(96, 124, 160, 0.3)';
  for (let i = 0; i < 9000; i += 1) {
    const [x, y] = [Math.random() * 512, Math.random() * 128];
    const shadow = Math.sin((x * TAU) / 256 + Math.sin((y * TAU) / 128) * 1.3) * 0.5 + 0.2;
    if (Math.random() < shadow) ctx.fillRect(x, y, 1.2, 1.2);
  }
  return canvas;
}
