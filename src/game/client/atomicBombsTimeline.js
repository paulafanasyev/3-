/**
 * Deterministic, presentation-only timeline for the Atomic Bombs 3.4 rebuild.
 *
 * Adaptation reference:
 *   games/atomic-bombs/scripts/fx/explosion_profile.gd
 *   upstream main: 7608d572675e5914dabf0e80f65ffc2593d24f78
 *   source blob:   5e1bd7f8aeac020bbc2c73c3ae8261a76493efe7
 *
 * This re-expresses the source's scene-age/keyframe contract in native
 * JavaScript. No GDScript or weapon-performance formula is copied.
 *
 * Upstream code notice: Copyright (c) 2026 Cryptopiy.
 * The referenced upstream code is MIT-licensed:
 * https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/blob/7608d572675e5914dabf0e80f65ffc2593d24f78/LICENSE
 *
 * All values are normalized presentation channels in [0, 1]. This module
 * contains no yield, distance, pressure, targeting, placement or weapon-design
 * data. Evaluate it against absolute scene time so pause, replay and seeking
 * do not depend on frame order or accumulated delta time.
 */

export const VISUAL_TIMELINE_SCHEMA_VERSION = 1;
export const MAX_VISUAL_TIMELINE_MS = 120_000;
export const MAX_VISUAL_TRACK_KEYS = 128;

const ALLOWED_CHANNELS = new Set([
  'flash',
  'fireball',
  'shockwave',
  'cloud',
  'dust',
  'debris',
  'environment',
]);

const hasOnlyKeys = (value, allowed) =>
  Object.keys(value).every((key) => allowed.has(key));

/**
 * Validate and freeze an authored visual timeline once when loading a scene.
 *
 * Shape:
 * {
 *   id: "demo",
 *   durationMs: 24000,
 *   tracks: {
 *     flash: [{ timeMs: 0, value: 0 }, { timeMs: 100, value: 1 }]
 *   }
 * }
 */
export function createVisualTimeline(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Visual timeline must be an object');
  }

  if (!hasOnlyKeys(input, new Set(['id', 'durationMs', 'tracks']))) {
    throw new TypeError('Visual timeline contains unsupported fields');
  }

  if (typeof input.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(input.id)) {
    throw new TypeError('Visual timeline id must be a short stable identifier');
  }

  if (
    !Number.isFinite(input.durationMs)
    || input.durationMs <= 0
    || input.durationMs > MAX_VISUAL_TIMELINE_MS
  ) {
    throw new RangeError(`durationMs must be in (0, ${MAX_VISUAL_TIMELINE_MS}]`);
  }

  if (!input.tracks || typeof input.tracks !== 'object' || Array.isArray(input.tracks)) {
    throw new TypeError('Visual timeline tracks must be an object');
  }

  const names = Object.keys(input.tracks);
  if (names.length === 0 || names.length > ALLOWED_CHANNELS.size) {
    throw new RangeError('Visual timeline must contain 1 to 7 visual channels');
  }

  const tracks = {};
  for (const name of names) {
    if (!ALLOWED_CHANNELS.has(name)) {
      throw new TypeError(`Unsupported visual channel: ${name}`);
    }

    const keys = input.tracks[name];
    if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_VISUAL_TRACK_KEYS) {
      throw new RangeError(`Track ${name} must contain 1 to ${MAX_VISUAL_TRACK_KEYS} keys`);
    }

    let previousTime = -Infinity;
    const normalizedKeys = keys.map((key, index) => {
      if (!key || typeof key !== 'object' || Array.isArray(key)) {
        throw new TypeError(`Track ${name} key ${index} must be an object`);
      }
      if (!hasOnlyKeys(key, new Set(['timeMs', 'value']))) {
        throw new TypeError(`Track ${name} key ${index} contains unsupported fields`);
      }
      if (!Number.isFinite(key.timeMs) || key.timeMs < 0 || key.timeMs > input.durationMs) {
        throw new RangeError(`Track ${name} key ${index} has an invalid timeMs`);
      }
      if (key.timeMs <= previousTime) {
        throw new RangeError(`Track ${name} key times must be strictly increasing: ${name}`);
      }
      if (!Number.isFinite(key.value) || key.value < 0 || key.value > 1) {
        throw new RangeError(`Track ${name} key ${index} value must be in [0, 1]`);
      }
      previousTime = key.timeMs;
      return Object.freeze({ timeMs: key.timeMs, value: key.value });
    });

    tracks[name] = Object.freeze(normalizedKeys);
  }

  return Object.freeze({
    schemaVersion: VISUAL_TIMELINE_SCHEMA_VERSION,
    id: input.id,
    durationMs: input.durationMs,
    tracks: Object.freeze(tracks),
  });
}

