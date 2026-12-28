/**
 * Deterministic, browser-native observer shot sequencing for Kupol.
 *
 * Behavioral references (read-only, pinned before this adaptation):
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs upstream main:
 * 7608d572675e5914dabf0e80f65ffc2593d24f78
 * - games/atomic-bombs/scripts/video/video_director.gd
 *   blob: 41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe
 * - games/atomic-bombs/scripts/video/replay_camera.gd
 *   blob: cef96ac28d52187feb19a763fc64e3fa6ebf95ae
 * - games/atomic-bombs/scripts/video/camera_model.gd
 *   blob: c2ab2bbd3c9d792c8546957bb035ccdd4f7e428e
 *
 * Independently authored. This module sequences named observer modes only;
 * the host connects the result to CesiumCameraController. It contains no
 * target coordinates, weapon controls, operational placement data, Godot
 * runtime code, scenes, shaders or third-party assets.
 */

const MODES = new Set(['overview', 'free', 'cinematic']);
const MAX_SHOTS = 128;
const MAX_TRANSITION_SECONDS = 30;
const SCHEMA_VERSION = 1;

function finite(value, label) {
  if (!Number.isFinite(value)) throw new TypeError(`${label} must be finite`);
  return value;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function normalizeShots(shots) {
  if (!Array.isArray(shots) || shots.length === 0 || shots.length > MAX_SHOTS) {
    throw new RangeError(`Shots must contain between 1 and ${MAX_SHOTS} entries`);
  }

  let previousStart = -1;
  return Object.freeze(shots.map((shot, index) => {
    if (shot === null || typeof shot !== 'object' || Array.isArray(shot)) {
      throw new TypeError(`Shot ${index} must be an object`);
    }
    const allowed = ['at', 'mode', 'transitionSeconds'];
    if (Object.keys(shot).some((key) => !allowed.includes(key))
      || allowed.some((key) => !Object.hasOwn(shot, key))) {
      throw new RangeError(`Shot ${index} has missing or unknown fields`);
    }

    const at = finite(shot.at, `Shot ${index} start time`);
    const transitionSeconds = finite(shot.transitionSeconds, `Shot ${index} transition`);
    if (at < 0 || at <= previousStart) {
      throw new RangeError('Shot start times must be non-negative and strictly increasing');
    }
    if (!MODES.has(shot.mode)) {
      throw new RangeError(`Unsupported observer mode in shot ${index}: ${String(shot.mode)}`);
    }
    if (transitionSeconds < 0 || transitionSeconds > MAX_TRANSITION_SECONDS) {
      throw new RangeError(`Shot transition must be between 0 and ${MAX_TRANSITION_SECONDS} seconds`);
    }
    previousStart = at;
    return Object.freeze({ at, mode: shot.mode, transitionSeconds });
  }));
}

/**
 * Build a pure time-to-shot mapping. Call sample() with the same simulation
 * time used by the playback timeline; frame rate and wall-clock time do not
 * influence the selected shot or transition progress.
 */
export function createCinemaShotSequence({ shots } = {}) {
  const normalized = normalizeShots(shots);

  function sample(time) {
    finite(time, 'Cinema time');
    if (time < 0) throw new RangeError('Cinema time cannot be negative');

    let index = -1;
    for (let i = 0; i < normalized.length; i += 1) {
      if (normalized[i].at > time) break;
      index = i;
    }
    if (index < 0) {
      return Object.freeze({
        schemaVersion: SCHEMA_VERSION,
        time,
        shotIndex: -1,
        fromMode: null,
        mode: null,
        transitionSeconds: null,
        progress: 0,
        complete: false,
      });
    }

    const shot = normalized[index];
    const previous = normalized[index - 1] ?? null;
    const elapsed = time - shot.at;
    const progress = shot.transitionSeconds === 0
      ? 1
      : smoothstep(elapsed / shot.transitionSeconds);

    return Object.freeze({
      schemaVersion: SCHEMA_VERSION,
      time,
      shotIndex: index,
      fromMode: previous?.mode ?? shot.mode,
      mode: shot.mode,
      transitionSeconds: shot.transitionSeconds,
      progress,
      complete: progress >= 1,
    });
  }

  return Object.freeze({
    shots: normalized,
    sample,
    samplePlayback(snapshot) {
      if (snapshot === null || typeof snapshot !== 'object'
        || !Number.isFinite(snapshot.time) || snapshot.time < 0) {
        throw new TypeError('Playback snapshot must contain a non-negative finite time');
      }
      return sample(snapshot.time);
    },
  });
}
