import { recall, remember } from '../../shared/storage.js';
import { createMenu } from './menu.js';
import { LANGUAGES, loadTexts } from './strings.js';

/** Translates the page: data-i18n is a text, data-i18n-label an accessible name, data-i18n-placeholder a hint in a field. */
export async function createLanguage({ root }) {
  let language;
  let texts;
  let wanted;
  let onChange = () => {};
  const menu = createMenu({ root, onChoose: (next) => choose(next).then((isDone) => isDone && remember('language', next)) });

  const translate = (key) => texts[key];

  async function choose(next) {
    wanted = next;
    let loaded;
    try {
      loaded = await loadTexts(next);
    } catch (error) {
      console.error(error); // the page keeps the language it has
      return false;
    }
    if (wanted !== next) return false; // another language was chosen while this one was loading
    texts = loaded;
    language = next;
    document.documentElement.lang = next;
    document.title = translate('page_title');
    document.querySelector('meta[name="description"]').content = translate('page_description');
    for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = translate(element.dataset.i18n);
    for (const element of document.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', translate(element.dataset.i18nLabel));
    for (const element of document.querySelectorAll('[data-i18n-placeholder]')) element.placeholder = translate(element.dataset.i18nPlaceholder);
    menu.select(next);
    onChange();
    return true;
  }

  const first = [recall('language'), ...navigator.languages.map((name) => name.slice(0, 2))].find((name) => LANGUAGES.includes(name)) ?? 'en';
  if (!(await choose(first)) && first !== 'en') await choose('en');

  return {
    translate,
    formatNumber: (value) => value.toLocaleString(language, { maximumFractionDigits: 1 }),
    setListener(listener) {
      onChange = listener;
      listener();
    },
  };
}
