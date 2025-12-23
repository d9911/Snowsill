import { PRESETS, SLIDERS, agree, toCode } from './presets.js';

const RESULT_VISIBLE_MS = 3000;

/** Sliders that change the snow at once, and the code with the same settings. */
export function createWeather({ root, defaults, translate, formatNumber, onChange }) {
  const code = root.querySelector('[data-code]');
  const status = root.querySelector('[data-code-status]');
  const sliders = Object.fromEntries(Object.keys(SLIDERS).map((name) => [name, root.querySelector(`[name="${name}"]`)]));
  const autoBuild = root.querySelector('[name="autoBuild"]');
  let hideTimer;

  const read = () => ({ ...Object.fromEntries(Object.entries(sliders).map(([name, { valueAsNumber }]) => [name, valueAsNumber])), autoBuild: autoBuild.checked });

  function write(settings) {
    for (const [name, value] of Object.entries(settings)) if (sliders[name]) sliders[name].value = value;
  }

  function show() {
    for (const { nextElementSibling, valueAsNumber } of Object.values(sliders)) nextElementSibling.textContent = formatNumber(valueAsNumber);
    const settings = read();
    code.textContent = toCode(settings, defaults);
    for (const name of ['minSnowmen', 'maxSnowmen', 'buildEvery']) sliders[name].disabled = !settings.autoBuild;
    for (const button of root.querySelectorAll('[data-preset]')) {
      const preset = Object.entries(PRESETS[button.dataset.preset]);
      button.setAttribute('aria-pressed', String(preset.every(([name, value]) => settings[name] === value)));
    }
  }

  for (const [name, slider] of Object.entries(sliders)) Object.assign(slider, SLIDERS[name], { value: defaults[name] });
  autoBuild.checked = defaults.autoBuild;
  root.addEventListener('input', ({ target }) => {
    write(agree(read(), target.name));
    show();
    onChange(read());
  });
  root.addEventListener('submit', (event) => event.preventDefault());
  root.addEventListener('click', async ({ target }) => {
    const preset = PRESETS[target.closest('[data-preset]')?.dataset.preset];
    if (preset) {
      write(preset);
      show();
      onChange(preset);
    }
    if (target.closest('[data-copy-code]')) {
      let key = 'code_copied';
      try {
        await navigator.clipboard.writeText(code.textContent);
      } catch (error) {
        console.error(error);
        key = 'code_copy_failed';
      }
      status.textContent = translate(key);
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { status.textContent = ''; }, RESULT_VISIBLE_MS);
    }
  });
  show();

  return { show };
}
