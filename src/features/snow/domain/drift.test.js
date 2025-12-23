import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Drift, boxBase } from './drift.js';

const total = ({ h, step }) => h.reduce((sum, height) => sum + height * step, 0);
const box = (options) => new Drift({ width: 300, base: boxBase(300, 0), random: () => 0.5, ...options });

test('falling snow stops at the limit of the ledge', () => {
  const drift = box({ startFill: 0 });
  for (let i = 0; i < 5000; i += 1) drift.land((i * 37) % 300, 2);
  assert.ok(drift.fill() > 0.9);
  drift.h.forEach((height, i) => assert.ok(height <= drift.cap[i] + 1e-3));
});

test('settling and pushing in the middle keep the amount of snow', () => {
  const drift = box({ startFill: 0.6 });
  const before = total(drift);
  drift.plough(150, 20);
  for (let i = 0; i < 50; i += 1) drift.settle();
  assert.ok(Math.abs(total(drift) - before) < 0.1);
});

test('snow pushed over the edge falls off', () => {
  const drift = box({ startFill: 0.8 });
  const before = total(drift);
  const fallen = drift.plough(292, 30);
  assert.ok(fallen > 0);
  assert.ok(Math.abs(before - total(drift) - fallen) < 0.1);
});

test('snow does not lie in the gap between letters', () => {
  const base = new Float32Array(60).fill(10).fill(NaN, 25, 35);
  const drift = new Drift({ width: 118, base, step: 2, joined: false, startFill: 1 });
  drift.land(60, 3);
  drift.settle();
  assert.ok(Number.isNaN(drift.topAt(60)));
  assert.equal(drift.h[30], 0);
  assert.ok(drift.h[12] > 0);
});
