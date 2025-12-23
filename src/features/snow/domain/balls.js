const GRAVITY = 1800; // px/s²
const FASTEST = 2200; // px/s
const SMALLEST = 5; // px, radius of a new ball
const LARGEST = 50;
const PACKING = 1.4; // rolled snow gives a ball this much more area, so it grows visibly
const TALLEST = 3; // balls in one snowman
const BREAK_SPEED = 650; // a snowman falls apart
const SHATTER_SPEED = 1300; // a ball turns back into snow
const MOST_LOOSE = 16;
const SINK = 0.3; // a ball sinks into the snow by this share of its radius
const STICKY = 18; // px, a ball in the hand keeps to the snow until it is lifted higher
const OVERLAP = 0.82; // how deep one ball sits in another

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Snowballs and snowmen. A snowman is a stack: every ball knows the one under it (`down`) and above it (`up`).
 * Only the lowest ball of a stack, its root, moves by itself.
 * A ledge is { key, left, top, drift }; a resting ball remembers its place on the ledge and follows it.
 */
export class Balls {
  constructor({ onBurst = () => {} } = {}) {
    this.list = [];
    this.held = null;
    this.gravity = 1;
    this.onBurst = onBurst;
  }

  add({ x, y, r = SMALLEST, target = 0, ledge = null, scarf = 0 }) {
    const ball = {
      x, y, r, target, ledge, scarf,
      px: x, py: y, vx: 0, vy: 0, angle: 0, spin: 0, lx: 0, ly: 0, off: 0, face: 0, up: null, down: null, isHidden: false,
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
  push(ball, vx, vy) {
    const root = this.root(ball);
    const share = root.up ? 0.2 : 0.45;
    root.vx = clamp(root.vx + vx * share, -900, 900);
    if (vy < 0) this.hop(root, Math.min(420, -vy * share));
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
      // Small heaps must not throw the ball about.
      best.nx *= 0.35;
      best.ny = -Math.sqrt(1 - best.nx ** 2);
    }
    return best;
  }

  /** Snow holds a ball that is rolled by hand, so the hand need not follow the ledge exactly. */
  stick(ball, { left, top, drift }) {
    const i = drift.index(ball.x - left);
    if (ball.x < left || ball.x > left + drift.width || !(drift.h[i] > 0.5 || drift.joined)) return;
    const gap = top + drift.base[i] - Math.max(0, drift.h[i] - ball.r * SINK) - (ball.y + ball.r);
    if (gap > 0 && gap < STICKY) ball.y += gap + 0.5;
  }

  touch(ball, ledge, dt, isHeld, before) {
    // The hand may pull a ball down through a ledge, and a rising ball passes it from below.
    if (isHeld && this.held.y + this.held.dy > ledge.top + 60) return false;
    if (!isHeld && ball.vy < -30 && before !== ledge.key) return false;
    if (isHeld && !ball.up) this.stick(ball, ledge);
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
      if (!isHeld && impact > SHATTER_SPEED) {
        this.shatter(ball, ledge.drift, lx);
        return true;
      }
      if (!isHeld && impact > BREAK_SPEED && ball.up) this.scatter(ball, impact * 0.3);
      if (impact > 260 && !isHeld) this.onBurst(ball.x, ball.y + ball.r, 5, impact * 0.12);
    }
    ball.ledge = ledge.key;

    const depthHere = ledge.drift.h[ledge.drift.index(lx)];
    if (!isHeld) {
      ball.vx *= Math.exp(-dt * (ball.up ? 7 : 0.9 + depthHere * 0.05));
      if (Math.abs(ball.vx) < (ledge.drift.joined ? 5 : 1.5)) ball.vx = 0;
    }
    const rolled = ball.x - ball.px;
    if (!ball.up) {
      ball.angle += rolled / ball.r;
      ball.spin = ball.vx / ball.r;
      if (Math.abs(rolled) > 0.25 && ball.r < LARGEST) {
        const area = ledge.drift.scoop(lx, ball.r * 0.8, 0.75);
        ball.r = Math.min(LARGEST, Math.sqrt(ball.r ** 2 + (area * PACKING) / Math.PI));
      }
    }
    return true;
  }

  /** Balls against balls: a soft landing on top builds a snowman, anything else is a knock. */
  collide() {
    for (let i = 0; i < this.list.length; i += 1) {
      for (let j = i + 1; j < this.list.length; j += 1) {
        const a = this.list[i];
        const b = this.list[j];
        if (a.isHidden || b.isHidden || this.root(a) === this.root(b)) continue;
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
      if (kick > 170 && (ball.up || ball.down)) this.knock(ball, nx * kick * sign, ny * kick * sign);
    }
    if (-speed > 260) this.onBurst(lower.x + nx * lower.r, lower.y + ny * lower.r, 7, -speed * 0.15);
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
    this.onBurst(ball.x, ball.y, Math.round(10 + ball.r), 190);
    if (lx >= 0 && lx <= drift.width) drift.deposit(lx, ball.r ** 2);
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
