import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { LANGUAGES, loadTexts } from './strings.js';

const page = readFileSync('index.html', 'utf8');

test('every language has the same texts, and none is empty', async () => {
  const keys = Object.keys(await loadTexts('en')).sort();
  for (const language of LANGUAGES) {
    const texts = await loadTexts(language);
    assert.deepEqual(Object.keys(texts).sort(), keys, language);
    for (const [key, text] of Object.entries(texts)) assert.ok(text.trim(), `${language}: ${key}`);
    assert.ok([...texts.word].length <= 14, `${language}: the giant word is too long`);
  }
});

test('the menu, the files and the list name the same languages', () => {
  const menu = [...page.matchAll(/role="menuitemradio"[^>]*value="(\w+)"/g)].map(([, language]) => language);
  assert.deepEqual(menu, LANGUAGES);
  assert.deepEqual(readdirSync('src/features/language/locales').map((name) => name.slice(0, 2)).sort(), [...LANGUAGES].sort());
});

test('every text of the page has a translation', async () => {
  const texts = await loadTexts('en');
  for (const [, key] of page.matchAll(/data-i18n(?:-\w+)?="(\w+)"/g)) assert.ok(texts[key], key);
});
