import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMFORT_PREFERENCES_DEFAULTS,
  applyComfortOverrides,
  comfortCoreGain,
  comfortGlareGain,
  comfortLightGain,
  createComfortPreferences,
  restoreComfortPreferences,
  serializeComfortPreferences,
  updateComfortPreferences,
} from './comfort-preferences.js';

test('creates immutable defaults matching the source behavior contract', () => {
  const value = createComfortPreferences();
  assert.deepEqual(value, COMFORT_PREFERENCES_DEFAULTS);
  assert.ok(Object.isFrozen(value));
});

test('updates without mutating the previous preference snapshot', () => {
  const before = createComfortPreferences();
  const after = updateComfortPreferences(before, { flash: 'subdued', motion: 0.4 });
  assert.equal(before.flash, 'full');
  assert.equal(after.flash, 'subdued');
  assert.equal(after.motion, 0.4);
  assert.ok(Object.isFrozen(after));
});

test('rejects unknown keys and invalid enum, boolean and numeric values', () => {
  assert.throws(() => createComfortPreferences({ extra: true }), /Unknown comfort preference/);
  assert.throws(() => createComfortPreferences({ flash: 'bright' }), /Invalid flash/);
  assert.throws(() => createComfortPreferences({ mix: 'concert' }), /Invalid mix/);
  assert.throws(() => createComfortPreferences({ motion: 1.1 }), /motion must be/);
  assert.throws(() => createComfortPreferences({ volume: NaN }), /volume must be/);
  assert.throws(() => createComfortPreferences({ ringing: 1 }), /ringing must be/);
});

test('serializes and restores the complete versioned preference contract', () => {
  const value = createComfortPreferences({ flash: 'reduced', motion: 0.6, mix: 'night' });
  assert.deepEqual(restoreComfortPreferences(serializeComfortPreferences(value)), value);
});

test('rejects corrupt, unsupported, incomplete and extended saved states', () => {
  assert.throws(() => restoreComfortPreferences('{'), /valid JSON/);
  assert.throws(() => restoreComfortPreferences({ schemaVersion: 9, preferences: {} }), /Unsupported/);
  assert.throws(() => restoreComfortPreferences({
    schemaVersion: 1, preferences: { flash: 'full' },
  }), /missing or unknown/);
  assert.throws(() => restoreComfortPreferences({
    schemaVersion: 1, preferences: { ...COMFORT_PREFERENCES_DEFAULTS, extra: true },
  }), /missing or unknown/);
});

test('applies only explicit, validated runtime overrides', () => {
  const value = applyComfortOverrides(createComfortPreferences(), {
    motion: 0.25, flashMode: 'reduced', noRinging: true, monitor: false, mix: 'small',
  });
  assert.deepEqual(value, {
    flash: 'reduced', motion: 0.25, volume: 1, ringing: false, monitor: false, mix: 'small',
  });
});

test('does not silently enable or disable ringing from a false override', () => {
  const value = applyComfortOverrides(createComfortPreferences({ ringing: false }), { noRinging: false });
  assert.equal(value.ringing, false);
});

test('full flash mode leaves the original light unchanged', () => {
  const value = createComfortPreferences({ flash: 'full' });
  assert.equal(comfortLightGain(0.7, 0.2, value), 1);
  assert.equal(comfortGlareGain(value), 1);
  assert.equal(comfortCoreGain(value), 1);
});

test('reduced and subdued modes attenuate glare and core output', () => {
  const reduced = createComfortPreferences({ flash: 'reduced' });
  const subdued = createComfortPreferences({ flash: 'subdued' });
  assert.ok(comfortLightGain(0.8, 0.3, reduced) < 1);
  assert.ok(comfortLightGain(0.8, 0.3, subdued) < comfortLightGain(0.8, 0.3, reduced));
  assert.equal(comfortGlareGain(reduced), 0.19);
  assert.equal(comfortGlareGain(subdued), 0);
  assert.equal(comfortCoreGain(reduced), 0.34);
  assert.equal(comfortCoreGain(subdued), 0.075);
});

test('rejects non-finite light inputs rather than emitting invalid rendering values', () => {
  const value = createComfortPreferences({ flash: 'reduced' });
  assert.throws(() => comfortLightGain(Infinity, 1, value), /must be finite/);
  assert.throws(() => comfortLightGain(1, NaN, value), /must be finite/);
});