function sampleTrack(keys, timeMs) {
  if (timeMs <= keys[0].timeMs) return keys[0].value;
  const last = keys.length - 1;
  if (timeMs >= keys[last].timeMs) return keys[last].value;

  // Binary search keeps per-frame sampling bounded for long authored tracks.
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (keys[middle].timeMs <= timeMs) low = middle;
    else high = middle;
  }

  const left = keys[low];
  const right = keys[high];
  const span = right.timeMs - left.timeMs;
  const amount = span > 0 ? (timeMs - left.timeMs) / span : 0;
  return left.value + (right.value - left.value) * amount;
}

/**
 * Sample every visual channel at an absolute scene time in milliseconds.
 * Supplying the same time always returns the same state; pause by holding time,
 * seek by changing it, and reverse playback by decreasing it.
 */
export function sampleVisualTimeline(timeline, sceneTimeMs) {
  if (
    !timeline
    || timeline.schemaVersion !== VISUAL_TIMELINE_SCHEMA_VERSION
    || !timeline.tracks
    || typeof timeline.tracks !== 'object'
  ) {
    throw new TypeError('Pass a timeline returned by createVisualTimeline');
  }
  if (!Number.isFinite(sceneTimeMs)) {
    throw new RangeError('sceneTimeMs must be finite');
  }

  const timeMs = Math.min(timeline.durationMs, Math.max(0, sceneTimeMs));
  const channels = {};
  for (const [name, keys] of Object.entries(timeline.tracks)) {
    channels[name] = sampleTrack(keys, timeMs);
  }

  return Object.freeze({
    schemaVersion: VISUAL_TIMELINE_SCHEMA_VERSION,
    id: timeline.id,
    timeMs,
    progress: timeMs / timeline.durationMs,
    complete: timeMs >= timeline.durationMs,
    channels: Object.freeze(channels),
  });
}

/**
 * Safe, deliberately abstract sequence for visual integration and QA.
 * These normalized curves are artistic placeholders, not physical outputs.
 */
export const DEFAULT_VISUAL_TIMELINE = createVisualTimeline({
  id: 'atomic-bombs-visual-demo-v1',
  durationMs: 24_000,
  tracks: {
    flash: [
      { timeMs: 0, value: 0 },
      { timeMs: 80, value: 1 },
      { timeMs: 250, value: 0 },
    ],
    fireball: [
      { timeMs: 0, value: 0 },
      { timeMs: 250, value: 0.42 },
      { timeMs: 1_300, value: 1 },
      { timeMs: 4_500, value: 0.68 },
      { timeMs: 9_000, value: 0 },
    ],
    shockwave: [
      { timeMs: 0, value: 0 },
      { timeMs: 600, value: 0 },
      { timeMs: 3_600, value: 0.75 },
      { timeMs: 10_000, value: 0 },
    ],
    cloud: [
      { timeMs: 0, value: 0 },
      { timeMs: 2_000, value: 0.08 },
      { timeMs: 10_000, value: 0.72 },
      { timeMs: 24_000, value: 1 },
    ],
    dust: [
      { timeMs: 0, value: 0 },
      { timeMs: 1_200, value: 0.04 },
      { timeMs: 8_000, value: 0.62 },
      { timeMs: 20_000, value: 0.85 },
    ],
    debris: [
      { timeMs: 0, value: 0 },
      { timeMs: 500, value: 0.15 },
      { timeMs: 2_500, value: 0.8 },
      { timeMs: 7_000, value: 0.2 },
      { timeMs: 12_000, value: 0 },
    ],
    environment: [
      { timeMs: 0, value: 0 },
      { timeMs: 250, value: 0.1 },
      { timeMs: 5_000, value: 0.4 },
      { timeMs: 14_000, value: 0.65 },
      { timeMs: 24_000, value: 0.35 },
    ],
  },
});
