const PRESETS = Object.freeze({
  overview: Object.freeze({ height: 14000, heading: 0, pitch: -Math.PI / 2, roll: 0 }),
  observer: Object.freeze({ height: 6200, heading: Math.PI / 8, pitch: -Math.PI / 4, roll: 0 }),
  cinema: Object.freeze({ height: 2600, heading: -Math.PI / 3, pitch: -Math.PI / 12, roll: 0 }),
});

export const OBSERVATION_CAMERA_PRESETS = PRESETS;

function normalizedCenter(point) {
  if (
    !point
    || !Number.isFinite(point.lon)
    || !Number.isFinite(point.lat)
    || point.lon < -180 || point.lon > 180
    || point.lat < -90 || point.lat > 90
  ) {
    throw new TypeError('Camera center must be a valid longitude/latitude pair');
  }
  return Object.freeze({ lon: point.lon, lat: point.lat });
}

function sameCenter(a, b) {
  return a?.lon === b?.lon && a?.lat === b?.lat;
}

/**
 * Adapter-based camera state machine. The host supplies Cesium camera calls;
 * this module owns validated, deterministic observation modes only.
 */
export function createObservationCameraController(adapter) {
  if (
    !adapter
    || typeof adapter.capture !== 'function'
    || typeof adapter.applyPreset !== 'function'
    || typeof adapter.restore !== 'function'
  ) {
    throw new TypeError('Camera adapter must provide capture, applyPreset and restore');
  }

  let state = Object.freeze({ mode: 'original', center: null });
  let returnPose = null;
  let destroyed = false;

  function ensureActive() {
    if (destroyed) throw new Error('Camera controller has been destroyed');
  }

  function snapshot() {
    return Object.freeze({
      mode: state.mode,
      center: state.center ? Object.freeze({ ...state.center }) : null,
      hasReturnPose: returnPose !== null,
    });
  }

  function restore() {
    ensureActive();
    if (state.mode !== 'original' && returnPose !== null) {
      adapter.restore(returnPose);
    }
    state = Object.freeze({ mode: 'original', center: state.center });
    returnPose = null;
    return snapshot();
  }

  return Object.freeze({
    setCenter(point) {
      ensureActive();
      if (point === null) {
        restore();
        state = Object.freeze({ mode: 'original', center: null });
        return snapshot();
      }
      const center = normalizedCenter(point);
      if (sameCenter(state.center, center)) return snapshot();
      state = Object.freeze({ mode: state.mode, center });
      if (state.mode !== 'original') {
        adapter.applyPreset(state.mode, center, PRESETS[state.mode]);
      }
      return snapshot();
    },

    setPreset(mode) {
      ensureActive();
      if (!Object.hasOwn(PRESETS, mode)) {
        throw new RangeError('Unsupported observation camera preset: ' + String(mode));
      }
      if (!state.center) {
        throw new Error('Select a location before changing the observation camera');
      }
      if (state.mode === 'original') returnPose = adapter.capture();
      state = Object.freeze({ mode, center: state.center });
      adapter.applyPreset(mode, state.center, PRESETS[mode]);
      return snapshot();
    },

    restore,

    snapshot,

    destroy() {
      if (destroyed) return;
      restore();
      destroyed = true;
      state = Object.freeze({ mode: 'original', center: null });
    },
  });
}
