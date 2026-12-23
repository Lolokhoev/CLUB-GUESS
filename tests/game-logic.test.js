import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, getDailyKey, getModeTarget, hashSeed, nearestLane, wrapLane } from '../src/game-logic.js';

test('wrapLane keeps lane indices in the 0..3 range', () => {
  assert.equal(wrapLane(0), 0);
  assert.equal(wrapLane(4), 0);
  assert.equal(wrapLane(-1), 3);
  assert.equal(wrapLane(9), 1);
});

test('nearestLane maps quarter-turn angles to the four tunnel faces', () => {
  assert.equal(nearestLane(0), 0);
  assert.equal(nearestLane(Math.PI / 2), 1);
  assert.equal(nearestLane(Math.PI), 2);
  assert.equal(nearestLane(Math.PI * 1.5), 3);
});

test('seeded random generators reproduce the same sequence', () => {
  const first = createRng(12345);
  const second = createRng(12345);
  assert.deepEqual(Array.from({ length: 8 }, first), Array.from({ length: 8 }, second));
});

test('different daily identifiers create different seeds', () => {
  assert.notEqual(hashSeed('2026-12-23'), hashSeed('2026-12-24'));
});

test('mode targets match their rules', () => {
  assert.equal(getModeTarget('levels'), 8);
  assert.equal(getModeTarget('daily'), 12);
  assert.equal(getModeTarget('sprint'), 45);
  assert.equal(getModeTarget('survival'), Infinity);
});

test('daily key uses local calendar date in YYYY-MM-DD format', () => {
  const date = new Date(2026, 11, 23, 12, 0, 0);
  assert.equal(getDailyKey(date), '2026-12-23');
});
