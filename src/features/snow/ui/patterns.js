const TAU = Math.PI * 2;

const PATTERNS = {
  dents(ctx, r, { spots }) {
    for (const { turn, far, size } of spots) {
      ctx.beginPath();
      ctx.ellipse(Math.cos(turn) * far * r, Math.sin(turn) * far * r, size * r * 0.24, size * r * 0.14, turn, 0, TAU);
      ctx.fill();
    }
  },
  /** Snow wound round and round, as in a ball rolled along a drift. */
  spiral(ctx, r, { way }) {
    ctx.beginPath();
    for (let i = 0; i <= 70; i += 1) {
      const far = (i / 70) * r * 0.84;
      ctx.lineTo(Math.cos(i * 0.2 * way) * far, Math.sin(i * 0.2 * way) * far);
    }
    ctx.stroke();
  },
  speckles(ctx, r, { spots }) {
    for (const { turn, far, size } of spots) {
      ctx.beginPath();
      ctx.arc(Math.cos(turn * 3) * far * 1.1 * r, Math.sin(turn * 3) * far * 1.1 * r, Math.max(0.6, size * r * 0.065), 0, TAU);
      ctx.fill();
    }
  },
  layers(ctx, r, { way }) {
    for (const [at, half] of [[-0.5, 0.62], [-0.12, 0.8], [0.26, 0.76], [0.58, 0.52]]) {
      ctx.beginPath();
      ctx.moveTo(-half * r, at * r);
      ctx.quadraticCurveTo(0, (at + 0.2 * way) * r, half * r, at * r);
      ctx.stroke();
    }
  },
  /** Needles and twigs that stuck to the snow. */
  twigs(ctx, r, { spots }) {
    ctx.strokeStyle = '#8b6a50';
    ctx.lineWidth = Math.max(0.8, r * 0.055);
    for (const { turn, far, size, lean } of spots) {
      ctx.save();
      ctx.translate(Math.cos(turn) * far * 0.8 * r, Math.sin(turn) * far * 0.8 * r);
      ctx.rotate(lean);
      const half = size * r * 0.26;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(half * 0.6, -half * 0.7);
      ctx.stroke();
      ctx.restore();
    }
  },
  star(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const [cos, sin] = [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)];
      const at = (along, off) => [(cos * along - sin * off) * r, (sin * along + cos * off) * r];
      ctx.moveTo(0, 0);
      ctx.lineTo(...at(0.68, 0));
      ctx.moveTo(...at(0.58, 0.16));
      ctx.lineTo(...at(0.4, 0));
      ctx.lineTo(...at(0.58, -0.16));
    }
    ctx.stroke();
  },
  /** Lumps stuck on top. */
  crumbs(ctx, r, { spots }) {
    for (const { turn, far, size } of spots) {
      const [x, y] = [Math.cos(turn) * far * r, Math.sin(turn) * far * r];
      const radius = size * r * 0.2;
      ctx.beginPath();
      ctx.arc(x, y + radius * 0.25, radius, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.86, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
};

/** Draws the pattern of a ball around the origin; the caller has already turned the canvas. */
export function drawPattern(ctx, r, pattern) {
  ctx.fillStyle = pattern.tint;
  ctx.strokeStyle = pattern.tint;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.9, r * 0.09);
  PATTERNS[pattern.kind](ctx, r, pattern);
}
