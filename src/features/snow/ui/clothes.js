const TAU = Math.PI * 2;
const COAL = '#20242a';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function line(ctx, ...points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

const ARMS = {
  fork(ctx, at) {
    line(ctx, at(0), at(1));
    line(ctx, at(0.62), at(1.02, -0.24));
  },
  twigs(ctx, at) {
    line(ctx, at(0), at(1));
    line(ctx, at(0.55), at(0.9, 0.26));
    line(ctx, at(0.7), at(1.08, -0.22));
    line(ctx, at(0.35), at(0.55, -0.2));
  },
  bare(ctx, at) {
    line(ctx, at(0), at(0.5, 0.1), at(1.05, -0.06));
  },
  mittens(ctx, at, look, size) {
    line(ctx, at(0), at(0.95));
    ctx.fillStyle = look.hatColor;
    dot(ctx, ...at(1), size * 0.085);
    dot(ctx, ...at(0.9, 0.12), size * 0.045);
  },
};

function drawArms(ctx, body, size, look, wave, isLight) {
  ctx.strokeStyle = isLight ? '#4c382b' : '#9a7a61';
  ctx.lineWidth = Math.max(1.2, size * 0.05);
  [-1, 1].forEach((side, i) => {
    const [x, y] = [body.x + side * body.r * 0.86, body.y - body.r * 0.25];
    const lift = look.lift[i] + wave;
    const length = Math.hypot(0.38, 0.2) * size;
    const turn = Math.atan2(-0.2 - lift * 0.6, 0.38);
    // A place along the arm; `off` goes across it.
    const at = (along, off = 0) => [
      x + side * (Math.cos(turn) * along - Math.sin(turn) * off) * length,
      y + (Math.sin(turn) * along + Math.cos(turn) * off) * length,
    ];
    ARMS[look.arms](ctx, at, look, size);
  });
}

function drawScarf(ctx, { x, y, r, off }, size, look) {
  const neck = y + r * 0.86;
  const wrap = () => {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.72, neck - size * 0.03);
    ctx.quadraticCurveTo(x, neck + size * 0.13, x + r * 0.72, neck - size * 0.03);
    ctx.moveTo(x + look.knot * r * 0.38, neck + size * 0.05);
    ctx.lineTo(x + look.knot * r * 0.5 - off * 0.6, neck + size * 0.32);
    ctx.stroke();
  };
  ctx.strokeStyle = look.scarf;
  ctx.lineWidth = size * 0.14;
  wrap();
  if (!look.stripes) return;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = look.stripes;
  ctx.setLineDash([size * 0.055, size * 0.085]);
  wrap();
  ctx.restore();
}

const EYES = {
  coal: (ctx, x, y, r) => dot(ctx, x, y, r * 0.105),
  big(ctx, x, y, r, look) {
    ctx.fillStyle = '#ffffff';
    dot(ctx, x, y, r * 0.2);
    ctx.lineWidth = Math.max(0.6, r * 0.04);
    ctx.strokeStyle = '#7f93ab';
    ctx.stroke();
    ctx.fillStyle = COAL;
    dot(ctx, x + look.x * r * 0.08, y + look.y * r * 0.08, r * 0.1);
  },
  buttons(ctx, x, y, r) {
    ctx.fillStyle = '#2f62ad';
    dot(ctx, x, y, r * 0.15);
    ctx.fillStyle = '#ffffff';
    dot(ctx, x - r * 0.05, y, r * 0.03);
    dot(ctx, x + r * 0.05, y, r * 0.03);
    ctx.fillStyle = COAL;
  },
  // It sleeps until the pointer comes close.
  sleepy: (ctx, x, y, r, gaze) => (gaze.isNear ? EYES.big(ctx, x, y, r, gaze) : line(ctx, [x - r * 0.14, y], [x + r * 0.14, y])),
  happy(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y + r * 0.08, r * 0.14, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  },
  uneven: (ctx, x, y, r, look, side) => dot(ctx, x, y, r * (side > 0 ? 0.15 : 0.09)),
};

