const GRAVITY = 1400; // px/s²
const REACH = 42; // px around a ball in the hand where loose snow is pulled to it
const PULL = 5200; // px/s²
const MOST = 700;

const random = (min, max) => min + Math.random() * (max - min);

/**
 * Loose snow. Every grain carries an area of real snow: it leaves a drift, flies,
 * sticks to the ball in the hand or lands and becomes a part of a drift again.
 */
export class Grains {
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
