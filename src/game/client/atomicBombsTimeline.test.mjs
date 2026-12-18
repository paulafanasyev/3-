import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_VISUAL_TIMELINE,
  MAX_VISUAL_TIMELINE_MS,
  createVisualTimeline,
  sampleVisualTimeline,
} from './atomicBombsTimeline.js';

test('default educational timeline exposes only normalized visual channels', () => {
  const state = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 1_300);
  assert.equal(state.id, 'atomic-bombs-visual-demo-v1');
  assert.deepEqual(
    Object.keys(state.channels).sort(),
    ['cloud', 'debris', 'dust', 'environment', 'fireball', 'flash', 'shockwave'],
  );
  for (const value of Object.values(state.channels)) {
    assert.ok(value >= 0 && value <= 1);
  }
});

test('keyframe sampling clamps at the ends and interpolates between keys', () => {
  const timeline = createVisualTimeline({
    id: 'linear-check',
    durationMs: 1_000,
    tracks: {
      fireball: [
        { timeMs: 100, value: 0.2 },
        { timeMs: 500, value: 0.8 },
      ],
    },
  });

  assert.equal(sampleVisualTimeline(timeline, 0).channels.fireball, 0.2);
  assert.equal(sampleVisualTimeline(timeline, 300).channels.fireball, 0.5);
  assert.equal(sampleVisualTimeline(timeline, 900).channels.fireball, 0.8);
});

test('absolute scene time makes seeking and replay independent of frame order', () => {
  const first = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 5_250);
  sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 12_000);
  sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 0);
  const replayed = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 5_250);

  assert.deepEqual(replayed, first);
});

test('timeline clamps negative and post-duration seeks and marks completion', () => {
  const atStart = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, -100);
  const atEnd = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, 99_000);

  assert.equal(atStart.timeMs, 0);
  assert.equal(atStart.progress, 0);
  assert.equal(atStart.complete, false);
  assert.equal(atEnd.timeMs, DEFAULT_VISUAL_TIMELINE.durationMs);
  assert.equal(atEnd.progress, 1);
  assert.equal(atEnd.complete, true);
});

test('compiled timelines and channel tracks are immutable', () => {
  const input = {
    id: 'immutable-check',
    durationMs: 500,
    tracks: { dust: [{ timeMs: 0, value: 0 }, { timeMs: 500, value: 1 }] },
  };
  const timeline = createVisualTimeline(input);

  assert.ok(Object.isFrozen(timeline));
  assert.ok(Object.isFrozen(timeline.tracks));
  assert.ok(Object.isFrozen(timeline.tracks.dust));
  assert.ok(Object.isFrozen(timeline.tracks.dust[0]));
  assert.equal(input.tracks.dust[1].value, 1);
});

test('rejects weapon or physical parameters outside the visual-only contract', () => {
  assert.throws(() => createVisualTimeline({
    id: 'not-visual-only',
    durationMs: 1000,
    yieldKt: 15,
    tracks: { flash: [{ timeMs: 0, value: 0 }] },
  }), /unsupported fields/);

  assert.throws(() => createVisualTimeline({
    id: 'not-visual-only',
    durationMs: 1000,
    tracks: { flash: [{ timeMs: 0, value: 0, radiusM: 300 }] },
  }), /unsupported fields/);
});

test('rejects non-monotone time, invalid values and unknown channels', () => {
  assert.throws(() => createVisualTimeline({
    id: 'bad-order',
    durationMs: 1000,
    tracks: { dust: [{ timeMs: 500, value: 0.2 }, { timeMs: 400, value: 0.4 }] },
  }), /strictly increasing/);

  assert.throws(() => createVisualTimeline({
    id: 'bad-value',
    durationMs: 1000,
    tracks: { dust: [{ timeMs: 0, value: 1.1 }] },
  }), /in \[0, 1\]/);

  assert.throws(() => createVisualTimeline({
    id: 'bad-channel',
    durationMs: 1000,
    tracks: { temperature: [{ timeMs: 0, value: 0.5 }] },
  }), /Unsupported visual channel/);
});

test('rejects duration, out-of-range keys and non-finite sample times', () => {
  assert.throws(() => createVisualTimeline({
    id: 'too-long',
    durationMs: MAX_VISUAL_TIMELINE_MS + 1,
    tracks: { dust: [{ timeMs: 0, value: 0 }] },
  }), /durationMs/);

  assert.throws(() => createVisualTimeline({
    id: 'key-too-late',
    durationMs: 100,
    tracks: { dust: [{ timeMs: 101, value: 0 }] },
  }), /invalid timeMs/);

  assert.throws(() => sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, Number.NaN), /must be finite/);
});
