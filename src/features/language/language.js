import { recall, remember } from '../../shared/storage.js';
import { STRINGS } from './strings.js';

/** Translates the page: data-i18n is a text, data-i18n-label an accessible name, data-i18n-placeholder a hint in a field. */
export function createLanguage({ select, onChange }) {
  let language;

  const translate = (key) => STRINGS[language][key];

  function choose(next) {
    language = next;
    document.documentElement.lang = next;
    document.title = translate('page_title');
    document.querySelector('meta[name="description"]').content = translate('page_description');
    for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = translate(element.dataset.i18n);
    for (const element of document.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', translate(element.dataset.i18nLabel));
    for (const element of document.querySelectorAll('[data-i18n-placeholder]')) element.placeholder = translate(element.dataset.i18nPlaceholder);
    select.value = next;
    onChange?.();
  }

  const wanted = [recall('language'), ...navigator.languages.map((name) => name.slice(0, 2))];
  choose(wanted.find((name) => Object.hasOwn(STRINGS, name)) ?? 'en');
  select.addEventListener('change', () => {
    remember('language', select.value);
    choose(select.value);
  });

  return {
    translate,
    formatNumber: (value) => value.toLocaleString(language, { maximumFractionDigits: 1 }),
    setListener(listener) {
      onChange = listener;
      listener();
    },
  };
}
