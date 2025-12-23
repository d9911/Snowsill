import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { STRINGS } from './strings.js';

test('every language has the same texts', () => {
  const keys = Object.keys(STRINGS.en).sort();
  for (const [language, texts] of Object.entries(STRINGS)) assert.deepEqual(Object.keys(texts).sort(), keys, language);
});

test('every text of the page has a translation', () => {
  const page = readFileSync('index.html', 'utf8');
  for (const [, key] of page.matchAll(/data-i18n(?:-\w+)?="(\w+)"/g)) assert.ok(STRINGS.en[key], key);
});
