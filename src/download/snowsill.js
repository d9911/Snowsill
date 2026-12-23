/*! Snowsill: snow you can push, roll and throw. https://snowsill.d9911.org/ Copyright Denis Gutsuliak, terms in LICENSE */
// Built by tools/bundle.mjs from src/features/snow/; change the sources, not this file.

const { Drift, boxBase } = (() => {
const REPOSE = 0.5; // steepest slope that snow keeps, height per width
const SMALLEST_RUN = 8; // px; narrower tops (serifs, dots) hold no snow
const PILE = 1.9; // pushed snow may lie this many times higher than fallen snow

const SMOOTHING = 0.004; // share of a bump that levels in one frame

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Snow on one ledge: a row of columns. `base` is the shape under the snow, measured down from the top
 * of the element; NaN marks a gap, for example the space between two letters.
 */
class Drift {
  constructor({ width, base, step = 3, joined = true, maxDepth = 34, startFill = 0.3, growth = 1, random = Math.random }) {
    this.step = step;
    this.width = width;
    this.base = base;
    this.joined = joined;
    this.growth = growth;
    this.phase = random() * 100;
    this.count = base.length;
    this.h = new Float32Array(this.count);
    this.cap = new Float32Array(this.count);
    this.setDepth(maxDepth);
    for (let i = 0; i < this.count; i += 1) this.h[i] = this.cap[i] * startFill;
  }

  /** Snow moves only between columns of one surface, so it does not leak from letter to letter. */
  isLinked(i) {
    if (i < 1 || i >= this.count) return false;
    const difference = Math.abs(this.base[i] - this.base[i - 1]);
    return this.joined ? difference >= 0 : difference < this.step * 1.8;
  }

  setDepth(maxDepth) {
    this.maxDepth = maxDepth;
    let start = 0;
    for (let i = 1; i <= this.count; i += 1) {
      if (this.isLinked(i)) continue;
      this.shapeRun(start, i - 1);
      start = i;
    }
  }

  shapeRun(first, last) {
    const width = (last - first) * this.step;
    const taper = this.joined ? 26 : 9;
    for (let i = first; i <= last; i += 1) {
      if (Number.isNaN(this.base[i]) || width < SMALLEST_RUN) {
        this.cap[i] = 0;
        continue;
      }
      const x = i * this.step;
      const hills = 0.64 + 0.25 * Math.sin(x / 83 + this.phase) + 0.11 * Math.sin(x / 37 + this.phase * 2.3);
      const toEnd = Math.min(i - first, last - i) * this.step;
      this.cap[i] = this.maxDepth * hills * Math.sqrt(Math.min(1, toEnd / taper));
    }
  }

  index(x) {
    return clamp(Math.round(x / this.step), 0, this.count - 1);
  }

  /** Top of the snow over x, or NaN over a gap. */
  topAt(x) {
    if (x < 0 || x > this.width) return NaN;
    const i = this.index(x);
    return this.base[i] - this.h[i];
  }

  /** A flake lands. */
  land(x, radius) {
    const centre = this.index(x);
    const amount = radius * 0.9 * this.growth;
    for (let k = -6; k <= 6; k += 1) {
      const i = centre + k;
      if (i < 0 || i >= this.count || this.h[i] >= this.cap[i]) continue;
      this.h[i] = Math.min(this.cap[i], this.h[i] + amount * Math.exp((-k * k) / 12));
    }
  }

  /** Puts back the snow of a broken ball. */
  deposit(x, area) {
    const centre = this.index(x);
    const half = Math.max(2, Math.round(Math.sqrt(area) / this.step));
    const height = area / ((half * 2 + 1) * this.step);
    for (let i = Math.max(0, centre - half); i <= Math.min(this.count - 1, centre + half); i += 1) {
      if (this.cap[i] > 0) this.h[i] = Math.min(this.maxDepth * PILE, this.h[i] + height);
    }
  }

  /** Takes snow around x and returns its area in px². */
  scoop(x, half, share = 0.6) {
    let area = 0;
    for (let i = this.index(x - half); i <= this.index(x + half); i += 1) {
      const taken = this.h[i] * share;
      this.h[i] -= taken;
      area += taken * this.step;
    }
    return area;
  }

  /** Pushes snow along by dx and returns the area that fell off the ledge. */
  plough(x, dx, radius = 11) {
    const direction = Math.sign(dx);
    if (!direction) return 0;
    const from = this.index(x - radius);
    const to = this.index(x + radius);
    const reach = Math.ceil((radius + Math.min(30, Math.abs(dx))) / this.step);
    let fallen = 0;
    for (let i = from; i <= to; i += 1) {
      const taken = this.h[i] * 0.5;
      if (taken < 0.05) continue;
      this.h[i] -= taken;
      let place = i;
      while (place !== i + direction * reach && this.isLinked(direction > 0 ? place + 1 : place)) place += direction;
      const isOver = place !== i + direction * reach;
      if (isOver || this.h[place] > this.maxDepth * PILE) fallen += taken * this.step;
      else this.h[place] += taken;
    }
    return fallen;
  }

  /** Steep heaps slide down and small bumps smooth out. */
  settle() {
    const limit = REPOSE * this.step;
    for (let i = 1; i < this.count; i += 1) {
      if (!this.isLinked(i)) continue;
      const difference = this.h[i] - this.h[i - 1];
      const steep = Math.abs(difference) > limit ? (difference - Math.sign(difference) * limit) * 0.25 : 0;
      const moved = steep + difference * SMOOTHING;
      this.h[i] -= moved;
      this.h[i - 1] += moved;
    }
  }

  /** Share of the snow the ledge can hold, 0..1. */
  fill() {
    let snow = 0;
    let room = 0;
    for (let i = 0; i < this.count; i += 1) {
      snow += Math.min(this.h[i], this.cap[i]);
      room += this.cap[i];
    }
    return room ? snow / room : 0;
  }
}

/** Shape of an ordinary box: flat, with rounded corners. */
function boxBase(width, radius, step = 3) {
  const count = Math.max(8, Math.round(width / step) + 1);
  const base = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const toEnd = Math.min(i, count - 1 - i) * step;
    if (toEnd < radius) base[i] = radius - Math.sqrt(Math.max(0, radius ** 2 - (radius - toEnd) ** 2));
  }
  return base;
}
return { Drift, boxBase };
})();

