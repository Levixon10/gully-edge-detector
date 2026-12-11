import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyRules, topClass } from '../js/classify/rules.js';

// Hand-made feature vectors for the textbook cases.
const base = { snrDb: 30, attackMs: 0.4, decayMs: 2.5, durMs: 2.5, centroidHz: 6000, highRatio: 0.85, lowRatio: 0.02,
  bodyLowRatio: 0.05, lowRiseDb: 1, hfRiseDb: 30, flatness: 0.4, harmonicity: 0.15, preHarmonicity: 0.1, sustain: 0.01 };

test('probabilities sum to one', () => {
  const p = classifyRules(base);
  assert.ok(Math.abs(Object.values(p).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('textbook nick is an edge', () => assert.equal(topClass(classifyRules(base)), 'edge'));

test('a new periodic sound is a voice', () => {
  assert.equal(topClass(classifyRules({ ...base, harmonicity: 0.95, preHarmonicity: 0.1, sustain: 0.4, flatness: 0.02, centroidHz: 1000, highRatio: 0.05 })), 'voice');
});

test('a nick riding on an ongoing voice is still an edge', () => {
  assert.equal(topClass(classifyRules({ ...base, harmonicity: 0.95, preHarmonicity: 0.95 })), 'edge');
});

test('a whistle (peaky) is not an edge', () => {
  assert.notEqual(topClass(classifyRules({ ...base, flatness: 0.01, durMs: 30, sustain: 0.4 })), 'edge');
});

test('heavy low-band jump is a thud', () => {
  assert.equal(topClass(classifyRules({ ...base, lowRiseDb: 35, bodyLowRatio: 0.7, centroidHz: 2200, highRatio: 0.2 })), 'thud');
});

test('no fresh high-frequency energy is not an edge', () => {
  assert.notEqual(topClass(classifyRules({ ...base, hfRiseDb: 1 })), 'edge');
});
