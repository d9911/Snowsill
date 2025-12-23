const REPOSE = 0.5; // steepest slope that snow keeps, height per width
const SMALLEST_RUN = 8; // px; narrower tops (serifs, dots) hold no snow
const PILE = 1.9; // pushed snow may lie this many times higher than fallen snow

const SMOOTHING = 0.004; // share of a bump that levels in one frame

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Snow on one ledge: a row of columns. `base` is the shape under the snow, measured down from the top
 * of the element; NaN marks a gap, for example the space between two letters.
 */
export class Drift {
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
export function boxBase(width, radius, step = 3) {
  const count = Math.max(8, Math.round(width / step) + 1);
  const base = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const toEnd = Math.min(i, count - 1 - i) * step;
    if (toEnd < radius) base[i] = radius - Math.sqrt(Math.max(0, radius ** 2 - (radius - toEnd) ** 2));
  }
  return base;
}
