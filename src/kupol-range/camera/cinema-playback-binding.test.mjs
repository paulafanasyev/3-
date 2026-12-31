import test from 'node:test';
import assert from 'node:assert/strict';
import { createCinemaShotSequence } from './cinema-shot-sequence.js';
import { createCinemaPlaybackBinding } from './cinema-playback-binding.js';
import { createPlaybackTimeline } from '../core/playback-timeline.js';

const shots = [
  { at: 0, mode: 'overview', transitionSeconds: 0 },
  { at: 8, mode: 'cinematic', transitionSeconds: 2 },
  { at: 20, mode: 'free', transitionSeconds: 1 },
];

function cameraController() {
  const calls = [];
  return {
    calls,
    setMode(mode, options) {
      calls.push({ mode, ...options });
      return mode;
    },
    cancelTransition() {
      calls.push({ type: 'cancelTransition' });
    },
  };
}

test('sync connects playback snapshots to the Cesium observer controller', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: controller,
  });
  const timeline = createPlaybackTimeline({ duration: 30, paused: false });

  const first = binding.advance(timeline, 0);
  assert.equal(first.shot.mode, 'overview');
  assert.deepEqual(controller.calls, [{ mode: 'overview', duration: 0 }]);

  binding.advance(timeline, 4);
  assert.equal(controller.calls.length, 1, 'does not restart a flight on every frame');

  const crossed = binding.advance(timeline, 4);
  assert.equal(crossed.shot.mode, 'cinematic');
  assert.deepEqual(controller.calls.at(-1), { mode: 'cinematic', duration: 2 });

  binding.advance(timeline, 1);
  assert.equal(controller.calls.length, 2, 'keeps the active shot while time advances');
});

test('seek backwards snaps the camera to the time-addressed shot', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: controller,
  });
  const timeline = createPlaybackTimeline({ duration: 30, paused: false });

  binding.advance(timeline, 22);
  assert.equal(controller.calls.at(-1).mode, 'free');

  const earlier = binding.seek(timeline, 9);
  assert.equal(earlier.shot.mode, 'cinematic');
  assert.deepEqual(controller.calls.at(-1), { mode: 'cinematic', duration: 0 });
});

test('seek within the same shot also cancels stale in-flight transitions by snapping', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: controller,
  });
  const timeline = createPlaybackTimeline({ duration: 30, paused: false });

  binding.advance(timeline, 9);
  binding.seek(timeline, 9.5);
  assert.deepEqual(controller.calls.at(-1), { mode: 'cinematic', duration: 0 });
});

test('pre-roll leaves the current observer camera untouched', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({
      shots: [{ at: 3, mode: 'overview', transitionSeconds: 0 }],
    }),
    cameraController: controller,
  });

  const sample = binding.sync({ time: 2 });
  assert.equal(sample.mode, null);
  assert.equal(controller.calls.length, 0);
});

test('restoring a playback snapshot restores its matching camera mode immediately', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: controller,
  });
  const source = createPlaybackTimeline({ duration: 30, time: 21, paused: true });
  const target = createPlaybackTimeline({ duration: 30 });
  const result = binding.restore(target, source.snapshot());

  assert.equal(result.shot.mode, 'free');
  assert.deepEqual(controller.calls, [{ mode: 'free', duration: 0 }]);
});

test('reset cancels the current camera transition and clears binding history', () => {
  const controller = cameraController();
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: controller,
  });

  binding.sync({ time: 8 });
  binding.reset();
  assert.deepEqual(controller.calls.at(-1), { type: 'cancelTransition' });
  binding.sync({ time: 8 });
  assert.deepEqual(controller.calls.at(-1), { mode: 'cinematic', duration: 2 });
});

test('rejects invalid collaborators and discontinuity options', () => {
  assert.throws(() => createCinemaPlaybackBinding(), /samplePlayback/);
  assert.throws(() => createCinemaPlaybackBinding({
    sequence: { samplePlayback() {} },
  }), /setMode/);
  const binding = createCinemaPlaybackBinding({
    sequence: createCinemaShotSequence({ shots }),
    cameraController: cameraController(),
  });
  assert.throws(() => binding.sync({ time: 0 }, { discontinuity: 'yes' }), /boolean/);
});
