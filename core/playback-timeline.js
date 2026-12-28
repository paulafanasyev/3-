/**
 * Deterministic browser playback transport for Kupol's educational visual timeline.
 *
 * Behavioral references (read-only):
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
 * upstream main: 7608d572675e5914dabf0e80f65ffc2593d24f78
 * - games/atomic-bombs/scripts/video/video_director.gd
 *   blob: 41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe
 * - games/atomic-bombs/scripts/video/replay_camera.gd
 *   blob: cef96ac28d52187feb19a763fc64e3fa6ebf95ae
 *
 * This module is independently authored. The host owns its frame loop and
 * applies the returned time to the visual simulation; no Godot runtime,
 * weapon control, targeting, or real-world operational data is involved.
 */

export const PLAYBACK_TIMELINE_SCHEMA = 1;
export const PLAYBACK_RATES = Object.freeze([0.25, 0.5, 1, 2, 4]);

function finite(value, label) {
  if (!Number.isFinite(value)) throw new TypeError(`${label} must be finite`);
  return value;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function validateRate(rate) {
  finite(rate, 'Playback rate');
  if (!PLAYBACK_RATES.includes(rate)) {
    throw new RangeError(`Unsupported playback rate: ${String(rate)}`);
  }
  return rate;
}

function validateDuration(duration) {
  finite(duration, 'Timeline duration');
  if (duration <= 0) throw new RangeError('Timeline duration must be greater than zero');
  return duration;
}

function freezeSnapshot(state) {
  return Object.freeze({
    schemaVersion: PLAYBACK_TIMELINE_SCHEMA,
    time: state.time,
    duration: state.duration,
    rate: state.rate,
    paused: state.paused,
  });
}

/**
 * Create a deterministic transport. advance() is called by the host's own
 * animation loop, which makes pause, seek and replay independent of wall time.
 */
export function createPlaybackTimeline({
  duration,
  time = 0,
  rate = 1,
  paused = true,
} = {}) {
  const end = validateDuration(duration);
  finite(time, 'Timeline time');
  validateRate(rate);
  if (typeof paused !== 'boolean') throw new TypeError('Paused must be a boolean');

  let state = {
    time: clamp(time, 0, end),
    duration: end,
    rate,
    paused: paused || time >= end,
  };

  const snapshot = () => freezeSnapshot(state);

  return Object.freeze({
    snapshot,

    play() {
      if (state.time >= state.duration) state.time = 0;
      state.paused = false;
      return snapshot();
    },

    pause() {
      state.paused = true;
      return snapshot();
    },

    toggle() {
      return state.paused ? this.play() : this.pause();
    },

    setRate(nextRate) {
      state.rate = validateRate(nextRate);
      return snapshot();
    },

    seek(nextTime) {
      finite(nextTime, 'Seek time');
      state.time = clamp(nextTime, 0, state.duration);
      if (state.time >= state.duration) state.paused = true;
      return snapshot();
    },

    advance(deltaSeconds) {
      finite(deltaSeconds, 'Frame delta');
      if (deltaSeconds < 0) throw new RangeError('Frame delta cannot be negative');
      if (!state.paused && deltaSeconds > 0) {
        state.time = Math.min(state.duration, state.time + deltaSeconds * state.rate);
        if (state.time >= state.duration) state.paused = true;
      }
      return snapshot();
    },

    restore(saved) {
      if (saved === null || typeof saved !== 'object' || Array.isArray(saved)) {
        throw new TypeError('Playback snapshot must be an object');
      }
      const keys = ['schemaVersion', 'time', 'duration', 'rate', 'paused'];
      if (Object.keys(saved).some((key) => !keys.includes(key))
        || keys.some((key) => !Object.hasOwn(saved, key))) {
        throw new RangeError('Playback snapshot has missing or unknown fields');
      }
      if (saved.schemaVersion !== PLAYBACK_TIMELINE_SCHEMA) {
        throw new RangeError('Unsupported playback snapshot schema');
      }
      if (saved.duration !== state.duration) {
        throw new RangeError('Playback snapshot duration does not match this timeline');
      }
      finite(saved.time, 'Snapshot time');
      validateRate(saved.rate);
      if (typeof saved.paused !== 'boolean') {
        throw new TypeError('Snapshot paused must be a boolean');
      }
      state = {
        ...state,
        time: clamp(saved.time, 0, state.duration),
        rate: saved.rate,
        paused: saved.paused || saved.time >= state.duration,
      };
      return snapshot();
    },
  });
}
