/**
 * Browser-native Cesium camera mode controller for the Kupol range.
 *
 * Behavioral references (read-only inventory; no source code copied):
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
 * upstream main: 7608d572675e5914dabf0e80f65ffc2593d24f78
 * - games/atomic-bombs/scripts/video/replay_camera.gd
 *   blob: cef96ac28d52187feb19a763fc64e3fa6ebf95ae
 * - games/atomic-bombs/scripts/video/video_director.gd
 *   blob: 41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe
 * - games/atomic-bombs/scripts/video/video_cameras.gd
 *   blob: ec4bf119565d91308c223001142350491d1ae2df
 *
 * This is an independently authored observer-view implementation. It does
 * not port target anchors, overpressure framing, weapon controls, GDScript,
 * Godot scenes, shaders, or non-code assets. See the source-rebuild inventory
 * and ASSET_RIGHTS_AUDIT.md for provenance and license boundaries.
 */

export const CESIUM_CAMERA_MODES = Object.freeze([
  'overview',
  'free',
  'cinematic',
]);
export const CESIUM_CAMERA_SNAPSHOT_SCHEMA = 1;
export const DEFAULT_CAMERA_TRANSITION_SECONDS = 1.25;

const MODE_SET = new Set(CESIUM_CAMERA_MODES);
const FRUSTUM_FIELDS = Object.freeze([
  'fov',
  'near',
  'far',
  'aspectRatio',
  'xOffset',
  'yOffset',
]);

function assertRecord(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
}

function assertMode(mode) {
  if (!MODE_SET.has(mode)) {
    throw new RangeError(`Unsupported Cesium camera mode: ${String(mode)}`);
  }
}

function copyVector3(value, label) {
  assertRecord(value, label);
  const vector = { x: value.x, y: value.y, z: value.z };
  if (![vector.x, vector.y, vector.z].every(Number.isFinite)) {
    throw new TypeError(`${label} must contain finite x, y and z values`);
  }
  if (vector.x ** 2 + vector.y ** 2 + vector.z ** 2 <= 1e-18) {
    throw new RangeError(`${label} must be a non-zero vector`);
  }
  return Object.freeze(vector);
}

function normalizePose(value, label = 'Camera pose') {
  assertRecord(value, label);
  return Object.freeze({
    position: copyVector3(value.position, `${label}.position`),
    direction: copyVector3(value.direction, `${label}.direction`),
    up: copyVector3(value.up, `${label}.up`),
  });
}

function readWorldPose(camera) {
  return normalizePose({
    position: camera.positionWC ?? camera.position,
    direction: camera.directionWC ?? camera.direction,
    up: camera.upWC ?? camera.up,
  }, 'Cesium camera pose');
}

function captureFrustum(camera) {
  const result = {};
  const frustum = camera.frustum;
  if (!frustum || typeof frustum !== 'object') return Object.freeze(result);
  for (const field of FRUSTUM_FIELDS) {
    const value = frustum[field];
    if (Number.isFinite(value)) result[field] = value;
  }
  return Object.freeze(result);
}

function normalizeFrustum(value) {
  assertRecord(value, 'Camera snapshot frustum');
  const result = {};
  for (const [field, number] of Object.entries(value)) {
    if (!FRUSTUM_FIELDS.includes(field)) {
      throw new RangeError(`Unknown camera frustum field: ${field}`);
    }
    if (!Number.isFinite(number)) {
      throw new TypeError(`Camera frustum field ${field} must be finite`);
    }
    result[field] = number;
  }
  return Object.freeze(result);
}

function normalizeSnapshot(value) {
  assertRecord(value, 'Camera snapshot');
  const allowed = ['schemaVersion', 'mode', 'pose', 'frustum'];
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new RangeError(`Unknown camera snapshot field: ${key}`);
  }
  for (const key of allowed) {
    if (!Object.hasOwn(value, key)) throw new RangeError(`Missing camera snapshot field: ${key}`);
  }
  if (value.schemaVersion !== CESIUM_CAMERA_SNAPSHOT_SCHEMA) {
    throw new RangeError(`Unsupported camera snapshot schema: ${String(value.schemaVersion)}`);
  }
  assertMode(value.mode);
  return Object.freeze({
    schemaVersion: CESIUM_CAMERA_SNAPSHOT_SCHEMA,
    mode: value.mode,
    pose: normalizePose(value.pose, 'Camera snapshot pose'),
    frustum: normalizeFrustum(value.frustum),
  });
}

function validateDuration(duration) {
  if (!Number.isFinite(duration) || duration < 0 || duration > 30) {
    throw new RangeError('Camera transition duration must be between 0 and 30 seconds');
  }
  return duration;
}

function requestRender(viewer) {
  if (typeof viewer.scene?.requestRender === 'function') {
    viewer.scene.requestRender();
  }
}

