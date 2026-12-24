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

test('a pile slides into a pyramid with the same slopes, whatever its size', () => {
  for (const area of [900, 3600]) {
    const drift = new Drift({ width: 600, base: boxBase(600, 0), startFill: 0, maxDepth: 60, random: () => 0.5 });
    drift.heap(300, area, 1, 12);
    for (let i = 0; i < 180; i += 1) drift.settle(1 / 60);
    assert.ok(Math.abs(total(drift) - area) < 1);
    for (let i = 1; i < drift.count; i += 1) assert.ok(Math.abs(drift.h[i] - drift.h[i - 1]) / drift.step < 0.75);
    const height = Math.max(...drift.h);
    const width = drift.h.filter((h) => h > 0.5).length * drift.step;
    assert.ok(width / height > 2.6 && width / height < 7, `${area}: ${width} by ${height}`);
  }
});

test('cutting leaves the snow below the level', () => {
  const drift = box({ startFill: 1 });
  const before = total(drift);
  const area = drift.cut(100, 160, -8);
  assert.ok(area > 0);
  assert.ok(Math.abs(before - total(drift) - area) < 0.1);
  assert.ok(Math.abs(drift.h[drift.index(130)] - 8) < 0.01);
});

test('a heap pushed past the end does not disappear', () => {
  const drift = box({ startFill: 0 });
  const rest = drift.heap(290, 400, 1, 30);
  assert.ok(rest > 0);
  assert.ok(Math.abs(total(drift) + rest - 400) < 0.1);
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

test('a new width keeps the hills and the amount of snow', () => {
  const old = box({ startFill: 0.7, random: () => 0.3 });
  const next = new Drift({ width: 420, base: boxBase(420, 0), phase: old.phase });
  next.inherit(old);
  assert.equal(next.phase, old.phase);
  assert.ok(Math.abs(next.fill() - old.fill()) < 0.05);
});
