const SCARVES = ['#b8322f', '#26756f', '#c77d14', '#6a4a9c', '#2f62ad', '#a8326a', '#4d7a2a', '#2b3a55'];
const STRIPES = ['#fff4dc', '#ffd166', '#f6b8c8', '#bfe3f2'];
const HATS = ['none', 'none', 'beanie', 'beanie', 'top', 'bucket', 'earmuffs', 'santa'];
const EYES = ['coal', 'coal', 'big', 'buttons', 'sleepy', 'happy', 'uneven'];
const ARMS = ['fork', 'fork', 'twigs', 'bare', 'mittens'];
const MOUTHS = ['none', 'pebbles', 'pebbles', 'smile', 'round'];
const CARROTS = ['#e0702a', '#ea8430', '#d9601f', '#f09a3e'];

/** Every snowman gets its own clothes and face. The nose is always a carrot, only its length differs. */
export function randomLook(random = Math.random) {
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
export function randomPattern(random = Math.random) {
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
