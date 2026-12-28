import test from 'node:test';
import assert from 'node:assert/strict';
import { createCinemaShotSequence } from './cinema-shot-sequence.js';

const shots = [
  { at: 0, mode: 'overview', transitionSeconds: 0 },
  { at: 8, mode: 'cinematic', transitionSeconds: 2 },
  { at: 20, mode: 'free', transitionSeconds: 1 },
];

test('maps playback time to stable observer shot selections', () => {
  const sequence = createCinemaShotSequence({ shots });
  assert.equal(sequence.sample(0).mode, 'overview');
  assert.equal(sequence.sample(7.99).shotIndex, 0);
  assert.equal(sequence.sample(8).mode, 'cinematic');
  assert.equal(sequence.sample(21).mode, 'free');
});

test('exposes the selected shot transition duration to the camera binding', () => {
  const sequence = createCinemaShotSequence({ shots });
  assert.equal(sequence.sample(0).transitionSeconds, 0);
  assert.equal(sequence.sample(8).transitionSeconds, 2);
  assert.equal(sequence.samplePlayback({ time: 20 }).transitionSeconds, 1);
});

test('returns deterministic smooth transition progress at fixed simulation times', () => {
  const sequence = createCinemaShotSequence({ shots });
  assert.equal(sequence.sample(8).progress, 0);
  assert.equal(sequence.sample(9).progress, 0.5);
  assert.equal(sequence.sample(10).progress, 1);
  assert.equal(sequence.sample(10).complete, true);
});

test('supports seeking backwards and samples the playback snapshot directly', () => {
  const sequence = createCinemaShotSequence({ shots });
  const later = sequence.samplePlayback({ time: 20.5 });
  const earlier = sequence.samplePlayback({ time: 9 });
  assert.equal(later.mode, 'free');
  assert.equal(earlier.mode, 'cinematic');
  assert.equal(earlier.progress, 0.5);
  assert.equal(sequence.sample(7).mode, 'overview');
});

test('returns an explicit pre-roll state before the first shot', () => {
  const sequence = createCinemaShotSequence({ shots });
  assert.deepEqual(sequence.sample(0 - 0), sequence.sample(0));
  const delayed = createCinemaShotSequence({
    shots: [{ at: 2, mode: 'overview', transitionSeconds: 0 }],
  });
  assert.equal(delayed.sample(1).mode, null);
  assert.equal(delayed.sample(1).transitionSeconds, null);
  assert.equal(delayed.sample(2).mode, 'overview');
});

test('rejects malformed, unordered or unsupported shot definitions', () => {
  assert.throws(() => createCinemaShotSequence({ shots: [] }), /between 1 and/);
  assert.throws(() => createCinemaShotSequence({ shots: [{ at: -1, mode: 'free', transitionSeconds: 0 }] }), /non-negative/);
  assert.throws(() => createCinemaShotSequence({ shots: [
    { at: 2, mode: 'free', transitionSeconds: 0 },
    { at: 2, mode: 'overview', transitionSeconds: 0 },
  ] }), /strictly increasing/);
  assert.throws(() => createCinemaShotSequence({ shots: [
    { at: 0, mode: 'target', transitionSeconds: 0 },
  ] }), /Unsupported observer mode/);
  assert.throws(() => createCinemaShotSequence({ shots: [
    { at: 0, mode: 'free', transitionSeconds: 31 },
  ] }), /between 0 and 30/);
  const sequence = createCinemaShotSequence({ shots });
  assert.throws(() => sequence.samplePlayback({ time: Number.NaN }), /non-negative finite time/);
});
