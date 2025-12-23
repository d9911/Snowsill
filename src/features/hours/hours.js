import { recall, remember } from '../../shared/storage.js';
import { HOURS, hourFor } from './palettes.js';

/** Switch of the hour: it recolours the page and tells the others through onChange. */
export function createHours({ root, onChange }) {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const saved = recall('hour');
  const first = HOURS[saved] ? saved : hourFor(new Date().getHours(), system.matches);

  function choose(hour) {
    const { page, isLight } = HOURS[hour];
    const { style } = document.documentElement;
    for (const [name, value] of Object.entries(page)) style.setProperty(`--${name}`, value);
    style.colorScheme = isLight ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]').content = page.ground;
    onChange(HOURS[hour]);
  }

  root.querySelector(`[value="${first}"]`).checked = true;
  root.addEventListener('change', ({ target }) => {
    remember('hour', target.value);
    choose(target.value);
  });
  choose(first);
}
