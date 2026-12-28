import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CESIUM_CAMERA_MODES,
  CESIUM_CAMERA_SNAPSHOT_SCHEMA,
  CesiumCameraController,
  cesiumCameraEaseInOut,
} from './cesium-camera-controller.js';

const vec = (x, y, z) => ({ x, y, z });
const presets = {
  overview: {
    position: vec(7_000_000, 0, 0),
    direction: vec(-1, 0, 0),
    up: vec(0, 0, 1),
  },
  cinematic: {
    position: vec(6_900_000, 300_000, 100_000),
    direction: vec(-1, 0, 0),
    up: vec(0, 0, 1),
  },
};

function fakeViewer() {
  const calls = [];
  const camera = {
    positionWC: vec(6_800_000, 0, 0),
    directionWC: vec(-1, 0, 0),
    upWC: vec(0, 0, 1),
    frustum: { fov: 1.1, near: 2, far: 9_000_000, aspectRatio: 16 / 9 },
    setView(options) {
      calls.push({ type: 'setView', options });
      this.positionWC = { ...options.destination };
      this.directionWC = { ...options.orientation.direction };
      this.upWC = { ...options.orientation.up };
    },
    flyTo(options) {
      calls.push({ type: 'flyTo', options });
      this.pendingFlight = options;
    },
    cancelFlight() {
      calls.push({ type: 'cancelFlight' });
    },
  };
  return {
    calls,
    camera,
    scene: { requests: 0, requestRender() { this.requests += 1; } },
  };
}

test('exports only the intended observer modes and a stable snapshot schema', () => {
  assert.deepEqual(CESIUM_CAMERA_MODES, ['overview', 'free', 'cinematic']);
  assert.equal(CESIUM_CAMERA_SNAPSHOT_SCHEMA, 1);
});

test('enters overview mode through a deterministic Cesium camera flight', () => {
  const viewer = fakeViewer();
  const changes = [];
  const controller = new CesiumCameraController(viewer, {
    presets,
    onModeChange: (mode) => changes.push(mode),
  });

  assert.equal(controller.setMode('overview'), 'overview');
  const flight = viewer.calls.find((call) => call.type === 'flyTo').options;
  assert.deepEqual(flight.destination, presets.overview.position);
  assert.deepEqual(flight.orientation, {
    direction: presets.overview.direction,
    up: presets.overview.up,
  });
  assert.equal(flight.duration, 1.25);
  assert.equal(flight.easingFunction(0.5), 0.5);
  assert.deepEqual(changes, ['overview']);
  assert.equal(viewer.scene.requests, 1);
});

test('free mode cancels a running flight and preserves the current camera pose', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });
  const positionBefore = { ...viewer.camera.positionWC };

  controller.setMode('cinematic');
  controller.setMode('free');

  assert.deepEqual(viewer.camera.positionWC, positionBefore);
  assert.equal(viewer.calls.filter((call) => call.type === 'cancelFlight').length, 2);
  assert.equal(controller.mode, 'free');
});

test('zero-duration mode changes use setView instead of a flight', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });

  controller.setMode('cinematic', { duration: 0 });

  assert.equal(viewer.calls.at(-1).type, 'setView');
  assert.deepEqual(viewer.calls.at(-1).options.destination, presets.cinematic.position);
  assert.equal(viewer.calls.some((call) => call.type === 'flyTo'), false);
});

test('snapshot captures immutable world pose and supported frustum fields', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });
  const snapshot = controller.snapshot();

  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.mode, 'free');
  assert.deepEqual(snapshot.pose.position, vec(6_800_000, 0, 0));
  assert.deepEqual(snapshot.frustum, {
    fov: 1.1,
    near: 2,
    far: 9_000_000,
    aspectRatio: 16 / 9,
  });
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.pose.position), true);
  assert.notEqual(snapshot.pose.position, viewer.camera.positionWC);
});

test('restore applies a complete snapshot and restores frustum values', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });
  const saved = {
    schemaVersion: 1,
    mode: 'cinematic',
    pose: presets.cinematic,
    frustum: { fov: 0.9, near: 5, far: 8_000_000, aspectRatio: 1.5 },
  };

  assert.equal(controller.restore(saved), 'cinematic');
  assert.equal(viewer.calls.at(-1).type, 'setView');
  assert.deepEqual(viewer.camera.positionWC, presets.cinematic.position);
  assert.deepEqual(viewer.camera.frustum, {
    fov: 0.9, near: 5, far: 8_000_000, aspectRatio: 1.5,
  });
  assert.equal(controller.mode, 'cinematic');
});

