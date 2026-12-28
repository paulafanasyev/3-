/**
 * Connects the deterministic Cinema shot sequence to Kupol's Cesium camera
 * controller and playback timeline. The caller owns the animation loop.
 *
 * Behavioral reference (read-only):
 * Cryptopiy/Claude-Opus-5.5-Atomic-Bombs upstream main
 * 7608d572675e5914dabf0e80f65ffc2593d24f78
 * - games/atomic-bombs/scripts/video/video_director.gd
 *   blob 41ecbc9d71cd80b7a50de8bc9df0f4c0cf07aabe
 * - games/atomic-bombs/scripts/video/replay_camera.gd
 *   blob cef96ac28d52187feb19a763fc64e3fa6ebf95ae
 *
 * Independently authored for JavaScript/Cesium. No Godot code, scenes,
 * shaders, assets, target coordinates or operational controls are included.
 */

function requireMethod(value, name, label) {
  if (!value || typeof value[name] !== 'function') {
    throw new TypeError(`${label} must expose ${name}()`);
  }
}

/**
 * Bind a Cinema sequence to a Cesium camera controller.
 *
 * Call sync() after each host timeline advance. Call seek() for discontinuous
 * timeline seeks: it snaps the camera to the shot at the requested time rather
 * than leaving an obsolete Cesium flight in progress. Normal shot crossings
 * use the transition duration defined by that shot.
 */
export function createCinemaPlaybackBinding({ sequence, cameraController } = {}) {
  requireMethod(sequence, 'samplePlayback', 'Cinema sequence');
  requireMethod(cameraController, 'setMode', 'Camera controller');

  let lastShotIndex = null;
  let lastMode = null;

  function sync(snapshot, { discontinuity = false } = {}) {
    if (typeof discontinuity !== 'boolean') {
      throw new TypeError('discontinuity must be a boolean');
    }
    const shot = sequence.samplePlayback(snapshot);

    if (shot.mode === null) {
      lastShotIndex = -1;
      lastMode = null;
      return shot;
    }

    const changed = shot.shotIndex !== lastShotIndex || shot.mode !== lastMode;
    if (changed || discontinuity) {
      cameraController.setMode(shot.mode, {
        duration: discontinuity ? 0 : shot.transitionSeconds,
      });
    }

    lastShotIndex = shot.shotIndex;
    lastMode = shot.mode;
    return shot;
  }

  function advance(timeline, deltaSeconds) {
    requireMethod(timeline, 'advance', 'Playback timeline');
    const snapshot = timeline.advance(deltaSeconds);
    return Object.freeze({ snapshot, shot: sync(snapshot) });
  }

  function seek(timeline, time) {
    requireMethod(timeline, 'seek', 'Playback timeline');
    const snapshot = timeline.seek(time);
    return Object.freeze({ snapshot, shot: sync(snapshot, { discontinuity: true }) });
  }

  function restore(timeline, savedSnapshot) {
    requireMethod(timeline, 'restore', 'Playback timeline');
    const snapshot = timeline.restore(savedSnapshot);
    return Object.freeze({ snapshot, shot: sync(snapshot, { discontinuity: true }) });
  }

  function reset() {
    cameraController.cancelTransition?.();
    lastShotIndex = null;
    lastMode = null;
  }

  return Object.freeze({ sync, advance, seek, restore, reset });
}
