export const WIND_KINDS = ['steady', 'gusty', 'drifting', 'hurricane'];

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
export function windAt(kind, speed, time) {
  if (kind === 'gusty') {
    const gust = Math.max(0, Math.sin(time * 0.9) + 0.7 * Math.sin(time * 0.37 + 1) - 0.35);
    return speed * (0.25 + 1.7 * gust);
  }
  if (kind === 'drifting') return speed * (0.85 + 0.15 * Math.sin(time * 0.7));
  if (kind === 'hurricane') return speed * (1.15 + 0.25 * Math.sin(time * 2.1) + 0.12 * Math.sin(time * 5.3));
  return speed * (1 + 0.3 * Math.sin(time * 0.23));
}

/** The wind takes snow off the ledges, carries grains and pushes balls. */
export function blow(seconds, { kind, wind, ledges, grains, balls, height = Infinity }) {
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
