/**
 * Cesium adapter for the independent Kupol viewer-state contract.
 * Source behavior reference: Cryptopiy/Claude-Opus-5.5-Atomic-Bombs
 * upstream main 7608d572675e5914dabf0e80f65ffc2593d24f78
 * source games/atomic-bombs/scripts/core/game.gd
 * blob 08a811fccf018a57a4b1c1d75b06c6bc7a510bf7
 * Independently authored; no upstream code or assets copied.
 */
import { serializeViewerState } from './viewer-state.js';

const QUALITY_RESOLUTION_SCALE = Object.freeze({
  low: 0.75, medium: 1, high: 1.25, cinematic: 1.5,
});

export function applyViewerStateToCesium(
  viewer,
  state,
  { onHudVisibilityChange = () => {} } = {},
) {
  if (!viewer || typeof viewer !== 'object' || !viewer.clock || !viewer.scene) {
    throw new TypeError('A Cesium Viewer with clock and scene is required');
  }
  if (typeof onHudVisibilityChange !== 'function') {
    throw new TypeError('onHudVisibilityChange must be a function');
  }

  serializeViewerState(state);
  const resolutionScale = QUALITY_RESOLUTION_SCALE[state.quality];
  viewer.resolutionScale = resolutionScale;
  viewer.clock.shouldAnimate = !state.paused;
  viewer.clock.multiplier = state.playbackRate;
  onHudVisibilityChange(state.hudVisible);
  if (typeof viewer.scene.requestRender === 'function') viewer.scene.requestRender();

  return Object.freeze({
    resolutionScale,
    shouldAnimate: viewer.clock.shouldAnimate,
    playbackRate: viewer.clock.multiplier,
    hudVisible: state.hudVisible,
  });
}
