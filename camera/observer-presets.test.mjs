import test from 'node:test';
import assert from 'node:assert/strict';
import * as Cesium from 'cesium';
import { createObserverCameraPresets } from './observer-presets.js';

test('observer presets point at the selected scene and keep an orthogonal camera basis', () => {
  const longitude = 105.8342;
  const latitude = 21.0278;
  const target = Cesium.Cartesian3.fromDegrees(longitude, latitude, 0);
  const presets = createObserverCameraPresets({ longitude, latitude, radiusMeters: 18000 });

  assert.deepEqual(Object.keys(presets), ['overview', 'cinematic']);
  for (const pose of Object.values(presets)) {
    const toTarget = Cesium.Cartesian3.normalize(
      Cesium.Cartesian3.subtract(target, pose.position, new Cesium.Cartesian3()),
      new Cesium.Cartesian3(),
    );
    assert.ok(Cesium.Cartesian3.dot(toTarget, pose.direction) > 0.999999);
    assert.ok(Math.abs(Cesium.Cartesian3.magnitude(pose.direction) - 1) < 1e-10);
    assert.ok(Math.abs(Cesium.Cartesian3.magnitude(pose.up) - 1) < 1e-10);
    assert.ok(Math.abs(Cesium.Cartesian3.dot(pose.direction, pose.up)) < 1e-10);
  }
  assert.notDeepEqual(presets.overview.position, presets.cinematic.position);
  assert.ok(Object.isFrozen(presets));
});

test('observer preset input rejects invalid coordinates and ranges', () => {
  assert.throws(() => createObserverCameraPresets({ longitude: NaN, latitude: 0, radiusMeters: 1 }), /longitude/);
  assert.throws(() => createObserverCameraPresets({ longitude: 0, latitude: 91, radiusMeters: 1 }), /latitude/);
  assert.throws(() => createObserverCameraPresets({ longitude: 0, latitude: 0, radiusMeters: 0 }), /positive/);
});
