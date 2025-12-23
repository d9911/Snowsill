const ENOUGH = 0.38; // share of the snow a ledge needs before a snowman
const FIRST_PAUSE = 1.2; // s between snowmen until there are enough of them
const LOSS_PAUSE = 8; // s after a snowman was thrown away

/**
 * Decides when a ledge builds the next snowman by itself: quickly up to `min`,
 * then one every `every` seconds up to `max`. Snowmen made by hand count too.
 */
export class Builder {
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
