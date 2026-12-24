/*! Snowsill: snow you can push, roll and throw. https://snowsill.d9911.org/ Copyright Denis Gutsuliak, terms in LICENSE */
// Built by tools/bundle.mjs from src/features/snow/; change the sources, not this file.

const { Drift, boxBase } = (() => {
const REPOSE = 0.55; // slope that lying snow keeps, height per width: a heap of any size has the same shape
const SMALLEST_RUN = 8; // px; narrower tops (serifs, dots) hold no snow
const PILE = 1.9; // pushed snow may lie this many times higher than fallen snow

const SMOOTHING = 0.0003; // share of a bump that levels in one pass
const ROUNDING = 0.03; // the same for sliding snow, so that heaps get round tops
const PASSES = 1900; // per second; this is the speed of an avalanche

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Snow on one ledge: a row of columns. `base` is the shape under the snow, measured down from the top
 * of the element; NaN marks a gap, for example the space between two letters.
 */
class Drift {
  constructor({ width, base, step = 3, joined = true, maxDepth = 34, startFill = 0.3, growth = 1, phase, bare = null, random = Math.random }) {
    this.step = step;
    this.width = width;
    this.base = base;
    this.bare = bare; // columns where snow cannot fall, for example inside "o"
    this.joined = joined;
    this.growth = growth;
    this.phase = phase ?? random() * 100; // where the hills are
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
      if (Number.isNaN(this.base[i]) || width < SMALLEST_RUN || this.bare?.[i]) {
        this.cap[i] = 0;
        continue;
      }
      const x = i * this.step;
      const hills = 0.64 + 0.25 * Math.sin(x / 83 + this.phase) + 0.11 * Math.sin(x / 37 + this.phase * 2.3);
      const toEnd = Math.min(i - first, last - i) * this.step;
      this.cap[i] = this.maxDepth * hills * Math.sqrt(Math.min(1, toEnd / taper));
    }
  }

  /** Takes over the snow of the same ledge after it became wider or narrower. */
  inherit({ h, cap, count }) {
    for (let i = 0; i < this.count; i += 1) {
      const old = Math.round((i / (this.count - 1)) * (count - 1));
      this.h[i] = cap[old] > 0 && this.cap[i] > 0 ? (h[old] / cap[old]) * this.cap[i] : 0;
    }
  }

  index(x) {
    return clamp(Math.round(x / this.step), 0, this.count - 1);
  }

  /** Hard surface under x, or NaN over a gap. */
  baseAt(x) {
    return x < 0 || x > this.width ? NaN : this.base[this.index(x)];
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

  /** Cuts the snow between two places down to a level (measured like `base`) and returns its area. */
  cut(from, to, level) {
    let area = 0;
    for (let i = this.index(Math.min(from, to)); i <= this.index(Math.max(from, to)); i += 1) {
      const extra = this.h[i] - Math.max(0, this.base[i] - level);
      if (!(extra > 0)) continue;
      this.h[i] -= extra;
      area += extra * this.step;
    }
    return area;
  }

  /** Puts snow in front of something that pushes it; returns the area that found no place. */
  heap(x, area, direction, width = 24) {
    const columns = Math.max(2, Math.round(width / this.step));
    const height = area / (columns * this.step);
    let left = 0;
    let i = Math.round(x / this.step);
    for (let k = 0; k < columns; k += 1, i += direction) {
      const isBlocked = i < 0 || i >= this.count || Number.isNaN(this.base[i]) || this.h[i] > this.maxDepth * PILE;
      if (isBlocked) left += height * this.step;
      else this.h[i] += height;
    }
    return left;
  }

  /** Ground wind: snow creeps along the ledge. Returns the area blown off the end of every surface. */
  creep(direction, share) {
    const part = Math.min(0.9, share);
    let fallen = 0;
    const first = direction > 0 ? this.count - 1 : 0;
    for (let k = 0, i = first; k < this.count; k += 1, i -= direction) {
      const moved = this.h[i] * part;
      if (moved < 0.001) continue;
      this.h[i] -= moved;
      if (this.isLinked(direction > 0 ? i + 1 : i)) this.h[i + direction] += moved;
      else fallen += moved * this.step;
    }
    return fallen;
  }

  /** Avalanche: what is steeper than the natural slope slides down until the heap is a pyramid again. */
  settle(seconds = 1 / 60) {
    const limit = REPOSE * this.step;
    const passes = clamp(Math.round(seconds * PASSES), 1, 32);
    for (let pass = 0; pass < passes; pass += 1) {
      // Every second pass goes backwards, so that snow slides equally to both sides.
      for (let k = 1; k < this.count; k += 1) {
        const i = pass % 2 ? this.count - k : k;
        if (!this.isLinked(i)) continue;
        // The surface slides, not the depth: round corners and letters have slopes of their own.
        const difference = this.h[i] - this.h[i - 1];
        const extra = Math.abs(difference) - limit;
        const moved = extra > 0 ? Math.sign(difference) * extra * 0.4 + difference * ROUNDING : difference * SMOOTHING;
        this.h[i] -= moved;
        this.h[i - 1] += moved;
      }
    }
  }

  /** Snow that hangs over an end of the ledge breaks off; returns the areas on the left and on the right. */
  spill(seconds) {
    if (!this.joined) return [0, 0];
    const share = Math.min(1, seconds * 14);
    return [0, this.count - 1].map((i) => {
      const extra = Math.max(0, this.h[i] - 5) * share;
      this.h[i] -= extra;
      return extra * this.step;
    });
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

const { randomLook, randomPattern } = (() => {
const SCARVES = ['#b8322f', '#26756f', '#c77d14', '#6a4a9c', '#2f62ad', '#a8326a', '#4d7a2a', '#2b3a55'];
const STRIPES = ['#fff4dc', '#ffd166', '#f6b8c8', '#bfe3f2'];
const HATS = ['none', 'none', 'beanie', 'beanie', 'top', 'bucket', 'earmuffs', 'santa'];
const EYES = ['coal', 'coal', 'big', 'buttons', 'sleepy', 'happy', 'uneven'];
const ARMS = ['fork', 'fork', 'twigs', 'bare', 'mittens'];
const MOUTHS = ['none', 'pebbles', 'pebbles', 'smile', 'round'];
const CARROTS = ['#e0702a', '#ea8430', '#d9601f', '#f09a3e'];

/** Every snowman gets its own clothes and face. The nose is always a carrot, only its length differs. */
function randomLook(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = (min, max) => min + random() * (max - min);
  const scarf = pick(SCARVES);
  return {
    scarf,
    stripes: random() < 0.45 ? pick(STRIPES) : null,
    knot: random() < 0.5 ? -1 : 1,
    hat: pick(HATS),
    hatColor: pick(SCARVES.filter((color) => color !== scarf)),
    eyes: pick(EYES),
    arms: pick(ARMS),
    lift: [between(-0.25, 0.6), between(-0.25, 0.6)], // each arm is raised in its own way
    mouth: pick(MOUTHS),
    buttons: Math.floor(random() * 4),
    nose: between(0.75, 1.5),
    noseColor: pick(CARROTS),
  };
}

const PATTERNS = ['dents', 'dents', 'spiral', 'speckles', 'layers', 'twigs', 'star', 'crumbs'];

/** Pattern of a snowball. Places are given in shares of the radius, so it grows together with the ball. */
function randomPattern(random = Math.random) {
  const kind = PATTERNS[Math.floor(random() * PATTERNS.length)];
  const count = { dents: 4 + Math.floor(random() * 3), speckles: 16, twigs: 2 + Math.floor(random() * 2), crumbs: 6 }[kind] ?? 0;
  const spots = Array.from({ length: count }, (_, i) => ({
    turn: ((i + random() * 0.7) / count) * Math.PI * 2,
    far: 0.18 + random() * 0.58,
    size: 0.4 + random() * 0.6,
    lean: random() * Math.PI,
  }));
  return { kind, spots, way: random() < 0.5 ? -1 : 1, tint: random() < 0.5 ? 'rgba(112, 146, 186, 0.34)' : 'rgba(134, 138, 186, 0.32)' };
}
return { randomLook, randomPattern };
})();

const { Balls } = (() => {
const GRAVITY = 1800; // px/s²
const FASTEST = 3200; // px/s
const SMALLEST = 5; // px, radius of a new ball
const LARGEST = 50;
const PACKING = 1.6; // rolled snow gives a ball this much more area, so it grows visibly
const TALLEST = 3; // balls in one snowman
const BREAK_SPEED = 650; // a snowman falls apart
const MOST_LOOSE = 16;
const SINK = 0.4; // a ball sinks into the snow by this share of its radius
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
    this.driven = null;
    this.gravity = 1;
    this.stickiness = 1;
    this.onBurst = onBurst;
    this.onSpray = onSpray;
  }

  add({ x, y, r = SMALLEST, target = 0, ledge = null }) {
    const ball = {
      x, y, r, target, ledge, look: null, pattern: randomPattern(),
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
    if (this.driven?.ball === ball) this.driven = null;
    this.list.splice(this.list.indexOf(ball), 1);
  }

  removeStack(ball) {
    this.stack(this.root(ball)).forEach((one) => this.remove(one));
  }

  limit() {
    const loose = this.list.filter((ball) => !ball.up && !ball.down && !this.isLed(ball) && !ball.target);
    if (loose.length > MOST_LOOSE) this.remove(loose[0]);
  }

  /* ---------- the hand ---------- */

  find(x, y, reach = 4) {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const ball = this.list[i];
      if (!ball.isHidden && Math.hypot(ball.x - x, ball.y - y) < ball.r + reach) return ball;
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
    this.letGo();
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

  /** A pointer that pushes snow rolls a ball in front of itself, without a press. */
  drive(ball, x, y, ledge) {
    if (this.driven?.ball !== ball) this.letGo();
    this.driven = { ball, x, y };
    ball.ledge = ledge;
  }

  letGo(vx = 0) {
    if (!this.driven) return;
    const { ball } = this.driven;
    this.driven = null;
    ball.vx = clamp(vx, -420, 420);
    ball.vy = 0;
    this.limit();
  }

  /** The hand or the pointer moves the ball, so nothing pushes it back. */
  isLed(ball) {
    return this.held?.ball === ball || this.driven?.ball === ball;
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
      if (isHead) ball.look ??= randomLook(); // it stays with the head, wherever the head goes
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
    if (this.driven?.ball === ball) {
      const share = Math.min(1, dt * 60);
      ball.x += (this.driven.x - ball.x) * share;
      ball.y += (this.driven.y - ball.y) * share;
      ball.vx = clamp((ball.x - ball.px) / dt, -FASTEST, FASTEST);
      ball.vy = 0;
      ball.angle += (ball.x - ball.px) / ball.r;
      return;
    }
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
    if (isHeld) {
      // Letters let a ball in from the front, so it can be put inside "C" or "e".
      const surface = ledge.top + ledge.drift.baseAt(ball.x - ledge.left);
      const pass = ledge.drift.joined ? 110 : ball.r * 0.5;
      if (this.held.y + this.held.dy > surface + pass) return false;
    }
    if (!isHeld && ball.vy < -30 && before !== ledge.key) return false;
    if (isHeld && !ball.up) this.stick(ball, ledge, before === ledge.key ? STICKY * this.stickiness : 6);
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
      && !this.isLed(upper) && !this.isLed(ground) && ground.ledge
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
    const lightness = (ball) => (this.isLed(ball) ? 0 : 1 / this.stack(ball).reduce((sum, one) => sum + one.r ** 2, 0));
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
    const thrown = [upper, lower].filter((ball) => !ball.up && !ball.down && !ball.target && !this.isLed(ball)).sort((one, two) => one.r - two.r)[0];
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
      if (!ball.down && !ball.ledge && isOut && !this.isLed(ball)) this.removeStack(ball);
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
const REACH = 42; // px around a ball in the hand where loose snow is pulled to it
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

  step(seconds, ledges, { gravity = 1, stickiness = 1, ball = null, onStick = () => {} } = {}) {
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
        if (distance < ball.r + REACH * stickiness) {
          // Snow packs together: the pull beats gravity, and the drag keeps grains from orbiting the ball.
          const calm = Math.exp(-seconds * 9);
          grain.vx = grain.vx * calm + (dx / distance) * PULL * stickiness * seconds;
          grain.vy = grain.vy * calm + (dy / distance) * PULL * stickiness * seconds;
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
    this.list = this.list.filter(({ x, y }) => y < height + 200 && y > -400 && x > -200 && x < width + 200);
  }
}
return { Grains };
})();

const { Tornado } = (() => {
const SECONDS = 7; // to cross the screen
const REACH = 150; // px on both sides where snow is torn off
const CATCH = 170; // px where balls are caught
const PATCH = 14;

const random = (min, max) => min + Math.random() * (max - min);

/** A snow whirl that crosses the screen and takes away drifts, balls and snowmen. */
class Tornado {
  constructor({ width, height, direction = 1 }) {
    this.width = width;
    this.height = height;
    this.direction = direction;
    this.age = 0;
    this.x = direction > 0 ? -REACH : width + REACH;
    this.specks = Array.from({ length: 260 }, () => ({ turn: random(0, Math.PI * 2), rise: Math.random(), wide: random(0.7, 1.25), r: random(0.8, 2.6) }));
  }

  get isOver() {
    return this.direction > 0 ? this.x > this.width + REACH * 1.6 : this.x < -REACH * 1.6;
  }

  /** Half of the width of the whirl; `rise` is 0 at the ground and 1 at the top. */
  radius(rise) {
    return 14 + Math.min(200, this.width * 0.2) * rise ** 1.35;
  }

  /** The whirl bends. */
  middle(rise) {
    return this.x + Math.sin(this.age * 2.6 + rise * 4) * 26 * rise + this.direction * -40 * rise;
  }

  step(seconds, { ledges, grains, balls }) {
    this.age += seconds;
    this.x += (this.direction * (this.width + REACH * 2) * seconds) / SECONDS;
    this.tear(seconds, ledges, grains);
    if (this.isOver) {
      this.sweep(ledges, grains, balls);
      return;
    }

    for (const grain of grains.list) {
      if (Math.abs(grain.x - this.x) > REACH * 1.9) continue;
      const rise = Math.min(1, Math.max(0, 1 - grain.y / this.height));
      const goal = this.middle(rise) + Math.sin(this.age * 9 + grain.area) * this.radius(rise);
      grain.vx += (goal - grain.x) * 60 * seconds - grain.vx * 4 * seconds;
      grain.vy += (-520 - grain.vy) * Math.min(1, seconds * 7);
    }

    for (const ball of [...balls.list]) {
      const isNear = Math.abs(ball.x - this.x) < CATCH;
      if (ball.isGone || ball.isHidden || balls.isLed(ball) || !isNear || ball.y > this.height + 60) continue;
      if (ball.down || ball.up) balls.scatter(balls.root(ball), 160);
      ball.target = 0;
      ball.ledge = null;
      const rise = Math.min(1, Math.max(0, 1 - ball.y / this.height));
      const goal = this.middle(rise) + Math.sin(this.age * 7 + ball.r) * this.radius(rise);
      ball.vx += (goal - ball.x) * 55 * seconds - ball.vx * 4 * seconds;
      ball.vy += (-560 - ball.vy) * Math.min(1, seconds * 6) - 1800 * balls.gravity * seconds;
      ball.spin = 14;
      if (ball.y < -ball.r - 20) balls.remove(ball);
    }
  }

  /** The last gust: what fell back behind the whirl goes too. */
  sweep(ledges, grains, balls) {
    for (const { left, top, drift } of ledges) {
      if (top < -80 || top > this.height + 80) continue;
      for (let x = PATCH / 2; x < drift.width; x += PATCH) {
        const surface = drift.topAt(x);
        const area = Number.isNaN(surface) ? 0 : drift.scoop(x, PATCH / 2, 0.95);
        if (area > 1) grains.add({ x: left + x, y: top + surface - 3, vx: this.direction * random(700, 1300), vy: random(-420, -200), area });
      }
    }
    for (const ball of [...balls.list]) {
      if (ball.isHidden || ball.down || balls.isLed(ball) || ball.y > this.height) continue;
      balls.scatter(ball, 160);
      Object.assign(ball, { target: 0, ledge: null, vx: this.direction * 1700, vy: -650 });
    }
  }

  tear(seconds, ledges, grains) {
    const share = 1 - Math.exp(-seconds * 9);
    for (const { left, top, drift } of ledges) {
      if (top < -80 || top > this.height + 80) continue;
      const from = Math.max(0, this.x - REACH - left);
      const to = Math.min(drift.width, this.x + REACH - left);
      for (let x = from; x <= to; x += PATCH) {
        const surface = drift.topAt(x);
        if (Number.isNaN(surface)) continue;
        const area = drift.scoop(x, PATCH / 2, share);
        if (area > 0.8) grains.add({ x: left + x, y: top + surface - 3, vx: random(-120, 120), vy: random(-420, -160), area });
      }
    }
  }
}
return { Tornado };
})();

const { WIND_KINDS, windAt, blow } = (() => {
const WIND_KINDS = ['steady', 'gusty', 'drifting', 'hurricane'];

// How strongly every kind tears snow off and moves balls.
const POWER = {
  steady: { erosion: 0.05, balls: 0.25, snowmen: 0 },
  gusty: { erosion: 0.4, balls: 0.8, snowmen: 0 },
  drifting: { erosion: 0.06, balls: 0.35, snowmen: 0 },
  hurricane: { erosion: 1.8, balls: 1.6, snowmen: 2.6 },
};
const CALM = 60; // px/s, a weaker wind moves only the flakes
const PATCH = 18; // px of a ledge that lose snow together

const random = (min, max) => min + Math.random() * (max - min);

/** Speed of the wind at a moment, px/s. */
function windAt(kind, speed, time) {
  if (kind === 'gusty') {
    const gust = Math.max(0, Math.sin(time * 0.9) + 0.7 * Math.sin(time * 0.37 + 1) - 0.35);
    return speed * (0.25 + 1.7 * gust);
  }
  if (kind === 'drifting') return speed * (0.85 + 0.15 * Math.sin(time * 0.7));
  if (kind === 'hurricane') return speed * (1.15 + 0.25 * Math.sin(time * 2.1) + 0.12 * Math.sin(time * 5.3));
  return speed * (1 + 0.3 * Math.sin(time * 0.23));
}

/** The wind takes snow off the ledges, carries grains and pushes balls. */
function blow(seconds, { kind, wind, ledges, grains, balls, height = Infinity }) {
  const strength = Math.abs(wind);
  for (const grain of grains.list) grain.vx += (wind * 1.3 - grain.vx) * Math.min(1, (seconds * strength) / 90);
  for (const ball of balls.list) {
    if (!ball.down && !ball.ledge && !balls.isLed(ball)) ball.vx += wind * 1.4 * seconds;
  }
  if (strength < CALM) return;

  const power = POWER[kind];
  const direction = Math.sign(wind);
  const share = Math.min(0.9, seconds * power.erosion * ((strength - CALM) / 170) ** 1.5);
  for (const { key, left, top, drift } of ledges) {
    if (top < -80 || top > height + 80) continue;
    if (kind === 'drifting') {
      const area = drift.creep(direction, seconds * strength * 0.007);
      const edge = left + (direction > 0 ? drift.width : 0);
      grains.spray({ x: edge, y: top - 2, area, speed: 15, vx: wind, lift: 0.2, width: 3, size: 12, skip: key });
    }
    for (let x = PATCH / 2; x < drift.width; x += PATCH) {
      if (Math.random() > 0.2) continue; // rarely, but in bigger pieces
      const surface = drift.topAt(x);
      if (Number.isNaN(surface)) continue;
      const area = drift.scoop(x, PATCH / 2 - 1, Math.min(0.9, share * 5));
      if (area < 0.6) continue;
      const lift = kind === 'drifting' ? random(-45, -10) : random(-190, -50);
      grains.add({ x: left + x, y: top + surface - 2, vx: wind * random(0.6, 1.1), vy: lift, area });
    }
  }
  for (const ball of balls.list) {
    if (ball.down || !ball.ledge || ball.isHidden || ball.target || balls.isLed(ball)) continue;
    ball.vx += wind * seconds * (ball.up ? power.snowmen : power.balls * Math.min(2, 20 / ball.r));
  }
}
return { WIND_KINDS, windAt, blow };
})();

const { drawClothes } = (() => {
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
function drawClothes(ctx, balls, { mouse, isLight }) {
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
return { drawClothes };
})();

const { drawPattern } = (() => {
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
function drawPattern(ctx, r, pattern) {
  ctx.fillStyle = pattern.tint;
  ctx.strokeStyle = pattern.tint;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.9, r * 0.09);
  PATTERNS[pattern.kind](ctx, r, pattern);
}
return { drawPattern };
})();

const { Painter } = (() => {
const TAU = Math.PI * 2;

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
return { Painter };
})();

const { isVisible, findLedges, kindOf, shapeKey, shapeOf } = (() => {
const WINDOWS = 'dialog[open], [aria-modal="true"]';
const TEXT_STEP = 2; // px, letters need finer columns
const LAYERS = 3;
const LEAST_GAP = 18; // px, a lower hollow in a letter is too small for snow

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

/** Surfaces of an element from the top down. A box has one; letters also have surfaces inside, as in "C" and "e". */
function shapeOf(element) {
  const { width } = element.getBoundingClientRect();
  if (kindOf(element) === 'text') return { layers: textLayers(element), step: TEXT_STEP, joined: false };
  const { borderTopLeftRadius } = getComputedStyle(element);
  return { layers: [{ base: boxBase(width, Math.min(parseFloat(borderTopLeftRadius) || 0, width / 2)) }], step: 3, joined: true };
}

/** Outlines of one line of text: in every column, each place where paint begins under a gap. */
function textLayers(element) {
  const box = element.getBoundingClientRect();
  const count = Math.max(8, Math.round(box.width / TEXT_STEP) + 1);
  const layers = Array.from({ length: LAYERS }, () => ({ base: new Float32Array(count).fill(NaN), bare: new Uint8Array(count) }));
  const text = element.textContent.trim();
  if (!text) return layers.slice(0, 1);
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
  const isPainted = (x, y) => data[(y * width + x) * 4 + 3] > 127;
  const isOpen = findOpen(isPainted, width, height);
  for (let i = 0; i < count; i += 1) {
    const x = Math.min(width - 1, i * TEXT_STEP);
    let layer = 0;
    let gap = Infinity; // above the letters there is only air
    for (let y = 0; y < height && layer < LAYERS; y += 1) {
      if (!isPainted(x, y)) {
        gap += 1;
        continue;
      }
      if (gap >= LEAST_GAP) {
        layers[layer].base[i] = y + shift;
        layers[layer].bare[i] = layer && !isOpen(x, y - 5) ? 1 : 0;
        layer += 1;
      }
      gap = 0;
    }
  }
  return layers.filter(({ base }, i) => i === 0 || base.some((value) => !Number.isNaN(value)));
}

/** Air connected with the outside: snow falls into "C", but not into "o". */
function findOpen(isPainted, width, height, cell = 4) {
  const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const open = new Uint8Array(columns * rows);
  const queue = [];
  const visit = (column, row) => {
    const i = row * columns + column;
    if (column < 0 || row < 0 || column >= columns || row >= rows || open[i]) return;
    if (isPainted(Math.min(width - 1, column * cell + 2), Math.min(height - 1, row * cell + 2))) return;
    open[i] = 1;
    queue.push([column, row]);
  };
  for (let column = 0; column < columns; column += 1) [0, rows - 1].forEach((row) => visit(column, row));
  for (let row = 0; row < rows; row += 1) [0, columns - 1].forEach((column) => visit(column, row));
  while (queue.length) {
    const [column, row] = queue.pop();
    visit(column + 1, row);
    visit(column - 1, row);
    visit(column, row + 1);
    visit(column, row - 1);
  }
  return (x, y) => open[Math.floor(Math.max(0, y) / cell) * columns + Math.floor(x / cell)] === 1;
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
  windKind: 'steady', // 'steady' | 'gusty' | 'drifting' (along the ground) | 'hurricane'
  maxDepth: 34, // px, the deepest snow
  startFill: 0.4, // 0..1, snow that lies from the start
  growth: 1, // how fast the snow piles up
  gravity: 1, // weight of the snowballs
  throwPower: 1.6, // how far they fly
  stickiness: 1, // 0..2, how eagerly snow sticks to a ball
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
    this.tornadoes = [];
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
    for (const { element, drift } of this.ledges) {
      drift.growth = this.options.growth;
      if (options.maxDepth !== undefined) drift.setDepth(this.depthOf(element));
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

  /** Lets a snow whirl cross the screen; it takes away everything on its way. */
  tornado(direction = Math.sign(this.options.wind) || 1) {
    if (this.calm.matches) {
      this.balls.list.filter(({ down, isHidden }) => !down && !isHidden).forEach((ball) => this.balls.removeStack(ball));
      for (const { drift } of this.ledges) drift.h.fill(0);
    } else if (this.tornadoes.length < 2) this.tornadoes.push(new Tornado({ width: innerWidth, height: innerHeight, direction }));
    return this;
  }

  /** Builds one more snowman on the first ledge that takes snowmen. */
  build(at = random(0.1, 0.9), size = random(50, 78)) {
    const ledge = this.ledges.find(({ element }) => kindOf(element) === '');
    if (ledge) this.buildOn(ledge, at, size);
    return this;
  }

  /** Looks for ledges again. It also happens by itself, three times a second. */
  refresh() {
    const { target, area, theme } = this.options;
    this.areaElement = one(area);
    this.painter.setTheme(theme === 'auto' ? isPageLight() : theme === 'light');
    const elements = target ? many(target).filter(isVisible) : findLedges();
    this.ledges = elements.flatMap((element) => this.ledgesFor(element));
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

  /** The ledge of an element and, for letters, the surfaces inside them. */
  ledgesFor(element) {
    const { startFill, growth } = this.options;
    const maxDepth = this.depthOf(element);
    const shape = shapeKey(element);
    const known = this.known.get(element) ?? [];
    if (known.shape === shape) return known;
    const { layers, step, joined } = shapeOf(element);
    const { width } = element.getBoundingClientRect();
    const text = joined ? '' : element.textContent;
    const ledges = layers.map(({ base, bare }, i) => {
      const ledge = known[i] ?? { key: i ? { element } : element, element, builder: new Builder(), left: 0, top: 0 };
      const drift = new Drift({ width, base, bare, step, joined, maxDepth: i ? maxDepth * 0.6 : maxDepth, startFill, growth, phase: ledge.drift?.phase });
      // A new size of the window keeps the snow; only another word starts with fresh one.
      if (ledge.drift && known.text === text) drift.inherit(ledge.drift);
      return Object.assign(ledge, { drift });
    });
    // Another word may have fewer surfaces: what lay there falls.
    for (const { key } of known.slice(ledges.length)) for (const ball of this.balls.list) if (ball.ledge === key) ball.ledge = null;
    Object.assign(ledges, { shape, text });
    this.known.set(element, ledges);
    return ledges;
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
    const { width, top } = ledge.element.getBoundingClientRect();
    const headroom = (this.modal ? top : top + scrollY) - this.options.maxDepth - 4;
    const height = Math.min(size, headroom * 0.88, width * 0.3);
    if (height < 26) return null;
    const lx = clamp(at, 0.05, 0.95) * width;
    const x = ledge.left + lx;
    const y = ledge.top + ledge.drift.topAt(lx);
    const isCalm = this.calm.matches;
    const [big, small] = [height * 0.32, height * 0.23];
    const body = this.balls.add({ x, y, r: isCalm ? big : 0.5, target: isCalm ? 0 : big, ledge: ledge.key });
    body.lx = lx;
    body.ly = y - ledge.top;
    const head = this.balls.add({ x, y, r: isCalm ? small : 0.3, target: isCalm ? 0 : small });
    this.balls.join(head, body);
    return body;
  }

  buildMissing(seconds) {
    const { autoBuild, snowmen, minSnowmen, maxSnowmen, buildEvery } = this.options;
    if (!autoBuild || !snowmen.length || this.tornadoes.length) return;
    for (const ledge of this.ledges) {
      if (kindOf(ledge.element) !== '') continue;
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
    this.setCursor(ball && !target.closest?.(CONTROLS) ? 'grab' : '');
    if (!isFresh || Math.abs(dx) > 160) {
      this.balls.letGo();
      return;
    }
    // Only a flick moves a whole snowman; everything else is pushed snow.
    if (ball && this.balls.root(ball).up && Math.hypot(pointer.vx, pointer.vy) > 900) this.balls.kick(ball, pointer.vx, pointer.vy);
    this.pushSnow(x, y, dx);
  }

  /**
   * The pointer goes through a drift without a press. It cuts the snow down to its own height.
   * A part packs into a ball that rolls ahead and grows, a part is a heap that slides in front, and crumbs fly behind.
   */
  pushSnow(x, y, dx) {
    const { balls, pointer } = this;
    const direction = Math.sign(dx);
    if (!direction) return;
    let ball = balls.driven?.ball;
    if (ball && direction !== this.pushing) {
      // A small tremble of the hand is not a turn.
      this.turned = (this.turned ?? 0) + Math.abs(dx);
      if (this.turned < 7) return;
      balls.letGo();
      ball = null;
    }
    this.turned = 0;
    this.pushing = direction;

    const ledge = this.ledges.find(({ left, top, drift }) => {
      const i = drift.index(x - left);
      const isOver = x > left - 4 && x < left + drift.width + 4 && !Number.isNaN(drift.base[i]);
      const highest = ball ? ball.r * 2 + 8 : drift.h[i] - 1;
      return isOver && y > top + drift.base[i] - highest && y < top + drift.base[i] + 16;
    });
    if (!ledge) {
      balls.letGo(pointer.vx * 0.5);
      return;
    }
    const { key, left, top, drift } = ledge;
    const lx = clamp(x - left, 0, drift.width);
    const i = drift.index(lx);
    // A pointer that comes from above is going to take something, not to push.
    if (!ball && Math.abs(pointer.vx) < Math.abs(pointer.vy) * 0.7) return;
    // The pointer rolls the ball it meets instead of making a new one.
    ball ??= balls.list.find((one) => !one.up && !one.down && one.ledge === key && (one.x - x) * direction > -2
      && Math.abs(one.x - x) < one.r + 5 && y > one.y - one.r - 5);
    const isDeep = y > top + drift.base[i] - 5;
    // Over the snow the pointer cuts nothing, so the ball stays on the ground instead of rising to it.
    const level = isDeep ? drift.base[i] : Math.max(y - top + 2, drift.base[i] - drift.h[i]);
    const r = ball?.r ?? 3;
    const front = lx + direction * r * 1.1;
    const area = drift.cut(lx - dx, front, level);
    if (!ball) {
      if (area < 6) return;
      ball = balls.add({ x: x + direction * 3, y: top + level - 3, r: 3, ledge: key });
    }

    // A small ball takes most of the snow, a big one mostly pushes it.
    const packed = area * clamp((0.62 - ball.r / 52) * this.options.stickiness, 0, 0.8);
    const crumbs = Math.min(area * 0.12, 60);
    balls.feed(ball, packed);
    const rest = drift.heap(front, area - packed - crumbs, direction, 14 + ball.r + drift.h[drift.index(front + direction * 6)] * 1.6);
    this.grains.spray({ x: x - direction * 4, y: y - 5, area: crumbs, speed: 95, vx: -direction * 45, size: 12 });
    if (rest > 0) this.grains.spray({ x: x + direction * ball.r * 1.6, y: ball.y, area: rest, speed: 60, vx: direction * 90, lift: 0.2, size: 28 });

    const ahead = x + direction * ball.r * 0.75;
    const isEnd = ahead < left || ahead > left + drift.width || Number.isNaN(drift.base[drift.index(ahead - left)]);
    balls.drive(ball, ahead, top + (Number.isNaN(drift.base[drift.index(ahead - left)]) ? level : Math.min(level, drift.base[drift.index(ahead - left)])) - ball.r, key);
    if (isEnd) balls.letGo(pointer.vx * 0.6);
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
    let ball = this.balls.find(x, y, 7);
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
    const power = isMoving ? this.options.throwPower : 0;
    this.balls.release(pointer.vx * power, pointer.vy * power);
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
    this.ledges = this.ledges.filter(({ element }) => element.isConnected);
    for (const ledge of this.ledges) {
      const { left, top, bottom } = ledge.element.getBoundingClientRect();
      Object.assign(ledge, { left, top, bottom });
    }

    this.buildMissing(seconds);
    Object.assign(balls, { gravity: this.options.gravity, stickiness: this.options.stickiness });
    this.gust = windAt(this.options.windKind, this.options.wind, this.time);
    if (!this.calm.matches) blow(seconds, { kind: this.options.windKind, wind: this.gust, ledges: this.ledges, grains: this.grains, balls, height: innerHeight });
    for (const tornado of this.tornadoes) tornado.step(seconds, { ledges: this.ledges, grains: this.grains, balls });
    this.tornadoes = this.tornadoes.filter(({ isOver }) => !isOver);
    balls.step(seconds, this.ledges);
    balls.clean(innerWidth, innerHeight);
    this.pack(seconds);
    const { held: hand } = balls;
    this.grains.step(seconds, this.ledges, {
      gravity: this.options.gravity,
      stickiness: this.options.stickiness,
      ball: hand && !hand.ball.up ? hand.ball : null,
      onStick: ({ area: snow }) => balls.feed(hand.ball, snow),
    });
    this.grains.clean(innerWidth, innerHeight);
    for (const { key, left, top, drift } of this.ledges) {
      drift.settle(seconds);
      drift.spill(seconds).forEach((area, isRight) => {
        const side = isRight ? 1 : -1;
        const edge = left + (isRight ? drift.width : 0);
        this.grains.spray({ x: edge + side * 3, y: top, area, speed: 20, vx: side * 45, lift: 0, width: 2, size: 12, skip: key });
      });
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, area.top, area.width, area.height);
    ctx.clip();
    if (!this.calm.matches) this.fall(area, seconds);
    const held = balls.held && balls.stack(balls.held.ball);
    this.tornadoes.forEach((tornado) => this.painter.tornado(tornado, false));
    // Snowmen stand in the snow, loose balls lie on it.
    this.drawBalls((ball) => ball.up && !held?.includes(ball));
    for (const ledge of this.ledges) {
      if (ledge.top > -60 && ledge.top - 60 < innerHeight) this.painter.drift(ledge);
      else if (kindOf(ledge.element) === 'text' && ledge.bottom > 0 && ledge.top < innerHeight) this.painter.drift(ledge);
    }
    this.drawBalls((ball) => !ball.up && !held?.includes(ball));
    if (held) this.drawBalls((ball) => held.includes(ball));
    for (const { x, y, r } of this.grains.list) this.painter.flake(x, y, r, 1);
    this.tornadoes.forEach((tornado) => this.painter.tornado(tornado, true));
    this.drawDust(seconds);
    ctx.restore();
  }

  drawBalls(isIncluded) {
    const mouse = this.pointer.isKnown ? this.pointer : null;
    for (const ball of this.balls.list) {
      if (ball.down || ball.isHidden || !isIncluded(ball)) continue;
      const stack = this.balls.stack(ball);
      stack.forEach((part) => this.painter.ball(part));
      if (stack.length > 1) drawClothes(this.ctx, stack, { mouse, isLight: this.painter.isLight });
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
    const { gust } = this;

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

/** Starts the snow. Returns an object with set, shake, build, tornado, refresh, stop, start and destroy. */
function mount(options) {
  return new Snowsill(options);
}
return { DEFAULTS, mount };
})();

export { mount, DEFAULTS };
