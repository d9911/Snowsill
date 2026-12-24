import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../snow/snowsill.js';
import { PRESETS, SLIDERS, agree, toCode } from './presets.js';

test('the code names only the changed settings', () => {
  assert.match(toCode(PRESETS.calm, DEFAULTS), /mount\(\);/);
  assert.match(toCode({ ...PRESETS.calm, wind: -40 }, DEFAULTS), /mount\(\{ wind: -40 \}\);/);
});

test('every preset fits the sliders', () => {
  for (const preset of Object.values(PRESETS)) {
    for (const [name, value] of Object.entries(preset)) if (SLIDERS[name]) assert.ok(value >= SLIDERS[name].min && value <= SLIDERS[name].max, name);
  }
});

test('the smallest number of snowmen does not exceed the largest', () => {
  assert.deepEqual(agree({ minSnowmen: 5, maxSnowmen: 3 }, 'minSnowmen'), { minSnowmen: 5, maxSnowmen: 5 });
  assert.deepEqual(agree({ minSnowmen: 5, maxSnowmen: 3 }, 'maxSnowmen'), { minSnowmen: 3, maxSnowmen: 3 });
});
