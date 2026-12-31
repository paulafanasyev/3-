import test from 'node:test';
import assert from 'node:assert/strict';
import { createViewerState } from './viewer-state.js';
import { applyViewerStateToCesium } from './cesium-viewer-adapter.js';

function fakeViewer() {
  return {
    resolutionScale: 1,
    clock: { shouldAnimate: true, multiplier: 1 },
    scene: { requests: 0, requestRender() { this.requests += 1; } },
  };
}

test('maps quality, playback and HUD preferences to Cesium', () => {
  const viewer = fakeViewer();
  const hud = [];
  const result = applyViewerStateToCesium(viewer, createViewerState({
    quality: 'cinematic', paused: true, playbackRate: 0.5, hudVisible: false,
  }), { onHudVisibilityChange: (visible) => hud.push(visible) });
  assert.equal(viewer.resolutionScale, 1.5);
  assert.equal(viewer.clock.shouldAnimate, false);
  assert.equal(viewer.clock.multiplier, 0.5);
  assert.equal(viewer.scene.requests, 1);
  assert.deepEqual(hud, [false]);
  assert.deepEqual(result, { resolutionScale: 1.5, shouldAnimate: false, playbackRate: 0.5, hudVisible: false });
});

test('maps all quality levels deterministically', () => {
  const expected = { low: 0.75, medium: 1, high: 1.25, cinematic: 1.5 };
  for (const [quality, scale] of Object.entries(expected)) {
    const viewer = fakeViewer();
    applyViewerStateToCesium(viewer, createViewerState({ quality }));
    assert.equal(viewer.resolutionScale, scale);
  }
});

test('supports scenes without requestRender', () => {
  const viewer = fakeViewer();
  delete viewer.scene.requestRender;
  assert.doesNotThrow(() => applyViewerStateToCesium(viewer, createViewerState()));
});

test('rejects invalid viewer, incomplete state and invalid HUD callback', () => {
  assert.throws(() => applyViewerStateToCesium(null, createViewerState()), /Cesium Viewer/);
  assert.throws(() => applyViewerStateToCesium(fakeViewer(), { paused: false }), /Missing viewer state field/);
  assert.throws(() => applyViewerStateToCesium(fakeViewer(), createViewerState(), {
    onHudVisibilityChange: true,
  }), /must be a function/);
});