const { Balls } = (() => {
const GRAVITY = 1800; // px/s²
const FASTEST = 2200; // px/s
const SMALLEST = 5; // px, radius of a new ball
const LARGEST = 50;
const PACKING = 1.6; // rolled snow gives a ball this much more area, so it grows visibly
const TALLEST = 3; // balls in one snowman
const BREAK_SPEED = 650; // a snowman falls apart
const MOST_LOOSE = 16;
const SINK = 0.3; // a ball sinks into the snow by this share of its radius
const STEEP = 0.05; // a ball starts rolling by itself on a slope steeper than this
const CRAWL = 5; // px/s, a slower ball on flat snow stops
const STICKY = 20; // px, a ball in the hand keeps to the snow until it is lifted higher
const OVERLAP = 0.82; // how deep one ball sits in another

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Snowballs and snowmen. A snowman is a stack: every ball knows the one under it (`down`) and above it (`up`).
 * Only the lowest ball of a stack, its root, moves by itself.
 * A ledge is { key, left, top, drift }; a resting ball remembers its place on the ledge and follows it.
 */
class Balls {
  /** onSpray gets snow that left a ball: { x, y, area, speed, vx }. Without it the snow goes straight to the drift. */
  constructor({ onBurst = () => {}, onSpray = null } = {}) {
    this.list = [];
    this.held = null;
    this.gravity = 1;
    this.onBurst = onBurst;
    this.onSpray = onSpray;
  }

  add({ x, y, r = SMALLEST, target = 0, ledge = null, scarf = 0 }) {
    const ball = {
      x, y, r, target, ledge, scarf,
      travel: 0, px: x, py: y, vx: 0, vy: 0, angle: 0, spin: 0, lx: 0, ly: 0, off: 0, face: 0, up: null, down: null, isHidden: false,
    };
    this.list.push(ball);
    this.limit();
    return ball;
  }

  root(ball) {
    return ball.down ? this.root(ball.down) : ball;
  }

  /** The ball itself and everything above it. */
  stack(ball) {
    return ball.up ? [ball, ...this.stack(ball.up)] : [ball];
  }

  top(ball) {
    return ball.up ? this.top(ball.up) : ball;
  }

  join(upper, lower) {
    upper.down = lower;
    lower.up = upper;
    upper.off = upper.x - lower.x;
    upper.ledge = null;
    upper.vx = 0;
    upper.vy = 0;
    this.place(lower, 1);
  }

  detach(ball) {
    if (ball.down) ball.down.up = null;
    ball.down = null;
  }

  remove(ball) {
    if (!this.list.includes(ball)) return;
    ball.isGone = true;
    this.detach(ball);
    if (ball.up) this.detach(ball.up);
    if (this.held?.ball === ball) this.held = null;
    this.list.splice(this.list.indexOf(ball), 1);
  }

  removeStack(ball) {
    this.stack(this.root(ball)).forEach((one) => this.remove(one));
  }

  limit() {
    const loose = this.list.filter((ball) => !ball.up && !ball.down && ball !== this.held?.ball && !ball.target);
    if (loose.length > MOST_LOOSE) this.remove(loose[0]);
  }

  /* ---------- the hand ---------- */

  find(x, y) {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const ball = this.list[i];
      if (!ball.isHidden && Math.hypot(ball.x - x, ball.y - y) < ball.r + 4) return ball;
    }
    return null;
  }

  /** Snow sticks to a ball. */
  feed(ball, area) {
    ball.r = Math.min(LARGEST, Math.sqrt(ball.r ** 2 + (area * PACKING) / Math.PI));
  }

  /** A small snowball breaks sooner than a big packed one. */
  strength({ r }) {
    return 620 + r * 22;
  }

  /** Takes a ball with everything on it. The balls below stay. */
  grab(ball, x, y) {
    this.detach(ball);
    ball.ledge = null;
    this.stack(ball).forEach((one) => { one.target = 0; });
    this.held = { ball, dx: ball.x - x, dy: ball.y - y, x, y };
    // The held ball is drawn in front.
    this.list.push(...this.list.splice(this.list.indexOf(ball), 1));
  }

  move(x, y) {
    if (this.held) Object.assign(this.held, { x, y });
  }

  release(vx = 0, vy = 0) {
    if (!this.held) return;
    const { ball } = this.held;
    ball.vx = clamp(vx, -FASTEST, FASTEST);
    ball.vy = clamp(vy, -FASTEST, FASTEST);
    this.held = null;
    this.limit();
  }

  /** A fast pointer pushes a ball away. */
  kick(ball, vx, vy) {
    const root = this.root(ball);
    const share = root.up ? 0.2 : 0.45;
    root.vx = clamp(root.vx + vx * share, -900, 900);
    if (vy < 0) this.hop(root, Math.min(420, -vy * share));
  }

  /** A slow pointer rolls a single ball in front of itself. */
  nudge(ball, vx) {
    if (ball.up || ball.down || !ball.ledge) return;
    if (ball.vx * vx < 0 || Math.abs(ball.vx) < Math.abs(vx)) ball.vx = clamp(vx, -900, 900);
  }

  hop(ball, speed = 380) {
    const root = this.root(ball);
    root.ledge = null;
    root.vy = -speed;
  }

  /* ---------- movement ---------- */

  step(seconds, ledges) {
    if (!seconds) {
      this.follow(ledges);
      return;
    }
    const parts = 2;
    const dt = seconds / parts;
    for (let part = 0; part < parts; part += 1) {
      this.follow(ledges);
      for (const ball of [...this.list]) if (!ball.down && !ball.isHidden && this.list.includes(ball)) this.moveRoot(ball, dt, ledges);
      this.collide();
      for (const ball of this.list) if (!ball.down && !ball.isHidden) this.place(ball, dt);
      this.remember(ledges);
    }
    for (const ball of this.list) {
      if (ball.target) this.grow(ball, seconds);
      const isHead = ball.down && !ball.up && !ball.target;
      ball.face = clamp(ball.face + (isHead ? seconds * 3 : -seconds * 6), 0, 1);
    }
  }

  /** Resting balls go with their ledge: a scrolled page, a moved window. */
  follow(ledges) {
    for (const ball of this.list) {
      if (ball.down) continue;
      const ledge = ball.ledge && ledges.find(({ key }) => key === ball.ledge);
      const isHidden = Boolean(ball.ledge) && !ledge;
      this.stack(ball).forEach((one) => { one.isHidden = isHidden; });
      if (!ledge) continue;
      ball.x = ledge.left + Math.min(ball.lx, ledge.drift.width);
      ball.y = ledge.top + ball.ly;
      this.place(ball, 1);
    }
  }

  remember(ledges) {
    for (const ball of this.list) {
      const ledge = ball.ledge && !ball.isHidden && ledges.find(({ key }) => key === ball.ledge);
      if (!ledge) continue;
      ball.lx = ball.x - ledge.left;
      ball.ly = ball.y - ledge.top;
    }
  }

  moveRoot(ball, dt, ledges) {
    const isHeld = this.held?.ball === ball;
    ball.px = ball.x;
    ball.py = ball.y;
    if (isHeld) {
      const share = Math.min(1, dt * 40);
      ball.x += (this.held.x + this.held.dx - ball.x) * share;
      ball.y += (this.held.y + this.held.dy - ball.y) * share;
      ball.vx = (ball.x - ball.px) / dt;
      ball.vy = (ball.y - ball.py) / dt;
    } else {
      ball.vy = Math.min(FASTEST, ball.vy + GRAVITY * this.gravity * dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
    }
    const before = ball.ledge;
    ball.ledge = null;
    for (const ledge of ledges) {
      if (this.touch(ball, ledge, dt, isHeld, before)) break;
    }
    if (!ball.ledge && !ball.up) ball.angle += ball.spin * dt;
  }

  /** The deepest contact of a ball with the columns of a ledge. Ledges stop a ball only from above. */
  contact(ball, { left, top, drift }, isResting) {
    const lx = ball.x - left;
    if (lx < -ball.r || lx > drift.width + ball.r) return null;
    const middle = top + drift.topAt(lx);
    if (ball.py <= middle && ball.y > middle) ball.y = middle; // a fast ball must not fly through
    // Fresh or pushed snow may rise over a ball that already lies here: it must not fall through.
    const reach = isResting ? ball.r * 0.7 + (drift.joined ? 90 : 14) : ball.r * 0.7;
    let best = null;
    const first = Math.max(0, Math.floor((lx - ball.r) / drift.step));
    const last = Math.min(drift.count - 1, Math.ceil((lx + ball.r) / drift.step));
    // The column under the centre is checked at dx = 0, because a new ball is smaller than a column.
    const under = lx >= 0 && lx <= drift.width ? drift.index(lx) : -1;
    for (let i = first; i <= last; i += 1) {
      const dx = i === under ? 0 : i * drift.step - lx;
      const dy = top + drift.base[i] - Math.max(0, drift.h[i] - ball.r * SINK) - ball.y;
      if (!(dy > -reach)) continue; // a gap, or the ball is already behind the ledge
      if (dy <= 0 && Math.abs(dx) > Math.max(drift.step, ball.r * 0.3)) continue; // a wall of snow beside the ball does not lift it
      const distance = dy > 0 ? Math.hypot(dx, dy) : 0;
      const depth = dy > 0 ? ball.r - distance : ball.r - dy;
      if (depth <= 0 || (best && best.depth >= depth)) continue;
      best = distance ? { depth, nx: -dx / distance, ny: -dy / distance } : { depth, nx: 0, ny: -1 };
    }
    if (best && drift.joined && lx > 0 && lx < drift.width) {
      // Snow is soft: it carries the ball straight up, and slope() makes it roll.
      best.nx = 0;
      best.ny = -1;
    }
    return best;
  }

  /** Snow holds a ball that is rolled by hand, so the hand need not follow the ledge exactly. A lifted ball is free. */
  stick(ball, { left, top, drift }, reach) {
    const i = drift.index(ball.x - left);
    if (ball.x < left || ball.x > left + drift.width || !(drift.h[i] > 0.5 || drift.joined)) return;
    const gap = top + drift.base[i] - Math.max(0, drift.h[i] - ball.r * SINK) - (ball.y + ball.r);
    if (gap > 0 && gap < reach) ball.y += gap + 0.5;
  }

  /** The front of a rolling ball takes new snow; a part of it flies up as grains. */
  collect(ball, drift, lx, direction, isHeld) {
    const isUphill = this.slope(ball, drift, lx) * direction < -0.05;
    const half = ball.travel / 2 + drift.step;
    // The same way takes the same snow, however many frames it lasts.
    const left = isHeld ? 0.03 : isUphill ? 0.4 : 0.93;
    const share = 1 - left ** (ball.travel / (half * 2));
    const area = drift.scoop(lx + direction * ball.r * 0.6, half, share) + (isHeld ? drift.scoop(lx, ball.r * 0.5, 0.3) : 0);
    ball.travel = 0;
    const loose = this.onSpray ? area * 0.3 : 0;
    this.feed(ball, area - loose);
    if (loose > 1) this.onSpray({ x: ball.x + direction * ball.r * 0.8, y: ball.y + ball.r * 0.7, area: loose, speed: 90, vx: ball.vx * 0.2, size: 14 });
  }

  /** Slope of the snow under a ball; more than zero goes down to the right. */
  slope(ball, drift, lx) {
    const reach = Math.max(drift.step * 2, ball.r * 0.9);
    if (lx < 0) return -1;
    if (lx > drift.width) return 1;
    const height = (x) => drift.base[drift.index(x)] - drift.h[drift.index(x)];
    const here = height(lx);
    const right = (height(Math.min(drift.width, lx + reach)) - here) / reach;
    const left = (height(Math.max(0, lx - reach)) - here) / reach;
    if (right > 0 || left > 0) return right >= left ? right : -left;
    // In its own furrow a ball stays; when it moves, the snow ahead holds it.
    if (!ball.vx) return 0;
    return ball.vx > 0 ? right : -left;
  }

  touch(ball, ledge, dt, isHeld, before) {
    // The hand may pull a ball down through a ledge, and a rising ball passes it from below.
    if (isHeld && this.held.y + this.held.dy > ledge.top + 110) return false;
    if (!isHeld && ball.vy < -30 && before !== ledge.key) return false;
    if (isHeld && !ball.up) this.stick(ball, ledge, before === ledge.key ? STICKY : 6);
    const contact = this.contact(ball, ledge, before === ledge.key);
    if (!contact) return false;
    const { depth, nx, ny } = contact;
    ball.x += nx * depth;
    ball.y += ny * depth;
    const lx = ball.x - ledge.left;
    const speed = ball.vx * nx + ball.vy * ny;
    if (speed < 0) {
      const impact = -speed;
      const bounce = impact > 150 ? 0.22 : 0;
      ball.vx -= (1 + bounce) * speed * nx;
      ball.vy -= (1 + bounce) * speed * ny;
      if (!isHeld && impact > this.strength(ball)) {
        this.shatter(ball, ledge.drift, lx);
        return true;
      }
      if (!isHeld && impact > BREAK_SPEED && ball.up) this.scatter(ball, impact * 0.3);
      if (impact > 260 && !isHeld) this.onBurst(ball.x, ball.y + ball.r, 5, impact * 0.12);
    }
    ball.ledge = ledge.key;

    if (!isHeld) {
      // Everything here goes by time, not by frames: a fast screen must not hold the ball.
      const snow = ledge.drift.h[ledge.drift.index(lx)];
      const slope = ledge.drift.joined ? this.slope(ball, ledge.drift, lx) : nx;
      // A ball that rolls uphill pushes into soft snow, so the slope holds it less.
      const grip = slope * ball.vx < 0 ? 0.3 : 0.7;
      if (ledge.drift.joined && !ball.up) ball.vx += GRAVITY * this.gravity * grip * (slope / Math.hypot(1, slope)) * dt;
      ball.vx *= Math.exp(-dt * (ball.up ? 7 : 0.6 + snow * 0.025));
      if (Math.abs(slope) < STEEP && Math.abs(ball.vx) < CRAWL) ball.vx = 0;
    }
    const rolled = ball.x - ball.px;
    if (!ball.up) {
      ball.angle += rolled / ball.r;
      ball.spin = ball.vx / ball.r;
      ball.travel += Math.abs(rolled);
      if (ball.travel > 1.5 && ball.r < LARGEST) this.collect(ball, ledge.drift, lx, Math.sign(rolled), isHeld);
    }
    return true;
  }

  /** Balls against balls: a soft landing on top builds a snowman, anything else is a knock. */
  collide() {
    const all = [...this.list];
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = all[i];
        const b = all[j];
        if (a.isGone || b.isGone || a.isHidden || b.isHidden || this.root(a) === this.root(b)) continue;
        const distance = Math.hypot(b.x - a.x, b.y - a.y) || 0.01;
        if (distance < a.r + b.r - 0.5) this.meet(a, b, distance);
      }
    }
  }

  canStack(upper, lower) {
    const ground = this.root(lower);
    return (
      !upper.down && !lower.up && !upper.target && !lower.target
      && this.held?.ball !== upper && this.held?.ball !== ground && ground.ledge
      && Math.abs(upper.vy - ground.vy) < 900
      && upper.vy - ground.vy > -20 // not while they fly apart
      && upper.r <= lower.r * 1.6
      && this.stack(ground).length + this.stack(upper).length <= TALLEST
    );
  }

  meet(a, b, distance) {
    const [upper, lower] = a.y < b.y ? [a, b] : [b, a];
    const nx = (upper.x - lower.x) / distance;
    const ny = (upper.y - lower.y) / distance;
    const isAbove = Math.abs(nx) < 0.62;
    if (isAbove && this.canStack(upper, lower)) {
      this.join(upper, lower);
      this.onBurst(upper.x, upper.y + upper.r, 6, 60);
      return;
    }
    const top = this.root(upper);
    const low = this.root(lower);
    const lightness = (ball) => (this.held?.ball === ball ? 0 : 1 / this.stack(ball).reduce((sum, one) => sum + one.r ** 2, 0));
    let wTop = lightness(top);
    let wLow = isAbove && low.ledge ? 0 : lightness(low);
    if (!wTop && !wLow) wTop = 1; // the hand cannot press a ball into the ledge
    const sum = wTop + wLow;
    const depth = upper.r + lower.r - distance;
    top.x += (nx * depth * wTop) / sum;
    top.y += (ny * depth * wTop) / sum;
    low.x -= (nx * depth * wLow) / sum;
    low.y -= (ny * depth * wLow) / sum;

    const speed = (top.vx - low.vx) * nx + (top.vy - low.vy) * ny;
    if (speed >= 0) return;
    const push = (-1.2 * speed) / sum;
    const kicks = [[upper, top, wTop, 1], [lower, low, wLow, -1]];
    for (const [ball, root, weight, sign] of kicks) {
      const kick = push * weight;
      root.vx += nx * kick * sign;
      root.vy += ny * kick * sign;
      // A head is held only by its own weight, a body by the whole snowman.
      const jolt = ball.down && weight ? push / ball.r ** 2 : kick;
      if (jolt > 170 && (ball.up || ball.down)) this.knock(ball, nx * jolt * sign, ny * jolt * sign);
    }
    if (-speed > 260) this.onBurst(lower.x + nx * lower.r, lower.y + ny * lower.r, 7, -speed * 0.15);
    // A snowball breaks against a snowman or another ball.
    const thrown = [upper, lower].filter((ball) => !ball.up && !ball.down && !ball.target && this.held?.ball !== ball).sort((one, two) => one.r - two.r)[0];
    if (thrown && -speed > this.strength(thrown) * 0.7) this.shatter(thrown);
  }

  /** Knocks a ball out of a snowman, together with the balls above it. */
  knock(ball, vx, vy) {
    const target = ball.down ? ball : ball.up;
    if (!target) return;
    this.detach(target);
    target.vx = vx;
    target.vy = Math.min(-90, vy);
  }

  scatter(ball, speed) {
    this.stack(ball).slice(1).forEach((one, i) => {
      this.detach(one);
      one.vx = ball.vx + (i % 2 ? -1 : 1) * speed * (one.off < 0 ? -1 : 1);
      one.vy = -speed * 0.8;
    });
  }

  shatter(ball, drift, lx) {
    this.scatter(ball, 220);
    const area = (Math.PI * ball.r ** 2) / PACKING;
    if (this.onSpray) this.onSpray({ x: ball.x, y: ball.y, area, speed: 260, vx: ball.vx * 0.35, width: ball.r * 0.7, size: 34 });
    else if (drift && lx >= 0 && lx <= drift.width) drift.deposit(lx, area);
    this.remove(ball);
  }

  /** Puts the upper balls on the lower ones; they lean back while the snowman moves. */
  place(ball, dt) {
    const { up } = ball;
    if (!up) return;
    const lean = clamp(-this.root(ball).vx * 0.02, -ball.r * 0.4, ball.r * 0.4);
    up.off += (lean - up.off) * (1 - Math.exp(-dt * 9));
    up.x = ball.x + up.off;
    up.y = ball.y - (ball.r + up.r) * OVERLAP;
    up.px = up.x;
    up.py = up.y;
    this.place(up, dt);
  }

  /** Snowmen that build themselves: first the body, then the head. */
  grow(ball, seconds) {
    if (ball.down?.target) return;
    ball.r += (ball.target / 0.9) * seconds;
    if (ball.r < ball.target) return;
    ball.r = ball.target;
    ball.target = 0;
  }

  /** Forgets balls that left the screen. */
  clean(width, height) {
    for (const ball of [...this.list]) {
      const isOut = ball.y > height + 300 || ball.x < -300 || ball.x > width + 300;
      if (!ball.down && !ball.ledge && isOut && this.held?.ball !== ball) this.removeStack(ball);
    }
  }
}
return { Balls };
})();

