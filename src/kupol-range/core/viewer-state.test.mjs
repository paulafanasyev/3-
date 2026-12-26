import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIEWER_STATE_DEFAULTS,
  VIEWER_STATE_SCHEMA_VERSION,
  createViewerState,
  restoreViewerState,
  serializeViewerState,
  updateViewerState,
} from './viewer-state.js';

test('creates immutable Russian/high-quality defaults', () => {
  const state = createViewerState();
  assert.deepEqual(state, VIEWER_STATE_DEFAULTS);
  assert.equal(Object.isFrozen(state), true);
});

test('accepts supported observer preferences without mutating the prior state', () => {
  const initial = createViewerState();
  const next = updateViewerState(initial, {
    language: 'en',
    quality: 'cinematic',
    timeOfDay: 'predawn',
    paused: true,
    playbackRate: 0.5,
    hudVisible: false,
    filmGrain: false,
    highClouds: false,
    autoQuality: false,
  });
  assert.equal(initial.language, 'ru');
  assert.equal(next.language, 'en');
  assert.equal(next.quality, 'cinematic');
  assert.equal(next.timeOfDay, 'predawn');
  assert.equal(next.paused, true);
  assert.equal(next.playbackRate, 0.5);
  assert.equal(next.hudVisible, false);
  assert.equal(next.filmGrain, false);
  assert.equal(next.highClouds, false);
  assert.equal(next.autoQuality, false);
});

test('round-trips the versioned state contract', () => {
  const state = createViewerState({ language: 'en', playbackRate: 2, paused: true });
  const encoded = serializeViewerState(state);
  const envelope = JSON.parse(encoded);
  assert.equal(envelope.schemaVersion, VIEWER_STATE_SCHEMA_VERSION);
  assert.deepEqual(restoreViewerState(encoded), state);
  assert.deepEqual(restoreViewerState(envelope), state);
});

test('rejects unknown fields and unsupported enum values', () => {
  assert.throws(() => createViewerState({ target: 'invalid' }), /Unknown viewer state field/);
  assert.throws(() => createViewerState({ quality: 'ultra' }), /Invalid quality/);
  assert.throws(() => createViewerState({ timeOfDay: 'sunset' }), /Invalid timeOfDay/);
  assert.throws(() => createViewerState({ playbackRate: 3 }), /Invalid playbackRate/);
});

test('rejects incorrect boolean types and malformed state envelopes', () => {
  assert.throws(() => createViewerState({ paused: 1 }), /paused must be a boolean/);
  assert.throws(() => restoreViewerState('{broken'), /valid JSON/);
  assert.throws(() => restoreViewerState({ schemaVersion: 2, state: {} }), /Unsupported viewer state schema/);
  assert.throws(() => restoreViewerState({ schemaVersion: 1, state: { paused: false } }), /Missing viewer state field/);
  assert.throws(() => restoreViewerState({ schemaVersion: 1, state: null }), /Viewer state payload must be an object/);
  assert.throws(() => restoreViewerState({ schemaVersion: 1, state: [] }), /Viewer state payload must be an object/);
  assert.throws(() => restoreViewerState({ schemaVersion: 1, state: { ...VIEWER_STATE_DEFAULTS, extra: true } }), /Unknown viewer state field/);
});

test('does not accept operational range or weapon fields', () => {
  assert.throws(() => createViewerState({ selectedBomb: 1 }), /Unknown viewer state field/);
  assert.throws(() => createViewerState({ distanceKm: 25 }), /Unknown viewer state field/);
  assert.throws(() => createViewerState({ azimuthDeg: 90 }), /Unknown viewer state field/);
});
