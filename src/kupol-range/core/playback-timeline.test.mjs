import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYBACK_RATES,
  PLAYBACK_TIMELINE_SCHEMA,
  createPlaybackTimeline,
} from './playback-timeline.js';

test('starts paused at a bounded time and exposes an immutable snapshot', () => {
  const timeline = createPlaybackTimeline({ duration: 12, time: 3 });
  const state = timeline.snapshot();
  assert.equal(state.time, 3);
  assert.equal(state.paused, true);
  assert.equal(Object.isFrozen(state), true);
});

test('advances deterministically at the selected rate and pauses at the end', () => {
  const timeline = createPlaybackTimeline({ duration: 10, paused: false, rate: 2 });
  assert.equal(timeline.advance(1).time, 2);
  const end = timeline.advance(9);
  assert.equal(end.time, 10);
  assert.equal(end.paused, true);
  assert.equal(timeline.advance(1).time, 10);
});

test('pause, resume, toggle, rate changes and seek are bounded', () => {
  const timeline = createPlaybackTimeline({ duration: 20, paused: false });
  timeline.advance(4);
  timeline.pause();
  assert.equal(timeline.advance(3).time, 4);
  timeline.setRate(0.5);
  timeline.play();
  assert.equal(timeline.advance(4).time, 6);
  assert.equal(timeline.seek(-5).time, 0);
  assert.equal(timeline.seek(99).time, 20);
  assert.equal(timeline.snapshot().paused, true);
  assert.equal(timeline.toggle().time, 0);
});

test('snapshots restore a replay position and reject incompatible contracts', () => {
  const source = createPlaybackTimeline({ duration: 30, time: 8, rate: 4, paused: false });
  const saved = source.snapshot();
  const target = createPlaybackTimeline({ duration: 30 });
  assert.deepEqual(target.restore(saved), saved);
  assert.equal(target.advance(0.5).time, 10);
  assert.equal(saved.schemaVersion, PLAYBACK_TIMELINE_SCHEMA);
  assert.deepEqual(PLAYBACK_RATES, [0.25, 0.5, 1, 2, 4]);
  assert.throws(() => target.restore({ ...saved, schemaVersion: 99 }), /schema/);
  assert.throws(() => target.restore({ ...saved, duration: 31 }), /duration/);
  assert.throws(() => target.restore({ ...saved, extra: true }), /unknown fields/);
});

test('rejects invalid duration, rate, delta and snapshot values', () => {
  assert.throws(() => createPlaybackTimeline({ duration: 0 }), /greater than zero/);
  assert.throws(() => createPlaybackTimeline({ duration: 5, rate: 3 }), /Unsupported playback rate/);
  const timeline = createPlaybackTimeline({ duration: 5, paused: false });
  assert.throws(() => timeline.advance(-1), /cannot be negative/);
  assert.throws(() => timeline.seek(Number.NaN), /must be finite/);
  assert.throws(() => timeline.restore(null), /must be an object/);
});
