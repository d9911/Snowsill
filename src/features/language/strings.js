/** Languages of the page in the order of the menu. Every one has a file in locales/. */
export const LANGUAGES = ['en', 'es', 'pt', 'fr', 'it', 'de', 'pl', 'uk', 'ru', 'ja'];

/** Loads the texts of one language, so that the page does not carry all ten. */
export async function loadTexts(language) {
  const { default: texts } = await import(`./locales/${language}.js`);
  return texts;
}
