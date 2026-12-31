/**
 * Kupol viewer preferences and playback state.
 *
 * This is an independently authored JavaScript state contract, not a copy or
 * runtime translation of the upstream Godot implementation. The upstream
 * behavior inventory reference is:
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
 * main: 7608d572675e5914dabf0e80f65ffc2593d24f78
 * source: games/atomic-bombs/scripts/core/game.gd
 * blob: 08a811fccf018a57a4b1c1d75b06c6bc7a510bf7
 *
 * Upstream code license: MIT. No upstream code or non-code assets are copied
 * into this file. See docs/source-rebuild/ATOMIC_BOMBS_3_4_INVENTORY.md.
 */

export const VIEWER_STATE_SCHEMA_VERSION = 1;

export const VIEWER_STATE_DEFAULTS = Object.freeze({
  language: 'ru',
  quality: 'high',
  timeOfDay: 'noon',
  paused: false,
  playbackRate: 1,
  hudVisible: true,
  filmGrain: true,
  highClouds: true,
  autoQuality: true,
});

const ENUMS = Object.freeze({
  language: Object.freeze(['ru', 'en']),
  quality: Object.freeze(['low', 'medium', 'high', 'cinematic']),
  timeOfDay: Object.freeze(['dawn', 'noon', 'dusk', 'night', 'predawn']),
  playbackRate: Object.freeze([0.25, 0.5, 1, 2, 4]),
});
const BOOLEAN_KEYS = Object.freeze([
  'paused', 'hudVisible', 'filmGrain', 'highClouds', 'autoQuality',
]);
const STATE_KEYS = Object.freeze(Object.keys(VIEWER_STATE_DEFAULTS));

function assertPlainObject(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
}

function validatePatch(patch) {
  assertPlainObject(patch, 'Viewer state patch');
  for (const key of Object.keys(patch)) {
    if (!STATE_KEYS.includes(key)) {
      throw new RangeError(`Unknown viewer state field: ${key}`);
    }
    const value = patch[key];
    if (Object.hasOwn(ENUMS, key)) {
      if (!ENUMS[key].includes(value)) {
        throw new RangeError(`Invalid ${key}: ${String(value)}`);
      }
    } else if (BOOLEAN_KEYS.includes(key)) {
      if (typeof value !== 'boolean') {
        throw new TypeError(`${key} must be a boolean`);
      }
    }
  }
}

function freezeState(state) {
  return Object.freeze(state);
}

/** Create a validated immutable viewer state. */
export function createViewerState(overrides = {}) {
  validatePatch(overrides);
  return freezeState({ ...VIEWER_STATE_DEFAULTS, ...overrides });
}

/** Return a new immutable state; the input state is never mutated. */
export function updateViewerState(current, patch) {
  assertPlainObject(current, 'Current viewer state');
  validatePatch(current);
  validatePatch(patch);
  return freezeState({ ...current, ...patch });
}

/** Serialize only the versioned, non-operational viewer preference contract. */
export function serializeViewerState(state) {
  assertPlainObject(state, 'Viewer state');
  validatePatch(state);
  for (const key of STATE_KEYS) {
    if (!Object.hasOwn(state, key)) {
      throw new RangeError(`Missing viewer state field: ${key}`);
    }
  }
  return JSON.stringify({
    schemaVersion: VIEWER_STATE_SCHEMA_VERSION,
    state: Object.fromEntries(STATE_KEYS.map((key) => [key, state[key]])),
  });
}

/** Restore a state from JSON or a parsed envelope, rejecting unknown schemas. */
export function restoreViewerState(serialized) {
  let envelope = serialized;
  if (typeof serialized === 'string') {
    try {
      envelope = JSON.parse(serialized);
    } catch {
      throw new SyntaxError('Viewer state must contain valid JSON');
    }
  }
  assertPlainObject(envelope, 'Serialized viewer state');
  if (envelope.schemaVersion !== VIEWER_STATE_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported viewer state schema: ${String(envelope.schemaVersion)}`);
  }
  assertPlainObject(envelope.state, 'Viewer state payload');
  for (const key of STATE_KEYS) {
    if (!Object.hasOwn(envelope.state, key)) {
      throw new RangeError('Missing viewer state field: ' + key);
    }
  }
  return createViewerState(envelope.state);
}
