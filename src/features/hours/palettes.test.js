import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOURS, hourFor } from './palettes.js';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test('texts are readable at every hour', () => {
  for (const [hour, { page }] of Object.entries(HOURS)) {
    for (const back of ['ground', 'sheet']) {
      for (const text of ['ink', 'dim', 'accent']) assert.ok(contrast(page[text], page[back]) >= 4.5, `${hour}: ${text} on ${back}`);
      assert.ok(contrast(page.line, page[back]) >= 3, `${hour}: line on ${back}`);
    }
    assert.ok(contrast(page['on-accent'], page.accent) >= 4.5, `${hour}: on-accent`);
  }
});

test('the first hour follows the system theme', () => {
  for (let clock = 0; clock < 24; clock += 1) {
    assert.equal(HOURS[hourFor(clock, true)].isLight, false);
    assert.equal(HOURS[hourFor(clock, false)].isLight, true);
  }
});
