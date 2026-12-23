import { Balls } from './domain/balls.js';
import { Builder } from './domain/builder.js';
import { Drift } from './domain/drift.js';
import { findLedges, isVisible, kindOf, shapeKey, shapeOf } from './ui/ledges.js';
import { Grains } from './domain/grains.js';
import { Painter } from './ui/painter.js';

export const DEFAULTS = {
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
export function mount(options) {
  return new Snowsill(options);
}
