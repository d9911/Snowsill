import { createDemoWindow } from '../features/demo-window/demo-window.js';
import { createDesignPrompt } from '../features/design-prompt/design-prompt.js';
import { createHours } from '../features/hours/hours.js';
import { createLanguage } from '../features/language/language.js';
import { DEFAULTS, mount } from '../features/snow/snowsill.js';
import { createWeather } from '../features/weather/weather.js';
import { createWindowPane } from '../features/window-pane/window-pane.js';
import { createWord } from '../features/word/word.js';
import { projectYears } from '../shared/project-years.js';
import { createScrollbar } from '../shared/scrollbar.js';

const find = (selector) => document.querySelector(selector);

const language = await createLanguage({ root: find('.language') });
const { translate, formatNumber } = language;
const pane = createWindowPane(find('.window-pane'));
createHours({ root: find('.hours'), onChange: (hour) => pane.recolor(hour) });
const snow = mount();

const word = createWord({
  word: find('.word'),
  field: find('#word-field'),
  form: find('.word-form'),
  onChange: () => snow.refresh(),
  onEmpty: () => snow.shake(),
});
const weather = createWeather({
  root: find('.weather'),
  defaults: DEFAULTS,
  translate,
  formatNumber,
  onChange: (settings) => snow.set(settings),
});
language.setListener(() => {
  word.setFallback(translate('word'));
  weather.show();
});

find('[data-shake]').addEventListener('click', () => snow.shake());
for (const button of document.querySelectorAll('[data-tornado]')) button.addEventListener('click', () => snow.tornado());
find('[data-build]').addEventListener('click', () => snow.build());
createDemoWindow({ dialog: find('.demo-window'), opener: find('[data-open-window]'), onToggle: () => snow.refresh() });
createDesignPrompt({ translate });
createScrollbar();
find('[data-years]').textContent = projectYears();
pane.open();
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-ready')));