const { Builder } = (() => {
const ENOUGH = 0.3; // share of the snow a ledge needs before a snowman
const FIRST_PAUSE = 1.2; // s between snowmen until there are enough of them
const LOSS_PAUSE = 8; // s after a snowman was thrown away

/**
 * Decides when a ledge builds the next snowman by itself: quickly up to `min`,
 * then one every `every` seconds up to `max`. Snowmen made by hand count too.
 */
class Builder {
  constructor() {
    this.wait = 0;
    this.count = 0;
  }

  isTime(seconds, { count, fill, min, max, every }) {
    if (count < this.count) this.wait = Math.max(this.wait, LOSS_PAUSE);
    this.count = count;
    this.wait = Math.min(this.wait, Math.max(every, LOSS_PAUSE)) - seconds;
    if (this.wait > 0 || count >= max || fill < ENOUGH) return false;
    this.wait = count + 1 < min ? FIRST_PAUSE : every;
    return true;
  }
}
return { Builder };
})();

const { Grains } = (() => {
const GRAVITY = 1400; // px/s²
const REACH = 58; // px around a ball in the hand where loose snow is pulled to it
const PULL = 5200; // px/s²
const MOST = 700;

const random = (min, max) => min + Math.random() * (max - min);

/**
 * Loose snow. Every grain carries an area of real snow: it leaves a drift, flies,
 * sticks to the ball in the hand or lands and becomes a part of a drift again.
 */
class Grains {
  constructor() {
    this.list = [];
  }

  add(grain) {
    if (this.list.length < MOST && grain.area > 0) this.list.push({ skip: null, age: 0, ...grain, r: Math.min(5, Math.max(1, Math.sqrt(grain.area / Math.PI))) });
  }

  /** Splits an area of snow into grains that fly apart. */
  spray({ x, y, area, speed, vx = 0, lift = 0.6, width = 6, size = 26, skip = null }) {
    if (area < 0.5) return;
    const count = Math.max(1, Math.min(60, Math.round(area / size)));
    for (let i = 0; i < count; i += 1) {
      const turn = random(0, Math.PI * 2);
      const force = random(0.25, 1) * speed;
      this.add({ x: x + random(-width, width), y: y + random(-width, width) * 0.4, vx: vx + Math.cos(turn) * force, vy: Math.sin(turn) * force - speed * lift, area: area / count, skip });
    }
  }

  step(seconds, ledges, { gravity = 1, ball = null, onStick = () => {} } = {}) {
    this.list = this.list.filter((grain) => {
      grain.age += seconds;
      grain.vy += GRAVITY * gravity * seconds;
      if (ball) {
        const dx = ball.x - grain.x;
        const dy = ball.y - grain.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < ball.r + 2) {
          onStick(grain);
          return false;
        }
        if (distance < ball.r + REACH) {
          // Snow packs together: the pull beats gravity, and the drag keeps grains from orbiting the ball.
          const calm = Math.exp(-seconds * 9);
          grain.vx = grain.vx * calm + (dx / distance) * PULL * seconds;
          grain.vy = grain.vy * calm + (dy / distance) * PULL * seconds;
        }
      }
      const before = grain.y;
      grain.x += grain.vx * seconds;
      grain.y += grain.vy * seconds;
      return !this.land(grain, before, ledges);
    });
  }

  land(grain, before, ledges) {
    if (grain.vy <= 0) return false;
    for (const { key, left, top, drift } of ledges) {
      if (key === grain.skip) continue;
      const surface = top + drift.topAt(grain.x - left);
      if (!(grain.y >= surface) || before > surface + 14) continue;
      drift.deposit(grain.x - left, grain.area);
      return true;
    }
    return false;
  }

  clean(width, height) {
    this.list = this.list.filter(({ x, y }) => y < height + 200 && x > -200 && x < width + 200);
  }
}
return { Grains };
})();

