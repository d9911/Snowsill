/** Limits of the sliders and three ready kinds of weather. */
export const SLIDERS = {
  density: { min: 0, max: 4, step: 0.1 },
  speed: { min: 0.2, max: 6, step: 0.1 },
  wind: { min: -240, max: 240, step: 10 },
  maxDepth: { min: 6, max: 80, step: 1 },
  gravity: { min: 0.1, max: 2, step: 0.1 },
  throwPower: { min: 0.5, max: 4, step: 0.1 },
  stickiness: { min: 0, max: 2, step: 0.1 },
  minSnowmen: { min: 0, max: 6, step: 1 },
  maxSnowmen: { min: 0, max: 6, step: 1 },
  buildEvery: { min: 2, max: 60, step: 1 },
};

export const PRESETS = {
  calm: { density: 1, speed: 1, wind: 10, windKind: 'steady', maxDepth: 34, gravity: 1 },
  storm: { density: 3.2, speed: 4.5, wind: 130, windKind: 'gusty', maxDepth: 56, gravity: 1 },
  moon: { density: 0.7, speed: 0.4, wind: 0, windKind: 'steady', maxDepth: 40, gravity: 0.2 },
};

/** Speed that shows what a kind of wind does; the slider changes it afterwards. */
export const WIND_SPEEDS = { steady: 10, gusty: 130, drifting: 140, hurricane: 240 };

/** The smaller number of snowmen never exceeds the larger one: the slider that moved wins. */
export function agree(settings, moved) {
  const { minSnowmen, maxSnowmen } = settings;
  if (minSnowmen <= maxSnowmen) return settings;
  return moved === 'minSnowmen' ? { ...settings, maxSnowmen: minSnowmen } : { ...settings, minSnowmen: maxSnowmen };
}

/** Code for another page; settings equal to the defaults are left out. */
export function toCode(settings, defaults) {
  const changed = Object.entries(settings).filter(([name, value]) => value !== defaults[name]);
  const options = changed.length ? `{ ${changed.map(([name, value]) => `${name}: ${typeof value === 'string' ? `'${value}'` : value}`).join(', ')} }` : '';
  return `<script type="module">\n  import { mount } from './snowsill.js';\n  mount(${options});\n</script>`;
}
