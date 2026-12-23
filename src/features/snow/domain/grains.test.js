import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Drift, boxBase } from './drift.js';
import { Grains } from './grains.js';

const total = ({ h, step }) => h.reduce((sum, height) => sum + height * step, 0);

test('grains fall and the drift gets the same amount of snow', () => {
  const drift = new Drift({ width: 600, base: boxBase(600, 0), startFill: 0.2, random: () => 0.5 });
  const ledges = [{ key: 'form', left: 0, top: 400, drift }];
  const grains = new Grains();
  const before = total(drift);
  grains.spray({ x: 300, y: 300, area: 900, speed: 150 });
  for (let i = 0; i < 180; i += 1) grains.step(1 / 60, ledges);
  assert.equal(grains.list.length, 0);
  assert.ok(Math.abs(total(drift) - before - 900) < 5);
});

test('grains near the hand stick to the ball', () => {
  const grains = new Grains();
  const ball = { x: 100, y: 100, r: 6 };
  let stuck = 0;
  grains.spray({ x: 125, y: 115, area: 300, speed: 40 });
  for (let i = 0; i < 90; i += 1) grains.step(1 / 60, [], { ball, onStick: ({ area }) => { stuck += area; } });
  assert.ok(stuck > 200, `stuck ${stuck}`);
});

test('shaken snow falls past its own ledge onto the next one', () => {
  const make = (key, top) => ({ key, left: 0, top, drift: new Drift({ width: 300, base: boxBase(300, 0), startFill: 0, random: () => 0.5 }) });
  const [upper, lower] = [make('upper', 100), make('lower', 300)];
  const grains = new Grains();
  grains.spray({ x: 150, y: 95, area: 400, speed: 30, skip: 'upper' });
  for (let i = 0; i < 120; i += 1) grains.step(1 / 60, [upper, lower]);
  assert.equal(total(upper.drift), 0);
  assert.ok(total(lower.drift) > 350);
});
