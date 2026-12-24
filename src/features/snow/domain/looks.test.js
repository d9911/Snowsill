import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomLook, randomPattern } from './looks.js';

test('snowmen differ, and the hat never repeats the colour of the scarf', () => {
  const looks = Array.from({ length: 60 }, () => randomLook());
  assert.ok(new Set(looks.map((look) => JSON.stringify(look))).size > 55);
  for (const { scarf, hatColor, nose } of looks) {
    assert.notEqual(scarf, hatColor);
    assert.ok(nose >= 0.75 && nose <= 1.5);
  }
});

test('patterns of snowballs stay inside the ball', () => {
  const kinds = new Set();
  for (let i = 0; i < 300; i += 1) {
    const { kind, spots } = randomPattern();
    kinds.add(kind);
    for (const { far, size } of spots) assert.ok(far <= 0.76 && size <= 1);
  }
  assert.ok(kinds.size >= 7);
});