function drawFace(ctx, { x, y, r }, look, gaze) {
  const fx = x + gaze.x * r * 0.22;
  const fy = y - r * 0.1 + gaze.y * r * 0.16;
  for (const side of [-1, 1]) {
    ctx.fillStyle = COAL;
    ctx.strokeStyle = COAL;
    ctx.lineWidth = Math.max(1, r * 0.09);
    EYES[look.eyes](ctx, fx + side * r * 0.32, fy - r * 0.14, Math.max(r, 11), gaze, side);
  }

  ctx.fillStyle = COAL;
  ctx.strokeStyle = COAL;
  ctx.lineWidth = Math.max(0.9, r * 0.07);
  if (look.mouth === 'pebbles') {
    for (let i = -2; i <= 2; i += 1) dot(ctx, fx + i * r * 0.13, fy + r * (0.56 - Math.abs(i) * 0.045), Math.max(0.6, r * 0.045));
  } else if (look.mouth === 'smile') {
    ctx.beginPath();
    ctx.arc(fx, fy + r * 0.34, r * 0.24, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  } else if (look.mouth === 'round') dot(ctx, fx, fy + r * 0.52, r * 0.08);

  const direction = gaze.x < 0 ? -1 : 1;
  const length = r * (0.25 + Math.abs(gaze.x) * 0.45) * look.nose;
  ctx.fillStyle = look.noseColor;
  ctx.beginPath();
  ctx.moveTo(fx, fy + r * 0.04);
  ctx.lineTo(fx + direction * length, fy + r * 0.2);
  ctx.lineTo(fx, fy + r * 0.27);
  ctx.closePath();
  ctx.fill();
}

const HATS = {
  none() {},
  beanie(ctx, r, color) {
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.5, r * 0.8, r * 0.72, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4efe4';
    ctx.fillRect(-r * 0.84, -r * 0.62, r * 1.68, r * 0.22);
    dot(ctx, 0, -r * 1.24, r * 0.2);
    ctx.fillStyle = color;
  },
  santa(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.2, -r * 1.9, r * 0.95, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.5, -r * 1.05, r * 0.8, -r * 0.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.86, -r * 0.62, r * 1.72, r * 0.22);
    dot(ctx, r * 0.98, -r * 0.9, r * 0.17);
  },
  top(ctx, r, color) {
    ctx.fillStyle = '#22262e';
    ctx.fillRect(-r * 0.95, -r * 0.72, r * 1.9, r * 0.15);
    ctx.fillRect(-r * 0.56, -r * 1.5, r * 1.12, r * 0.8);
    ctx.fillStyle = color;
    ctx.fillRect(-r * 0.56, -r * 0.94, r * 1.12, r * 0.2);
  },
  bucket(ctx, r) {
    ctx.fillStyle = '#8a97a8';
    ctx.beginPath();
    ctx.moveTo(-r * 0.76, -r * 0.55);
    ctx.lineTo(-r * 0.5, -r * 1.35);
    ctx.lineTo(r * 0.5, -r * 1.35);
    ctx.lineTo(r * 0.76, -r * 0.55);
    ctx.fill();
    ctx.fillStyle = '#b9c4d1';
    ctx.fillRect(-r * 0.8, -r * 0.65, r * 1.6, r * 0.14);
  },
  earmuffs(ctx, r, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.02, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    dot(ctx, -r, 0, r * 0.26);
    dot(ctx, r, 0, r * 0.26);
  },
};

/** Arms, buttons, scarf, face and hat; `balls` go from the lowest to the head. */
export function drawClothes(ctx, balls, { mouse, isLight }) {
  const head = balls.at(-1);
  const body = balls.at(-2);
  const { look } = head;
  if (head.face <= 0 || !look) return;
  const size = body.r + head.r;
  const gaze = { x: 0, y: 0, isNear: false };
  if (mouse) {
    const [dx, dy] = [mouse.x - head.x, mouse.y - head.y];
    const distance = Math.hypot(dx, dy) || 1;
    const share = Math.min(1, distance / 120) / distance;
    Object.assign(gaze, { x: dx * share, y: dy * share, isNear: distance < head.r * 6 });
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = head.face;
  drawArms(ctx, body, size, look, clamp(-balls[0].vy / 500, -0.6, 0.6), isLight);
  ctx.fillStyle = COAL;
  for (let i = 0; i < look.buttons; i += 1) dot(ctx, body.x + gaze.x * body.r * 0.08, body.y + body.r * (-0.12 + i * 0.3), Math.max(1, body.r * 0.075));
  drawScarf(ctx, head, size, look);
  drawFace(ctx, head, look, gaze);
  ctx.translate(head.x, head.y);
  ctx.rotate(clamp(head.off / head.r, -0.3, 0.3) * 0.5);
  ctx.fillStyle = look.hatColor;
  HATS[look.hat](ctx, head.r, look.hatColor);
  ctx.restore();
}
