import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createObservationCameraController,
  OBSERVATION_CAMERA_PRESETS,
} from './atomicBombsCamera.js';

function createHarness() {
  const calls = [];
  let captures = 0;
  const controller = createObservationCameraController({
    capture() {
      captures += 1;
      const pose = { id: 'pose-' + captures };
      calls.push({ type: 'capture', pose });
      return pose;
    },
    applyPreset(mode, center, preset) {
      calls.push({ type: 'apply', mode, center, preset });
    },
    restore(pose) {
      calls.push({ type: 'restore', pose });
    },
  });
  return { controller, calls };
}

test('observation camera starts untouched and exposes only named presets', () => {
  const { controller, calls } = createHarness();
  assert.deepEqual(controller.snapshot(), {
    mode: 'original',
    center: null,
    hasReturnPose: false,
  });
  assert.deepEqual(Object.keys(OBSERVATION_CAMERA_PRESETS), ['overview', 'observer', 'cinema']);
  assert.equal(calls.length, 0);
});

test('preset change requires a valid selected point', () => {
  const { controller, calls } = createHarness();
  assert.throws(() => controller.setPreset('observer'), /Select a location/);
  assert.throws(() => controller.setCenter({ lon: 181, lat: 0 }), /valid longitude/);
  assert.throws(() => controller.setCenter({ lon: 0, lat: Number.NaN }), /valid longitude/);
  assert.throws(() => controller.setPreset('unknown'), /Unsupported observation camera preset/);
  assert.equal(calls.length, 0);
});

test('named presets apply deterministic camera placement values', () => {
  const { controller, calls } = createHarness();
  controller.setCenter({ lon: 105.8342, lat: 21.0278 });
  for (const mode of ['overview', 'observer', 'cinema']) {
    controller.setPreset(mode);
    const apply = calls.filter((entry) => entry.type === 'apply').at(-1);
    assert.equal(apply.mode, mode);
    assert.deepEqual(apply.center, { lon: 105.8342, lat: 21.0278 });
    assert.equal(apply.preset, OBSERVATION_CAMERA_PRESETS[mode]);
    assert.equal(controller.snapshot().mode, mode);
  }
  assert.equal(calls.filter((entry) => entry.type === 'capture').length, 1);
});

test('restore returns to the captured view and clears the saved pose', () => {
  const { controller, calls } = createHarness();
  controller.setCenter({ lon: 105.8342, lat: 21.0278 });
  controller.setPreset('observer');
  controller.setPreset('cinema');
  controller.restore();
  assert.equal(calls.filter((entry) => entry.type === 'capture').length, 1);
  assert.deepEqual(calls.filter((entry) => entry.type === 'restore').map((entry) => entry.pose), [{ id: 'pose-1' }]);
  assert.equal(controller.snapshot().mode, 'original');
  assert.equal(controller.snapshot().hasReturnPose, false);
});

test('changing the selected point keeps the active preset synchronized', () => {
  const { controller, calls } = createHarness();
  controller.setCenter({ lon: 105, lat: 21 });
  controller.setPreset('cinema');
  controller.setCenter({ lon: 106, lat: 22 });
  assert.equal(calls.filter((entry) => entry.type === 'apply').length, 2);
  assert.deepEqual(controller.snapshot().center, { lon: 106, lat: 22 });
});

test('clearing the location restores the view; destroy is idempotent', () => {
  const { controller, calls } = createHarness();
  controller.setCenter({ lon: 105, lat: 21 });
  controller.setPreset('overview');
  controller.setCenter(null);
  assert.equal(controller.snapshot().mode, 'original');
  assert.equal(controller.snapshot().center, null);
  assert.equal(calls.filter((entry) => entry.type === 'restore').length, 1);
  controller.destroy();
  controller.destroy();
  assert.throws(() => controller.setPreset('overview'), /destroyed/);
});
