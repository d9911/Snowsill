import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Balls } from './balls.js';
import { Drift, boxBase } from './drift.js';
import { Grains } from './grains.js';
import { Tornado } from './tornado.js';
import { WIND_KINDS, blow, windAt } from './wind.js';

const total = ({ h, step }) => h.reduce((sum, height) => sum + height * step, 0);

function scene() {
  const drift = new Drift({ width: 600, base: boxBase(600, 0), startFill: 0.6, random: () => 0.5 });
  return { drift, ledges: [{ key: 'form', left: 100, top: 400, drift }], grains: new Grains(), balls: new Balls() };
}

test('every kind of wind keeps its direction', () => {
  for (const kind of WIND_KINDS) for (let t = 0; t < 60; t += 0.5) assert.ok(windAt(kind, -100, t) <= 0, kind);
});

test('a light wind leaves the snow, a hurricane takes nearly all of it', () => {
  for (const [kind, wind, least, most] of [['steady', 10, 0.99, 1], ['hurricane', 260, 0, 0.2]]) {
    const world = scene();
    const before = total(world.drift);
    for (let i = 0; i < 480; i += 1) {
      blow(1 / 60, { ...world, kind, wind });
      world.grains.step(1 / 60, world.ledges);
      world.grains.clean(900, 700);
    }
    const left = total(world.drift) / before;
    assert.ok(left >= least && left <= most + 0.001, `${kind}: ${left}`);
  }
});

test('a ground wind moves snow along the ledge without losing it on the way', () => {
  const { drift } = scene();
  const before = total(drift);
  let fallen = 0;
  for (let i = 0; i < 120; i += 1) fallen += drift.creep(1, 0.05);
  assert.ok(fallen > 0);
  assert.ok(Math.abs(before - total(drift) - fallen) < 1);
});

test('a tornado takes everything on its way', () => {
  const world = scene();
  const { balls, drift, ledges, grains } = world;
  const body = balls.add({ x: 300, y: 370, r: 20 });
  for (let i = 0; i < 30; i += 1) balls.step(1 / 60, ledges);
  balls.add({ x: 300, y: 325, r: 13 });
  for (let i = 0; i < 60; i += 1) balls.step(1 / 60, ledges);
  assert.ok(body.up);
  const tornado = new Tornado({ width: 900, height: 700, direction: 1 });
  const before = total(drift);
  for (let i = 0; i < 1200 && !tornado.isOver; i += 1) {
    tornado.step(1 / 60, world);
    balls.step(1 / 60, ledges);
    grains.step(1 / 60, ledges);
    grains.clean(900, 700);
    balls.clean(900, 700);
  }
  assert.ok(tornado.isOver);
  assert.equal(balls.list.length, 0);
  assert.ok(total(drift) < before * 0.12, `${total(drift) / before}`);
});