const { Painter } = (() => {
const TAU = Math.PI * 2;
const SCARVES = ['#b8322f', '#26756f', '#c77d14', '#6a4a9c', '#2f62ad'];
const DENTS = [[0.45, 0.3, 0.2], [2.4, 0.55, 0.14], [4.1, 0.4, 0.24], [5.4, 0.62, 0.12]]; // angle, distance, size

const COLORS = {
  dark: { flake: '#f4f6fa', top: '#ffffff', low: '#ccd8e8', edge: '#8fa3bf' },
  light: { flake: '#ffffff', top: '#ffffff', low: '#bdd3e8', edge: '#7f9dbb' },
};

class Painter {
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
return { Painter };
})();

const { isVisible, findLedges, kindOf, shapeKey, shapeOf } = (() => {
const WINDOWS = 'dialog[open], [aria-modal="true"]';
const TEXT_STEP = 2; // px, letters need finer columns

function isVisible(element) {
  if (!element?.isConnected) return false;
  const { width, height } = element.getBoundingClientRect();
  if (width < 60 || height < 8) return false;
  const { visibility, opacity } = getComputedStyle(element);
  return visibility !== 'hidden' && opacity !== '0';
}

/** Where the snow lies when nobody has said it: an open window, marked elements, or the only form. */
function findLedges() {
  const windows = [...document.querySelectorAll(WINDOWS)].filter(isVisible);
  const top = windows.at(-1);
  if (top) {
    const { width, height } = top.getBoundingClientRect();
    // aria-modal often marks a backdrop that covers the whole screen; the form inside is the ledge then.
    const isBackdrop = width > innerWidth * 0.9 && height > innerHeight * 0.9;
    if (!isBackdrop) return [top];
    return [...top.querySelectorAll('form')].filter(isVisible).slice(0, 1);
  }
  const marked = [...document.querySelectorAll('[data-snowsill]')].filter(isVisible);
  if (marked.length) return marked;
  const forms = [...document.forms].filter((form) => form.getAttribute('role') !== 'search' && isVisible(form));
  return forms.length === 1 ? forms : [];
}

/** data-snowsill="text" puts snow on the letters, "snow" leaves out the snowmen. */
const kindOf = (element) => element.dataset.snowsill ?? '';

/** Changes when the shape of the ledge changes. */
function shapeKey(element) {
  const { width } = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  if (kindOf(element) !== 'text') return `${Math.round(width)}|${style.borderTopLeftRadius}`;
  return [Math.round(width), element.textContent, style.font, document.fonts.check(style.font, element.textContent)].join('|');
}

function shapeOf(element) {
  const { width } = element.getBoundingClientRect();
  if (kindOf(element) === 'text') return { base: textBase(element), step: TEXT_STEP, joined: false };
  const { borderTopLeftRadius } = getComputedStyle(element);
  return { base: boxBase(width, Math.min(parseFloat(borderTopLeftRadius) || 0, width / 2)), step: 3, joined: true };
}

/** Upper outline of one line of text: the highest painted pixel of every column. */
function textBase(element) {
  const box = element.getBoundingClientRect();
  const base = new Float32Array(Math.max(8, Math.round(box.width / TEXT_STEP) + 1)).fill(NaN);
  const text = element.textContent.trim();
  if (!text) return base;
  const range = document.createRange();
  range.selectNodeContents(element);
  const line = range.getBoundingClientRect();

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { font } = getComputedStyle(element);
  ctx.font = font;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
  canvas.width = Math.ceil(box.width);
  canvas.height = Math.ceil(ascent + descent);
  ctx.font = font; // a new size resets the canvas
  ctx.fillText(text, line.left - box.left, ascent);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const shift = line.top + (line.height - ascent - descent) / 2 - box.top;
  for (let i = 0; i < base.length; i += 1) {
    const x = Math.min(width - 1, i * TEXT_STEP);
    for (let y = 0; y < height; y += 1) {
      if (data[(y * width + x) * 4 + 3] > 127) {
        base[i] = y + shift;
        break;
      }
    }
  }
  return base;
}
return { isVisible, findLedges, kindOf, shapeKey, shapeOf };
})();

const { DEFAULTS, mount } = (() => {
const DEFAULTS = {
  target: null, // element, selector or list the snow lies on; null finds it by itself
  area: null, // element or selector the snow falls in; null is the whole screen
  density: 1, // how many flakes
  speed: 1, // how fast they fall
  wind: 10, // px/s, minus is to the left
  maxDepth: 34, // px, the deepest snow
  startFill: 0.4, // 0..1, snow that lies from the start
  growth: 1, // how fast the snow piles up
  gravity: 1, // weight of the snowballs
  snowmen: [{ at: 0.68, size: 58 }, { at: 0.86, size: 72 }], // at: place on the ledge 0..1, size: height in px
  autoBuild: true, // snowmen build themselves
  minSnowmen: 2, // this many appear as soon as there is enough snow
  maxSnowmen: 3, // then new ones come up to this number
  buildEvery: 20, // s between them
  interactive: true, // the snow can be pushed, rolled and thrown
  theme: 'auto', // 'auto' | 'dark' | 'light', background of the page
  zIndex: 2147483000,
};

const REFRESH_MS = 300;
const HANDFUL = 17; // px, the largest snowball packed without rolling
const CONTROLS = 'a, button, input, select, textarea, label, summary, [contenteditable], [role="button"], [role="option"], [role^="menu"]';
const TAU = Math.PI * 2;

const random = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const one = (target) => (typeof target === 'string' ? document.querySelector(target) : target);

function many(target) {
  if (typeof target === 'string') return [...document.querySelectorAll(target)];
  return target instanceof Element ? [target] : [...target];
}

function isPageLight() {
  for (const element of [document.body, document.documentElement]) {
    const [r, g, b, alpha = 1] = (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    if (b !== undefined && alpha > 0.5) return (r * 299 + g * 587 + b * 114) / 1000 > 150;
  }
  return !matchMedia('(prefers-color-scheme: dark)').matches;
}

/** One canvas over the page. Clicks pass through it, except on the snow itself. */
class Snowsill {
  constructor(options) {
    this.options = { ...DEFAULTS, ...options };
    this.known = new WeakMap(); // element → its snow, kept while the element is hidden
    this.ledges = [];
    this.flakes = [];
    this.dust = [];
    this.time = 0;
    this.scarf = 0;
    this.pointer = { x: 0, y: 0, vx: 0, vy: 0, at: 0, isKnown: false };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.grains = new Grains();
    this.balls = new Balls({ onBurst: (...burst) => this.burst(...burst), onSpray: (snow) => this.grains.spray(snow) });

    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;
      border:0;background:none;pointer-events:none;overflow:hidden;z-index:${this.options.zIndex}`;
    document.body.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.painter = new Painter(this.ctx);

    this.listeners = new AbortController();
    this.listen();
    this.refresh();
    this.timer = setInterval(() => this.refresh(), REFRESH_MS);
    this.start();
  }

  /* ---------- public ---------- */

  start() {
    if (!this.isRunning && !this.listeners.signal.aborted) {
      this.isRunning = true;
      this.drawnAt = 0;
      this.frame = requestAnimationFrame((now) => this.loop(now));
    }
    return this;
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.frame);
    return this;
  }

  /** Changes options on the fly. */
  set(options) {
    Object.assign(this.options, options);
    for (const { key, drift } of this.ledges) {
      drift.growth = this.options.growth;
      if (options.maxDepth !== undefined) drift.setDepth(this.depthOf(key));
    }
    return this;
  }

  /** Shakes the snow off, for example when a form has an error. */
  shake() {
    for (const { key, left, top, drift } of this.ledges) {
      for (let i = 2; i < drift.count; i += 5) {
        const x = i * drift.step;
        const y = top + drift.topAt(x);
        const area = drift.scoop(x, drift.step * 2, 0.8);
        // The snow falls past its own ledge and lands on the ones below.
        if (area > 1) this.grains.spray({ x: left + x, y, area, speed: 90, size: 40, skip: key });
      }
    }
    for (const ball of this.balls.list) {
      if (ball.down || ball.isHidden) continue;
      this.balls.hop(ball, random(200, 330));
      ball.vx += random(-60, 60);
    }
    return this;
  }

  /** Builds one more snowman on the first ledge that takes snowmen. */
  build(at = random(0.1, 0.9), size = random(50, 78)) {
    const ledge = this.ledges.find(({ key }) => kindOf(key) === '');
    if (ledge) this.buildOn(ledge, at, size);
    return this;
  }

  /** Looks for ledges again. It also happens by itself, three times a second. */
  refresh() {
    const { target, area, theme } = this.options;
    this.areaElement = one(area);
    this.painter.setTheme(theme === 'auto' ? isPageLight() : theme === 'light');
    const elements = target ? many(target).filter(isVisible) : findLedges();
    this.ledges = elements.map((element) => this.ledgeFor(element));
    this.raise(elements[0]);
    return this;
  }

  destroy() {
    this.stop();
    clearInterval(this.timer);
    this.listeners.abort();
    this.setCursor('');
    this.canvas.remove();
  }

  /* ---------- ledges ---------- */

  /** Letters are smaller than boxes, so their snow is thinner. */
  depthOf(element) {
    const { maxDepth } = this.options;
    return kindOf(element) === 'text' ? Math.min(maxDepth, element.getBoundingClientRect().height * 0.11) : maxDepth;
  }

  ledgeFor(element) {
    const { startFill, growth } = this.options;
    const maxDepth = this.depthOf(element);
    const shape = shapeKey(element);
    let ledge = this.known.get(element);
    if (ledge?.shape === shape) return ledge;
    const { base, step, joined } = shapeOf(element);
    const drift = new Drift({ width: element.getBoundingClientRect().width, base, step, joined, maxDepth, startFill, growth });
    if (ledge?.drift.joined) {
      // The box became wider or narrower: the snow stays.
      const old = ledge.drift.h;
      for (let i = 0; i < drift.count; i += 1) drift.h[i] = Math.min(drift.cap[i], old[Math.round((i / (drift.count - 1)) * (old.length - 1))]);
    }
    ledge ??= { key: element, builder: new Builder(), left: 0, top: 0 };
    Object.assign(ledge, { shape, drift });
    this.known.set(element, ledge);
    return ledge;
  }

  /** showModal() puts a window above any z-index, so the canvas goes to the same top layer. */
  raise(element) {
    const dialog = element?.closest('dialog');
    const modal = dialog?.matches(':modal') ? dialog : null;
    if (modal === this.modal || !this.canvas.showPopover) return;
    this.modal = modal;
    this.canvas.removeAttribute('popover');
    if (!modal) return;
    this.canvas.setAttribute('popover', 'manual');
    this.canvas.showPopover();
  }

  buildOn(ledge, at, size) {
    const { width, top } = ledge.key.getBoundingClientRect();
    const headroom = (this.modal ? top : top + scrollY) - this.options.maxDepth - 4;
    const height = Math.min(size, headroom, width * 0.3);
    if (height < 26) return null;
    const lx = clamp(at, 0.05, 0.95) * width;
    const x = ledge.left + lx;
    const y = ledge.top + ledge.drift.topAt(lx);
    const isCalm = this.calm.matches;
    const [big, small] = [height * 0.32, height * 0.23];
    const body = this.balls.add({ x, y, r: isCalm ? big : 0.5, target: isCalm ? 0 : big, ledge: ledge.key, scarf: this.scarf });
    this.scarf += 1;
    body.lx = lx;
    body.ly = y - ledge.top;
    const head = this.balls.add({ x, y, r: isCalm ? small : 0.3, target: isCalm ? 0 : small });
    this.balls.join(head, body);
    return body;
  }

  buildMissing(seconds) {
    const { autoBuild, snowmen, minSnowmen, maxSnowmen, buildEvery } = this.options;
    if (!autoBuild || !snowmen.length) return;
    for (const ledge of this.ledges) {
      if (kindOf(ledge.key) !== '') continue;
      const standing = this.balls.list.filter((ball) => ball.ledge === ledge.key);
      const isTime = ledge.builder.isTime(seconds, {
        count: standing.filter(({ up }) => up).length,
        fill: this.calm.matches ? 1 : ledge.drift.fill(),
        min: Math.min(minSnowmen, maxSnowmen),
        max: maxSnowmen,
        every: buildEvery,
      });
      if (!isTime) continue;
      const place = this.freePlace(ledge, standing);
      if (place) this.buildOn(ledge, place.at, place.size);
    }
  }

  /** The places named in the options come first, then any spot where nobody stands. */
  freePlace({ drift }, standing) {
    const { snowmen } = this.options;
    const sizes = snowmen.map(({ size }) => size);
    const others = Array.from({ length: 14 }, () => ({ at: random(0.08, 0.92), size: random(Math.min(...sizes), Math.max(...sizes)) }));
    return [...snowmen, ...others].find(({ at, size }) =>
      standing.every((ball) => Math.abs(ball.lx - at * drift.width) > Math.max(ball.r, ball.target) + size * 0.5));
  }

  /* ---------- hand ---------- */

  listen() {
    const { signal } = this.listeners;
    addEventListener('pointermove', (event) => this.onMove(event), { signal, passive: true });
    addEventListener('pointerdown', (event) => this.onDown(event), { signal, capture: true });
    addEventListener('pointerup', (event) => this.onUp(event), { signal, capture: true });
    addEventListener('pointercancel', () => this.drop(), { signal });
    addEventListener('blur', () => this.drop(), { signal });
    // A finger that holds snow must not scroll the page.
    addEventListener('touchstart', (event) => this.balls.held && event.preventDefault(), { signal, capture: true, passive: false });
    addEventListener('click', (event) => {
      if (!this.isClickOurs) return;
      this.isClickOurs = false;
      event.preventDefault();
      event.stopPropagation();
    }, { signal, capture: true });
    document.addEventListener('visibilitychange', () => { this.drawnAt = 0; }, { signal });
  }

  /** The ledge whose snow lies under the point. */
  snowAt(x, y, reach) {
    return this.ledges.find(({ left, top, drift }) => {
      const lx = x - left;
      if (lx < 0 || lx > drift.width) return false;
      const i = drift.index(lx);
      const surface = top + drift.base[i] - drift.h[i];
      return drift.h[i] > 1.2 && y > surface - reach && y < top + drift.base[i] + reach;
    });
  }

  onMove({ clientX: x, clientY: y, timeStamp, pointerType, buttons, target }) {
    const { pointer } = this;
    const seconds = Math.max(0.004, (timeStamp - pointer.at) / 1000);
    const isFresh = pointer.isKnown && seconds < 0.1;
    const [dx, dy] = [x - pointer.x, y - pointer.y];
    pointer.vx = isFresh ? pointer.vx * 0.5 + (dx / seconds) * 0.5 : 0;
    pointer.vy = isFresh ? pointer.vy * 0.5 + (dy / seconds) * 0.5 : 0;
    Object.assign(pointer, { x, y, at: timeStamp, isKnown: true });
    if (!this.options.interactive) return;
    if (this.balls.held) {
      this.balls.move(x, y);
      return;
    }
    if (pointerType !== 'mouse' || buttons) return;

    const ball = this.balls.find(x, y);
    const ledge = this.snowAt(x, y, 10);
    const isFree = !target.closest?.(CONTROLS);
    this.setCursor((ball || ledge) && isFree ? 'grab' : '');
    // A flick kicks the ball, a sideways move rolls it, and a slow hand is going to take it.
    if (ball && isFresh) {
      if (Math.hypot(pointer.vx, pointer.vy) > 900) this.balls.kick(ball, pointer.vx, pointer.vy);
      else if (Math.abs(pointer.vx) > 110 && Math.abs(pointer.vx) > Math.abs(pointer.vy) * 1.2) this.balls.nudge(ball, pointer.vx);
    }
    if (ledge && isFresh && Math.abs(dx) < 120) {
      this.dig(ledge, x, y, dx);
    }
  }

  /** The hand goes through a drift: some snow is pushed along, some flies up. */
  dig({ left, drift }, x, y, dx) {
    const { vx } = this.pointer;
    const loose = drift.scoop(x - left, 8, Math.min(0.3, Math.abs(dx) * 0.03));
    const fallen = drift.plough(x - left, dx);
    const ahead = Math.sign(dx) * 12;
    this.grains.spray({ x: x + ahead, y: y - 4, area: loose, speed: 110, vx: clamp(vx * 0.3, -260, 260), size: 18 });
    this.grains.spray({ x: x + ahead, y, area: fallen, speed: 60, vx: Math.sign(dx) * 70, lift: 0.2, size: 30 });
  }

  /** While the hand keeps a ball in the snow, grains around fly to it and pack into a snowball. */
  pack(seconds) {
    const { held } = this.balls;
    if (!held || held.ball.up || held.ball.r > HANDFUL) return;
    const { ball } = held;
    const ledge = this.ledges.find(({ left, top, drift }) => {
      const surface = top + drift.topAt(ball.x - left);
      return ball.y + ball.r > surface - 26 && ball.y < surface + 40;
    });
    if (!ledge) return;
    this.packing = (this.packing ?? 0) + seconds;
    while (this.packing > 0.014) {
      this.packing -= 0.014;
      const x = ball.x + random(-1, 1) * (ball.r + 30);
      const lx = x - ledge.left;
      const y = ledge.top + ledge.drift.topAt(lx);
      const area = Number.isNaN(y) ? 0 : ledge.drift.scoop(lx, ledge.drift.step, 0.3);
      if (area > 0.8) this.grains.add({ x, y: y - 2, vx: random(-40, 40), vy: random(-190, -70), area });
    }
  }

  onDown(event) {
    const { clientX: x, clientY: y, button, isPrimary, target, timeStamp } = event;
    this.isClickOurs = false;
    if (!this.options.interactive || button !== 0 || !isPrimary || target.closest?.(CONTROLS)) return;
    let ball = this.balls.find(x, y);
    if (!ball) {
      const ledge = this.snowAt(x, y, 12);
      if (!ledge) return;
      ball = this.balls.add({ x, y: y - 4, r: 4 }); // pack() makes it grow
    }
    event.preventDefault();
    event.stopPropagation();
    this.isClickOurs = true;
    this.pressed = { x, y, at: timeStamp };
    Object.assign(this.pointer, { x, y, vx: 0, vy: 0, at: timeStamp, isKnown: true });
    this.balls.grab(ball, x, y);
    this.setCursor('grabbing');
  }

  onUp({ clientX, clientY, timeStamp }) {
    const { held } = this.balls;
    if (!held) return;
    const { pressed, pointer } = this;
    const isTap = timeStamp - pressed.at < 220 && Math.hypot(clientX - pressed.x, clientY - pressed.y) < 5;
    const isMoving = timeStamp - pointer.at < 80;
    this.balls.release(isMoving ? pointer.vx : 0, isMoving ? pointer.vy : 0);
    if (isTap && held.ball.up) this.balls.hop(held.ball);
    this.setCursor('');
  }

  drop() {
    this.balls.release();
    this.setCursor('');
  }

  setCursor(cursor) {
    if (this.cursor === cursor) return;
    this.cursor = cursor;
    document.documentElement.style.cursor = cursor;
  }

  /* ---------- picture ---------- */

  burst(x, y, count, speed, drift = 0) {
    for (let i = 0; i < count && this.dust.length < 400; i += 1) {
      const turn = random(Math.PI, TAU);
      const force = random(0.3, 1) * speed;
      this.dust.push({
        x: x + random(-4, 4), y, r: random(0.8, 2.6), vx: Math.cos(turn) * force + drift, vy: Math.sin(turn) * force, life: random(0.3, 0.9),
      });
    }
  }

  loop(now) {
    if (!this.isRunning) return;
    this.frame = requestAnimationFrame((next) => this.loop(next));
    const seconds = this.drawnAt ? Math.min(0.05, (now - this.drawnAt) / 1000) : 0;
    this.drawnAt = now;
    this.time += seconds;

    const { ctx, canvas, balls } = this;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const [width, height] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    const area = this.areaElement?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
    if (!area.width || !area.height) return;
    this.ledges = this.ledges.filter(({ key }) => key.isConnected);
    for (const ledge of this.ledges) {
      const { left, top, bottom } = ledge.key.getBoundingClientRect();
      Object.assign(ledge, { left, top, bottom });
    }

    this.buildMissing(seconds);
    balls.gravity = this.options.gravity;
    balls.step(seconds, this.ledges);
    balls.clean(innerWidth, innerHeight);
    this.pack(seconds);
    const { held: hand } = balls;
    this.grains.step(seconds, this.ledges, {
      gravity: this.options.gravity,
      ball: hand && !hand.ball.up ? hand.ball : null,
      onStick: ({ area: snow }) => balls.feed(hand.ball, snow),
    });
    this.grains.clean(innerWidth, innerHeight);
    for (const { drift } of this.ledges) {
      for (let pass = 0; pass < 3; pass += 1) drift.settle();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, area.top, area.width, area.height);
    ctx.clip();
    if (!this.calm.matches) this.fall(area, seconds);
    const held = balls.held && balls.stack(balls.held.ball);
    this.drawBalls((ball) => !held?.includes(ball));
    for (const ledge of this.ledges) {
      if (ledge.top > -60 && ledge.top - 60 < innerHeight) this.painter.drift(ledge);
      else if (kindOf(ledge.key) === 'text' && ledge.bottom > 0 && ledge.top < innerHeight) this.painter.drift(ledge);
    }
    if (held) this.drawBalls((ball) => held.includes(ball));
    for (const { x, y, r } of this.grains.list) this.painter.flake(x, y, r, 1);
    this.drawDust(seconds);
    ctx.restore();
  }

  drawBalls(isIncluded) {
    const mouse = this.pointer.isKnown ? this.pointer : null;
    for (const ball of this.balls.list) {
      if (ball.down || ball.isHidden || !isIncluded(ball)) continue;
      const stack = this.balls.stack(ball);
      stack.forEach((part) => this.painter.ball(part));
      if (stack.length > 1) this.painter.clothes(stack, mouse);
    }
  }

  spawn(flake, { width, height }, isAnywhere) {
    const r = random(0.8, 2.6);
    return Object.assign(flake, {
      r, x: random(-20, width + 20), y: isAnywhere ? random(0, height) : random(-30, -4), phase: random(0, TAU), alpha: Math.min(1, 0.35 + r * 0.24),
    });
  }

  fall(area, seconds) {
    const { flakes, options } = this;
    const count = Math.round(clamp((area.width * area.height) / 9000, 12, 260) * options.density);
    while (flakes.length < count) flakes.push(this.spawn({}, area, true));
    flakes.length = count;
    const gust = options.wind * (1 + 0.6 * Math.sin(this.time * 0.23));

    for (const flake of flakes) {
      const before = flake.y;
      flake.y += (18 + flake.r * 16) * options.speed * seconds;
      flake.x += (gust * (flake.r / 2) + Math.sin(this.time * 1.1 + flake.phase) * 9) * seconds;
      if (flake.x > area.width + 24) flake.x = -20;
      else if (flake.x < -24) flake.x = area.width + 20;
      const x = flake.x + area.left;
      const y = flake.y + area.top;
      if (flake.y > area.height + 6 || this.hasLanded(x, y, flake.r, flake.y - before)) this.spawn(flake, area, false);
      else this.painter.flake(x, y, flake.r, flake.alpha);
    }
  }

  hasLanded(x, y, radius, moved) {
    for (const { left, top, bottom, drift } of this.ledges) {
      const surface = top + drift.topAt(x - left);
      if (!(y >= surface) || y > bottom) continue;
      // Deep inside means wind from the side or a scrolled page: no snow is added.
      const isOnTop = y - surface < 12 + moved;
      if (isOnTop) drift.land(x - left, radius);
      if (isOnTop || drift.joined) return true;
    }
    return false;
  }

  drawDust(seconds) {
    this.dust = this.dust.filter((grain) => {
      grain.life -= seconds;
      return grain.life > 0;
    });
    for (const grain of this.dust) {
      grain.vy += 420 * this.options.gravity * seconds;
      grain.x += grain.vx * seconds;
      grain.y += grain.vy * seconds;
      this.painter.flake(grain.x, grain.y, grain.r, Math.min(1, grain.life * 2.5));
    }
  }
}

/** Starts the snow. Returns an object with set, shake, build, refresh, stop, start and destroy. */
function mount(options) {
  return new Snowsill(options);
}
return { DEFAULTS, mount };
})();

export { mount, DEFAULTS };
