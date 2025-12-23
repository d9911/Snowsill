import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Builder } from './builder.js';

const rules = { fill: 1, min: 2, max: 4, every: 20 };

/** Runs the builder second by second and returns the number of snowmen. */
function run(builder, seconds, options, count = 0) {
  let built = count;
  for (let i = 0; i < seconds; i += 1) if (builder.isTime(1, { ...options, count: built })) built += 1;
  return built;
}

test('the minimum appears quickly, the rest in turn, and never more than the maximum', () => {
  const builder = new Builder();
  assert.equal(run(builder, 10, rules), 2);
  assert.equal(run(builder, 15, rules, 2), 3);
  assert.equal(run(builder, 500, rules, 3), 4);
});

test('nothing is built without snow or with a zero maximum', () => {
  assert.equal(run(new Builder(), 100, { ...rules, fill: 0.1 }), 0);
  assert.equal(run(new Builder(), 100, { ...rules, min: 0, max: 0 }), 0);
});

test('a lost snowman comes back after a pause', () => {
  const builder = new Builder();
  run(builder, 10, rules);
  assert.equal(run(builder, 5, rules, 1), 1);
  assert.equal(run(builder, 10, rules, 1), 2);
});