test('restore can animate and reapplies lens values when the flight completes', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });
  const saved = {
    schemaVersion: 1,
    mode: 'overview',
    pose: presets.overview,
    frustum: { fov: 0.8, near: 3, far: 7_000_000 },
  };

  controller.restore(saved, { duration: 2 });
  const flight = viewer.calls.at(-1).options;
  assert.equal(viewer.calls.at(-1).type, 'flyTo');
  assert.equal(flight.duration, 2);
  assert.equal(viewer.camera.frustum.fov, 0.8);
  assert.equal(viewer.camera.frustum.near, 3);
  assert.equal(viewer.camera.frustum.far, 7_000_000);

  viewer.camera.frustum.fov = 1.25;
  flight.complete();
  assert.equal(viewer.camera.frustum.fov, 0.8);
  assert.equal(viewer.camera.frustum.near, 3);
});

test('cancelTransition stops the flight and requests a rendered frame', () => {
  const viewer = fakeViewer();
  const controller = new CesiumCameraController(viewer, { presets });
  controller.cancelTransition();

  assert.equal(viewer.calls.at(-1).type, 'cancelFlight');
  assert.equal(viewer.scene.requests, 1);
});

test('rejects unknown modes, missing presets, bad durations and invalid camera objects', () => {
  assert.throws(() => new CesiumCameraController(null), /Cesium Viewer/);
  assert.throws(() => new CesiumCameraController(fakeViewer(), { initialMode: 'map' }), /Unsupported Cesium camera mode/);
  assert.throws(() => new CesiumCameraController(fakeViewer(), { initialMode: 'overview' }), /Missing camera preset/);
  assert.throws(() => new CesiumCameraController(fakeViewer(), { transitionSeconds: 31 }), /between 0 and 30/);
  assert.throws(() => new CesiumCameraController(fakeViewer(), { presets: { overview: {
    position: vec(0, 0, 0), direction: vec(-1, 0, 0), up: vec(0, 0, 1),
  } } }), /non-zero vector/);
  const controller = new CesiumCameraController(fakeViewer(), { presets });
  assert.throws(() => controller.setMode('map'), /Unsupported Cesium camera mode/);
  assert.throws(() => controller.setMode('cinematic', { duration: -1 }), /between 0 and 30/);
});

test('rejects incomplete, unknown-schema and extra-field snapshots', () => {
  const controller = new CesiumCameraController(fakeViewer(), { presets });
  assert.throws(() => controller.restore(null), /must be an object/);
  assert.throws(() => controller.restore({ schemaVersion: 2 }), /Missing camera snapshot field/);
  assert.throws(() => controller.restore({
    schemaVersion: 2, mode: 'free', pose: presets.overview, frustum: {},
  }), /Unsupported camera snapshot schema/);
  assert.throws(() => controller.restore({
    schemaVersion: 1, mode: 'free', pose: presets.overview, frustum: {}, weapon: 'unused',
  }), /Unknown camera snapshot field/);
  assert.throws(() => controller.restore({
    schemaVersion: 1, mode: 'free', pose: { position: vec(1, 0, 0) }, frustum: {},
  }), /Camera snapshot pose.direction/);
  assert.throws(() => controller.restore({
    schemaVersion: 1, mode: 'free', pose: presets.overview, frustum: { zoom: 2 },
  }), /Unknown camera frustum field/);
});

test('uses a bounded smoothstep curve for reproducible camera transitions', () => {
  assert.equal(cesiumCameraEaseInOut(0), 0);
  assert.equal(cesiumCameraEaseInOut(0.25), 0.15625);
  assert.equal(cesiumCameraEaseInOut(0.5), 0.5);
  assert.equal(cesiumCameraEaseInOut(0.75), 0.84375);
  assert.equal(cesiumCameraEaseInOut(1), 1);
  assert.equal(cesiumCameraEaseInOut(2), 1);
});
