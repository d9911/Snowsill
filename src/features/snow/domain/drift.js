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
export class Drift {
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
export function boxBase(width, radius, step = 3) {
  const count = Math.max(8, Math.round(width / step) + 1);
  const base = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const toEnd = Math.min(i, count - 1 - i) * step;
    if (toEnd < radius) base[i] = radius - Math.sqrt(Math.max(0, radius ** 2 - (radius - toEnd) ** 2));
  }
  return base;
}
