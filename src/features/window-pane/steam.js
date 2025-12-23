/** Steam on the glass: a small grid, 0 is misted and 1 is wiped clear. */
export class Steam {
  constructor(columns, rows) {
    this.columns = columns;
    this.rows = rows;
    this.clear = new Float32Array(columns * rows);
    this.bytes = new Uint8Array(columns * rows);
  }

  /** Wipes a stroke between two points; coordinates and radius are shares of the glass, y goes up. */
  wipe(x1, y1, x2, y2, radius, aspect) {
    const steps = Math.max(1, Math.ceil(Math.hypot((x2 - x1) * aspect, y2 - y1) / (radius * 0.4)));
    for (let step = 0; step <= steps; step += 1) {
      const x = x1 + ((x2 - x1) * step) / steps;
      const y = y1 + ((y2 - y1) * step) / steps;
      this.dab(x, y, radius, aspect);
    }
  }

  dab(x, y, radius, aspect) {
    const { columns, rows, clear } = this;
    const [spanX, spanY] = [(radius / aspect) * columns, radius * rows];
    for (let row = Math.max(0, Math.floor(y * rows - spanY)); row < Math.min(rows, y * rows + spanY); row += 1) {
      for (let column = Math.max(0, Math.floor(x * columns - spanX)); column < Math.min(columns, x * columns + spanX); column += 1) {
        const distance = Math.hypot((column + 0.5 - x * columns) / spanX, (row + 0.5 - y * rows) / spanY);
        const i = row * columns + column;
        clear[i] = Math.max(clear[i], Math.min(1, (1 - distance) * 2));
      }
    }
  }

  /** The glass mists over again. */
  fade(seconds) {
    const share = Math.exp(-seconds / 9);
    for (let i = 0; i < this.clear.length; i += 1) {
      this.clear[i] = this.clear[i] < 0.01 ? 0 : this.clear[i] * share;
      this.bytes[i] = this.clear[i] * 255;
    }
    return this.bytes;
  }
}
