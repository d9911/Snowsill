import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Balls } from './balls.js';
import { Drift, boxBase } from './drift.js';

const FRAME = 1 / 60;

function scene(startFill = 0.5) {
  const drift = new Drift({ width: 600, base: boxBase(600, 0), startFill, random: () => 0.5 });
  const ledges = [{ key: 'form', left: 100, top: 400, drift }];
  const balls = new Balls();
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += FRAME) balls.step(FRAME, ledges);
  };
  return { balls, drift, ledges, run };
}

test('a ball falls on the ledge and stays there', () => {
  const { balls, run } = scene();
  const ball = balls.add({ x: 300, y: 300, r: 15 });
  run(2);
  assert.equal(ball.ledge, 'form');
  assert.ok(ball.y > 370 && ball.y < 400);
});

test('a rolling ball takes snow and grows', () => {
  const { balls, drift, run } = scene(0.8);
  const ball = balls.add({ x: 200, y: 380, r: 10 });
  const before = drift.fill();
  ball.vx = 500;
  run(1.5);
  assert.ok(ball.r > 12, `radius ${ball.r}`);
  assert.ok(drift.fill() < before);
});

test('a ball put on another one makes a snowman, and the third one its head', () => {
  const { balls, run } = scene();
  const low = balls.add({ x: 300, y: 370, r: 24 });
  run(0.5);
  const middle = balls.add({ x: 305, y: 320, r: 18 });
  run(1);
  const head = balls.add({ x: 300, y: 285, r: 12 });
  run(1);
  assert.deepEqual(balls.stack(low), [low, middle, head]);
  assert.equal(head.face, 1);
});

test('the hand takes the head off, or the whole snowman by its body', () => {
  const { balls, run } = scene();
  const body = balls.add({ x: 300, y: 370, r: 24 });
  run(0.5);
  const head = balls.add({ x: 300, y: 320, r: 15 });
  run(1);
  balls.grab(body, body.x, body.y);
  balls.move(300, 200);
  run(0.5);
  assert.equal(body.up, head);
  assert.ok(head.y < body.y);
  balls.grab(head, head.x, head.y);
  assert.equal(body.up, null);
});

test('a thrown snowman falls apart, and a very fast ball turns into snow', () => {
  const { balls, drift, run } = scene(0.2);
  const body = balls.add({ x: 300, y: 370, r: 24 });
  run(0.5);
  balls.add({ x: 300, y: 320, r: 15 });
  run(1);
  balls.grab(body, body.x, body.y);
  balls.move(300, 100);
  run(0.5);
  balls.release(0, 300);
  run(2);
  assert.ok(balls.list.every(({ up }) => !up));

  const before = drift.fill();
  const count = balls.list.length;
  balls.add({ x: 520, y: 300, r: 20 }).vy = 2100;
  run(0.5);
  assert.equal(balls.list.length, count);
  assert.ok(drift.fill() > before);
});

test('a ball that rolls off the edge leaves the ledge', () => {
  const { balls, run } = scene(0);
  const ball = balls.add({ x: 660, y: 380, r: 12 });
  ball.vx = 400;
  run(1);
  assert.equal(ball.ledge, null);
  balls.clean(800, 600);
  assert.equal(balls.list.length, 0);
});

test('resting balls follow the ledge and hide with it', () => {
  const { balls, ledges, run } = scene();
  const ball = balls.add({ x: 300, y: 380, r: 12 });
  run(1);
  const { x, y } = ball;
  ledges[0].top -= 50;
  run(FRAME);
  assert.ok(Math.abs(ball.y - (y - 50)) < 1);
  assert.ok(Math.abs(ball.x - x) < 1);
  balls.step(FRAME, []);
  assert.equal(ball.isHidden, true);
});

test('a new snowman grows in deep snow and does not fall through', () => {
  const { balls, drift, run } = scene(1);
  const body = balls.add({ x: 300, y: 400 + drift.topAt(200), r: 0.5, target: 20, ledge: 'form' });
  Object.assign(body, { lx: 200, ly: drift.topAt(200) });
  balls.join(balls.add({ x: 300, y: 380, r: 0.3, target: 14 }), body);
  run(4);
  assert.equal(body.ledge, 'form');
  assert.equal(body.r, 20);
  assert.equal(body.up.face, 1);
});

test('the hand rolls a big ball out of deep snow', () => {
  const { balls, run } = scene(1);
  const ball = balls.add({ x: 150, y: 385, r: 8 });
  balls.grab(ball, 150, 385);
  for (let x = 150; x < 500; x += 4) {
    balls.move(x, 380);
    run(FRAME / 2);
  }
  balls.release();
  run(1);
  assert.equal(ball.ledge, 'form');
  assert.ok(ball.r > 25, `radius ${ball.r}`);
});