function applyFrustum(camera, values) {
  if (!camera.frustum || typeof camera.frustum !== 'object') return;
  for (const [field, value] of Object.entries(values)) {
    camera.frustum[field] = value;
  }
}

/** Fixed easing curve so repeated camera transitions use the same time mapping. */
export function cesiumCameraEaseInOut(time) {
  const t = Math.min(1, Math.max(0, time));
  return t * t * (3 - 2 * t);
}

/**
 * Controls only observer viewpoints in an existing Cesium Viewer.
 *
 * Presets are caller-provided Cartesian3-compatible poses. No location,
 * target, weapon or range-placement data is embedded in this controller.
 */
export class CesiumCameraController {
  constructor(viewer, {
    presets = {},
    initialMode = 'free',
    transitionSeconds = DEFAULT_CAMERA_TRANSITION_SECONDS,
    onModeChange = () => {},
  } = {}) {
    if (!viewer || typeof viewer !== 'object' || !viewer.camera
      || typeof viewer.camera.setView !== 'function' || !viewer.scene) {
      throw new TypeError('A Cesium Viewer with camera.setView and scene is required');
    }
    assertMode(initialMode);
    validateDuration(transitionSeconds);
    if (typeof onModeChange !== 'function') {
      throw new TypeError('onModeChange must be a function');
    }
    assertRecord(presets, 'Camera presets');

    const normalizedPresets = {};
    for (const [mode, pose] of Object.entries(presets)) {
      assertMode(mode);
      if (mode === 'free') throw new RangeError('The free camera mode cannot have a preset');
      normalizedPresets[mode] = normalizePose(pose, `Camera preset ${mode}`);
    }
    if (initialMode !== 'free' && !normalizedPresets[initialMode]) {
      throw new RangeError(`Missing camera preset for initial mode: ${initialMode}`);
    }

    this.viewer = viewer;
    this.presets = Object.freeze(normalizedPresets);
    this.transitionSeconds = transitionSeconds;
    this.onModeChange = onModeChange;
    this.mode = initialMode;
  }

  /** Return the current observer pose and supported perspective frustum values. */
  snapshot() {
    return Object.freeze({
      schemaVersion: CESIUM_CAMERA_SNAPSHOT_SCHEMA,
      mode: this.mode,
      pose: readWorldPose(this.viewer.camera),
      frustum: captureFrustum(this.viewer.camera),
    });
  }

  /** Change observer mode. Free mode leaves the current view where it is. */
  setMode(mode, { duration = this.transitionSeconds } = {}) {
    assertMode(mode);
    validateDuration(duration);
    if (mode !== 'free' && !this.presets[mode]) {
      throw new RangeError(`No camera preset configured for mode: ${mode}`);
    }

    const camera = this.viewer.camera;
    if (typeof camera.cancelFlight === 'function') camera.cancelFlight();

    if (mode !== 'free') {
      this.#applyPose(this.presets[mode], duration);
    }
    this.mode = mode;
    this.onModeChange(mode);
    requestRender(this.viewer);
    return this.mode;
  }

  /** Restore a complete, validated snapshot captured by this controller. */
  restore(snapshot, { duration = 0 } = {}) {
    const saved = normalizeSnapshot(snapshot);
    validateDuration(duration);
    if (saved.mode !== 'free' && !this.presets[saved.mode]) {
      throw new RangeError(`No camera preset configured for restored mode: ${saved.mode}`);
    }

    const camera = this.viewer.camera;
    if (typeof camera.cancelFlight === 'function') camera.cancelFlight();
    this.#applyPose(saved.pose, duration, saved.frustum);
    this.mode = saved.mode;
    this.onModeChange(saved.mode);
    requestRender(this.viewer);
    return this.mode;
  }

  /** Cancel any active Cesium flight without changing the current mode. */
  cancelTransition() {
    if (typeof this.viewer.camera.cancelFlight === 'function') {
      this.viewer.camera.cancelFlight();
    }
    requestRender(this.viewer);
  }

  #applyPose(pose, duration, frustum = {}) {
    const camera = this.viewer.camera;
    const flight = duration > 0 && typeof camera.flyTo === 'function';
    if (flight) {
      applyFrustum(camera, frustum);
      camera.flyTo({
        destination: pose.position,
        orientation: {
          direction: pose.direction,
          up: pose.up,
        },
        duration,
        easingFunction: cesiumCameraEaseInOut,
        complete: () => {
          applyFrustum(camera, frustum);
          requestRender(this.viewer);
        },
      });
      return;
    }

    camera.setView({
      destination: pose.position,
      orientation: {
        direction: pose.direction,
        up: pose.up,
      },
    });
    applyFrustum(camera, frustum);
  }
}
