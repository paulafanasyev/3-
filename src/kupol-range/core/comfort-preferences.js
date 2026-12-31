/**
 * Browser-native comfort and observation preferences for Kupol.
 *
 * Behavioral reference (read-only):
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
 * upstream main: 7608d572675e5914dabf0e80f65ffc2593d24f78
 * source: games/atomic-bombs/scripts/core/comfort_preferences.gd
 * blob: d2359c6308124a31618c07cdfa23c4ef7aa579b2
 *
 * Independently authored for JavaScript/WebGL consumers. No GDScript, Godot
 * scene, shader, asset or audio is copied. The upstream code is MIT; this
 * behavioral reference does not replace the required source notices.
 */

export const COMFORT_PREFERENCES_SCHEMA = 1;

export const COMFORT_PREFERENCES_DEFAULTS = Object.freeze({
  flash: 'full',
  motion: 1,
  volume: 1,
  ringing: true,
  monitor: true,
  mix: 'cinema',
});

const ENUMS = Object.freeze({
  flash: Object.freeze(['full', 'reduced', 'subdued']),
  mix: Object.freeze(['cinema', 'night', 'small']),
});
const NUMBERS = Object.freeze(['motion', 'volume']);
const BOOLEANS = Object.freeze(['ringing', 'monitor']);
const KEYS = Object.freeze(Object.keys(COMFORT_PREFERENCES_DEFAULTS));

function assertRecord(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
}

function validatePatch(patch) {
  assertRecord(patch, 'Comfort preferences');
  for (const key of Object.keys(patch)) {
    if (!KEYS.includes(key)) throw new RangeError(`Unknown comfort preference: ${key}`);
    const value = patch[key];
    if (Object.hasOwn(ENUMS, key)) {
      if (!ENUMS[key].includes(value)) throw new RangeError(`Invalid ${key}: ${String(value)}`);
    } else if (NUMBERS.includes(key)) {
      if (!Number.isFinite(value) || value < 0 || value > 1) {
        throw new RangeError(`${key} must be a finite number from 0 to 1`);
      }
    } else if (BOOLEANS.includes(key) && typeof value !== 'boolean') {
      throw new TypeError(`${key} must be a boolean`);
    }
  }
}

function freezePreferences(value) {
  return Object.freeze({ ...value });
}

export function createComfortPreferences(overrides = {}) {
  validatePatch(overrides);
  return freezePreferences({ ...COMFORT_PREFERENCES_DEFAULTS, ...overrides });
}

export function updateComfortPreferences(current, patch) {
  assertRecord(current, 'Current comfort preferences');
  validatePatch(current);
  if (KEYS.some((key) => !Object.hasOwn(current, key))) {
    throw new RangeError('Current comfort preferences are incomplete');
  }
  validatePatch(patch);
  return freezePreferences({ ...current, ...patch });
}

export function serializeComfortPreferences(preferences) {
  assertRecord(preferences, 'Comfort preferences');
  validatePatch(preferences);
  if (KEYS.some((key) => !Object.hasOwn(preferences, key))) {
    throw new RangeError('Comfort preferences are incomplete');
  }
  return JSON.stringify({
    schemaVersion: COMFORT_PREFERENCES_SCHEMA,
    preferences: Object.fromEntries(KEYS.map((key) => [key, preferences[key]])),
  });
}

export function restoreComfortPreferences(serialized) {
  let envelope = serialized;
  if (typeof serialized === 'string') {
    try {
      envelope = JSON.parse(serialized);
    } catch {
      throw new SyntaxError('Comfort preferences must contain valid JSON');
    }
  }
  assertRecord(envelope, 'Serialized comfort preferences');
  if (envelope.schemaVersion !== COMFORT_PREFERENCES_SCHEMA) {
    throw new RangeError(`Unsupported comfort preferences schema: ${String(envelope.schemaVersion)}`);
  }
  assertRecord(envelope.preferences, 'Comfort preferences payload');
  if (KEYS.some((key) => !Object.hasOwn(envelope.preferences, key))
    || Object.keys(envelope.preferences).some((key) => !KEYS.includes(key))) {
    throw new RangeError('Comfort preferences payload has missing or unknown fields');
  }
  return createComfortPreferences(envelope.preferences);
}

/** Apply the safe command-line-equivalent overrides used by the source runtime. */
export function applyComfortOverrides(current, overrides = {}) {
  assertRecord(overrides, 'Comfort overrides');
  const patch = {};
  if (Object.hasOwn(overrides, 'motion')) patch.motion = overrides.motion;
  if (Object.hasOwn(overrides, 'flashMode')) patch.flash = overrides.flashMode;
  if (Object.hasOwn(overrides, 'noRinging')) {
    if (typeof overrides.noRinging !== 'boolean') throw new TypeError('noRinging must be a boolean');
    if (overrides.noRinging) patch.ringing = false;
  }
  if (Object.hasOwn(overrides, 'monitor')) patch.monitor = overrides.monitor;
  if (Object.hasOwn(overrides, 'mix')) patch.mix = overrides.mix;
  return updateComfortPreferences(current, patch);
}

/** Smoothly attenuate a flash while preserving ambient scene visibility. */
export function comfortLightGain(raw, ambient, preferences) {
  if (!Number.isFinite(raw) || !Number.isFinite(ambient)) {
    throw new TypeError('Light and ambient values must be finite');
  }
  validatePatch(preferences);
  if (preferences.flash === 'full' || raw <= 0) return 1;
  const roll = Math.max(0.001, ambient) * (preferences.flash === 'reduced' ? 3.2 : 0.32);
  return roll / (roll + raw);
}

export function comfortGlareGain(preferences) {
  validatePatch(preferences);
  return preferences.flash === 'full' ? 1 : preferences.flash === 'reduced' ? 0.19 : 0;
}

export function comfortCoreGain(preferences) {
  validatePatch(preferences);
  return preferences.flash === 'full' ? 1 : preferences.flash === 'reduced' ? 0.34 : 0.075;
}
