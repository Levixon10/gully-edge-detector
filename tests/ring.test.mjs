import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SampleRing } from '../js/audio/ring.js';

test('ring keeps the latest samples across wrap-around', () => {
  const r = new SampleRing(10);
  for (let k = 0; k < 7; k++) r.push(Float32Array.from([3 * k, 3 * k + 1, 3 * k + 2]));
  assert.equal(r.written, 21);
  assert.equal(r.oldest, 11);
  const { samples, from } = r.latest(5);
  assert.equal(from, 16);
  assert.deepEqual(Array.from(samples), [16, 17, 18, 19, 20]);
});

test('read clamps to held range; oversize chunk keeps its tail', () => {
  const r = new SampleRing(4);
  r.push(Float32Array.from([1, 2, 3, 4, 5, 6]));
  assert.deepEqual(Array.from(r.read(0, 100).samples), [3, 4, 5, 6]);
});
