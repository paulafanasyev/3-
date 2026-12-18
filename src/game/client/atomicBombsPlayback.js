/**
 * Deterministic playback controller for the Atomic Bombs 3.4 visual timeline.
 *
 * Adaptation references (upstream main at 7608d572675e5914dabf0e80f65ffc2593d24f78):
 * - games/atomic-bombs/scripts/core/watch_clock.gd
 *   blob: 0450632f2c9d03260b537ea21667c1c5f490785e
 * - games/atomic-bombs/scripts/core/main.gd
 *   blob: f44a399f3ed87b2dbd4283b45aec4c2e732cbdb9
 *
 * Native JavaScript state reducer; no Godot runtime or GDScript is embedded.
 * Upstream code notice: Copyright (c) 2026 Cryptopiy (MIT).
 * https://github.com/Cryptopiy/Claude-Opus-5.5-Atomic-Bombs/blob/7608d572675e5914dabf0e80f65ffc2593d24f78/LICENSE
 *
 * This is a presentation clock only. It contains no physical simulation data.
 */

export const VISUAL_PLAYBACK_RATES = Object.freeze([
  -4, -2, -1, -0.5, 0.5, 1, 2, 4,
]);

const ACTION_KEYS = Object.freeze({
  play: [],
  pause: [],
  replay: [],
  tick: ['deltaMs'],
  seek: ['timeMs'],
  setRate: ['rate'],
  setLoop: ['enabled'],
  setCinema: ['enabled'],
});

function assertAction(action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) {
    throw new TypeError('Playback action must be an object');
  }
  const allowed = ACTION_KEYS[action.type];
  if (!allowed) throw new TypeError(`Unsupported playback action: ${action.type}`);
  if (Object.keys(action).some((key) => key !== 'type' && !allowed.includes(key))) {
    throw new TypeError('Playback action contains unsupported fields');
  }
}

function freezeState(state) {
  return Object.freeze(state);
}

function clampTime(timeMs, durationMs) {
  return Math.min(durationMs, Math.max(0, timeMs));
}

/**
 * Create immutable playback state for one visual timeline.
 * Rates are signed to support slow motion and reverse review.
 */
export function createVisualPlaybackState(durationMs, options = {}) {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > 120_000) {
    throw new RangeError('durationMs must be in (0, 120000]');
  }
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Playback options must be an object');
  }
  const allowed = new Set(['timeMs', 'playing', 'rate', 'loop', 'cinema']);
  if (Object.keys(options).some((key) => !allowed.has(key))) {
    throw new TypeError('Playback options contain unsupported fields');
  }

  const rate = options.rate ?? 1;
  if (!VISUAL_PLAYBACK_RATES.includes(rate)) {
    throw new RangeError('Unsupported playback rate');
  }
  const timeMs = options.timeMs ?? 0;
  if (!Number.isFinite(timeMs)) throw new RangeError('timeMs must be finite');

  return freezeState({
    durationMs,
    timeMs: clampTime(timeMs, durationMs),
    playing: Boolean(options.playing),
    rate,
    loop: Boolean(options.loop),
    cinema: Boolean(options.cinema),
  });
}

/**
 * Pure reducer. A renderer samples its timeline at the returned timeMs.
 * No wall clock, timer, browser API or accumulated hidden state is used.
 */
export function reduceVisualPlayback(state, action) {
  if (
    !state
    || !Number.isFinite(state.durationMs)
    || state.durationMs <= 0
    || !Number.isFinite(state.timeMs)
    || !VISUAL_PLAYBACK_RATES.includes(state.rate)
  ) {
    throw new TypeError('Pass a state returned by createVisualPlaybackState');
  }
  assertAction(action);

  switch (action.type) {
    case 'play': {
      const atBoundary = state.rate < 0
        ? state.timeMs <= 0
        : state.timeMs >= state.durationMs;
      return freezeState({
        ...state,
        timeMs: atBoundary ? (state.rate < 0 ? state.durationMs : 0) : state.timeMs,
        playing: true,
      });
    }
    case 'pause':
      return freezeState({ ...state, playing: false });
    case 'replay':
      return freezeState({
        ...state,
        timeMs: state.rate < 0 ? state.durationMs : 0,
        playing: true,
      });
    case 'seek': {
      if (!Number.isFinite(action.timeMs)) throw new RangeError('seek timeMs must be finite');
      return freezeState({ ...state, timeMs: clampTime(action.timeMs, state.durationMs) });
    }
    case 'setRate':
      if (!VISUAL_PLAYBACK_RATES.includes(action.rate)) {
        throw new RangeError('Unsupported playback rate');
      }
      return freezeState({ ...state, rate: action.rate });
    case 'setLoop':
      if (typeof action.enabled !== 'boolean') throw new TypeError('loop enabled must be boolean');
      return freezeState({ ...state, loop: action.enabled });
    case 'setCinema':
      if (typeof action.enabled !== 'boolean') throw new TypeError('cinema enabled must be boolean');
      return freezeState({ ...state, cinema: action.enabled });
    case 'tick': {
      if (!Number.isFinite(action.deltaMs) || action.deltaMs < 0) {
        throw new RangeError('tick deltaMs must be finite and non-negative');
      }
      if (!state.playing || action.deltaMs === 0) return state;

      const next = state.timeMs + action.deltaMs * state.rate;
      if (state.loop) {
        const wrapped = ((next % state.durationMs) + state.durationMs) % state.durationMs;
        return freezeState({ ...state, timeMs: wrapped });
      }
      const timeMs = clampTime(next, state.durationMs);
      const reachedEnd = state.rate > 0 && timeMs >= state.durationMs;
      const reachedStart = state.rate < 0 && timeMs <= 0;
      return freezeState({
        ...state,
        timeMs,
        playing: !(reachedEnd || reachedStart),
      });
    }
    default:
      throw new TypeError(`Unsupported playback action: ${action.type}`);
  }
}
