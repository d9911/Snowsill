const SECONDS = 7; // to cross the screen
const REACH = 150; // px on both sides where snow is torn off
const CATCH = 170; // px where balls are caught
const PATCH = 14;

const random = (min, max) => min + Math.random() * (max - min);

/** A snow whirl that crosses the screen and takes away drifts, balls and snowmen. */
export class Tornado {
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
