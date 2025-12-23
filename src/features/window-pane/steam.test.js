import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Steam } from './steam.js';

test('a stroke clears the glass on its way and nowhere else', () => {
  const steam = new Steam(100, 50);
  steam.wipe(0.2, 0.5, 0.8, 0.5, 0.1, 2);
  const at = (x, y) => steam.clear[Math.floor(y * 50) * 100 + Math.floor(x * 100)];
  for (const x of [0.2, 0.35, 0.5, 0.65, 0.8]) assert.ok(at(x, 0.5) > 0.9, `x ${x}`);
  assert.equal(at(0.5, 0.9), 0);
});

test('the glass mists over', () => {
  const steam = new Steam(10, 10);
  steam.wipe(0.5, 0.5, 0.5, 0.5, 0.5, 1);
  steam.fade(100);
  assert.ok(steam.clear.every((value) => value < 0.01));
});
