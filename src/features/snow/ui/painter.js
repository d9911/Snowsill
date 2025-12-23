const TAU = Math.PI * 2;
const SCARVES = ['#b8322f', '#26756f', '#c77d14', '#6a4a9c', '#2f62ad'];
const DENTS = [[0.45, 0.3, 0.2], [2.4, 0.55, 0.14], [4.1, 0.4, 0.24], [5.4, 0.62, 0.12]]; // angle, distance, size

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

  ball({ x, y, r, angle, up, down }) {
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
      // Dents show that the ball rolls.
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(120, 150, 185, 0.28)';
      for (const [turn, distance, size] of DENTS) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(turn) * distance * r, Math.sin(turn) * distance * r, size * r, size * r * 0.6, turn, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Arms, scarf and face of a stack; `balls` go from the lowest to the head. */
  clothes(balls, mouse) {
    const head = balls.at(-1);
    const body = balls.at(-2);
    const { ctx } = this;
    if (head.face <= 0) return;
    const show = head.face;
    const size = body.r + head.r;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = show;
    ctx.strokeStyle = this.isLight ? '#4c382b' : '#9a7a61';
    ctx.lineWidth = Math.max(1.2, size * 0.05);
    const waving = clamp(-(balls[0].vy ?? 0) / 500, -0.6, 0.6);
    for (const side of [-1, 1]) {
      const ax = body.x + side * body.r * 0.86;
      const ay = body.y - body.r * 0.25;
      const bx = ax + side * size * 0.38 * show;
      const by = ay - size * (0.2 + waving * 0.4) * show;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.moveTo(ax + (bx - ax) * 0.62, ay + (by - ay) * 0.62);
      ctx.lineTo(bx, by + size * 0.14);
      ctx.stroke();
    }

    const { r } = head;
    const neck = head.y + r * 0.86;
    ctx.strokeStyle = SCARVES[balls[0].scarf % SCARVES.length];
    ctx.lineWidth = size * 0.14;
    ctx.beginPath();
    ctx.moveTo(head.x - r * 0.72, neck - size * 0.03);
    ctx.quadraticCurveTo(head.x, neck + size * 0.13, head.x + r * 0.72, neck - size * 0.03);
    ctx.moveTo(head.x + r * 0.38, neck + size * 0.05);
    ctx.lineTo(head.x + r * 0.5 - head.off * 0.6, neck + size * 0.3);
    ctx.stroke();

    let lookX = 0;
    let lookY = 0;
    if (mouse) {
      const dx = mouse.x - head.x;
      const dy = mouse.y - head.y;
      const distance = Math.hypot(dx, dy) || 1;
      const share = Math.min(1, distance / 120) / distance;
      lookX = dx * share;
      lookY = dy * share;
    }
    const fx = head.x + lookX * r * 0.22;
    const fy = head.y - r * 0.1 + lookY * r * 0.16;
    ctx.fillStyle = '#20242a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(fx + side * r * 0.32, fy - r * 0.14, Math.max(1.1, r * 0.105), 0, TAU);
      ctx.fill();
    }
    const direction = lookX < 0 ? -1 : 1;
    ctx.fillStyle = '#e0702a';
    ctx.beginPath();
    ctx.moveTo(fx, fy + r * 0.04);
    ctx.lineTo(fx + direction * r * (0.25 + Math.abs(lookX) * 0.45), fy + r * 0.2);
    ctx.lineTo(fx, fy + r * 0.27);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
