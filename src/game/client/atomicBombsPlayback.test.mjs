import test from 'node:test';
import assert from 'node:assert/strict';

import {
  VISUAL_PLAYBACK_RATES,
  createVisualPlaybackState,
  reduceVisualPlayback,
} from './atomicBombsPlayback.js';

const reduce = (state, type, fields = {}) =>
  reduceVisualPlayback(state, { type, ...fields });

test('creates immutable playback state with safe defaults', () => {
  const state = createVisualPlaybackState(24_000);
  assert.equal(state.timeMs, 0);
  assert.equal(state.playing, false);
  assert.equal(state.rate, 1);
  assert.equal(state.loop, false);
  assert.equal(state.cinema, false);
  assert.ok(Object.isFrozen(state));
});

test('play, pause and replay control deterministic scene time', () => {
  let state = createVisualPlaybackState(10_000);
  state = reduce(state, 'play');
  state = reduce(state, 'tick', { deltaMs: 1_250 });
  assert.equal(state.timeMs, 1_250);
  state = reduce(state, 'pause');
  assert.equal(reduce(state, 'tick', { deltaMs: 900 }).timeMs, 1_250);
  state = reduce(state, 'replay');
  assert.equal(state.timeMs, 0);
  assert.equal(state.playing, true);
});

test('seek clamps to scene bounds and remains independent of frame history', () => {
  const initial = createVisualPlaybackState(5_000);
  const sought = reduce(initial, 'seek', { timeMs: 3_250 });
  const detour = reduce(reduce(initial, 'seek', { timeMs: 900 }), 'seek', { timeMs: 3_250 });
  assert.equal(reduce(initial, 'seek', { timeMs: -1 }).timeMs, 0);
  assert.equal(reduce(initial, 'seek', { timeMs: 9_000 }).timeMs, 5_000);
  assert.deepEqual(detour, sought);
});

test('supports fixed review rates and reverse playback', () => {
  assert.deepEqual(VISUAL_PLAYBACK_RATES, [-4, -2, -1, -0.5, 0.5, 1, 2, 4]);
  let state = createVisualPlaybackState(8_000, { timeMs: 4_000, rate: -2, playing: true });
  state = reduce(state, 'tick', { deltaMs: 500 });
  assert.equal(state.timeMs, 3_000);
  state = reduce(state, 'tick', { deltaMs: 2_000 });
  assert.equal(state.timeMs, 0);
  assert.equal(state.playing, false);
  state = reduce(state, 'play');
  assert.equal(state.timeMs, 8_000);
  assert.equal(state.playing, true);
});

test('loop wraps forward and reverse without accumulating overflow', () => {
  let state = createVisualPlaybackState(1_000, { timeMs: 900, playing: true, loop: true });
  state = reduce(state, 'tick', { deltaMs: 250 });
  assert.equal(state.timeMs, 150);
  state = reduce(state, 'setRate', { rate: -1 });
  state = reduce(state, 'tick', { deltaMs: 200 });
  assert.equal(state.timeMs, 950);
});

test('end of a non-looping forward playback stops exactly at duration', () => {
  let state = createVisualPlaybackState(1_000, { timeMs: 900, playing: true });
  state = reduce(state, 'tick', { deltaMs: 200 });
  assert.equal(state.timeMs, 1_000);
  assert.equal(state.playing, false);
  state = reduce(state, 'play');
  assert.equal(state.timeMs, 0);
  assert.equal(state.playing, true);
});

test('loop and cinema modes are explicit independent state flags', () => {
  let state = createVisualPlaybackState(2_000);
  state = reduce(state, 'setLoop', { enabled: true });
  state = reduce(state, 'setCinema', { enabled: true });
  assert.equal(state.loop, true);
  assert.equal(state.cinema, true);
  state = reduce(state, 'setCinema', { enabled: false });
  assert.equal(state.loop, true);
  assert.equal(state.cinema, false);
});

test('rejects invalid durations, rates, deltas and unknown action fields', () => {
  assert.throws(() => createVisualPlaybackState(0), /durationMs/);
  assert.throws(() => createVisualPlaybackState(1_000, { rate: 0 }), /playback rate/);
  assert.throws(() => reduce(createVisualPlaybackState(1_000), 'tick', { deltaMs: -1 }), /deltaMs/);
  assert.throws(() => reduce(createVisualPlaybackState(1_000), 'seek', { timeMs: NaN }), /finite/);
  assert.throws(() => reduce(createVisualPlaybackState(1_000), 'play', { unexpected: true }), /unsupported fields/);
  assert.throws(() => reduce(createVisualPlaybackState(1_000), 'setCinema', { enabled: 1 }), /boolean/);
});
