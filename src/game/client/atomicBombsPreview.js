import * as Cesium from 'cesium';
import {
  DEFAULT_VISUAL_TIMELINE,
  sampleVisualTimeline,
} from './atomicBombsTimeline.js';
import {
  createVisualPlaybackState,
  reduceVisualPlayback,
  VISUAL_PLAYBACK_RATES,
} from './atomicBombsPlayback.js';
import { createObservationCameraController } from './atomicBombsCamera.js';

const WIDTH = 720;
const HEIGHT = 360;
const clamp01 = (value) => Math.max(0, Math.min(1, value));

function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0')
    + ':' + String(seconds % 60).padStart(2, '0');
}

function drawPreview(context, playbackState) {
  const frame = sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, playbackState.timeMs);
  const channel = frame.channels;
  const w = WIDTH;
  const h = HEIGHT;
  const cx = w * 0.5;
  const ground = h * 0.88;

  context.clearRect(0, 0, w, h);
  const sky = context.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#071321');
  sky.addColorStop(0.7, '#263342');
  sky.addColorStop(1, '#171d25');
  context.fillStyle = sky;
  context.fillRect(0, 0, w, h);

  for (let i = 0; i < 42; i += 1) {
    const x = (i * 137 + 29) % w;
    const y = (i * 71 + 13) % Math.floor(h * 0.64);
    context.fillStyle = 'rgba(220,232,244,' + (0.18 + (i % 4) * 0.09) + ')';
    context.fillRect(x, y, 2, 2);
  }

  const environment = clamp01(channel.environment ?? 0);
  const horizon = context.createLinearGradient(0, ground - 42, 0, h);
  horizon.addColorStop(0, 'rgba(33,42,48,' + (0.45 + environment * 0.2) + ')');
  horizon.addColorStop(1, 'rgba(8,13,19,0.98)');
  context.fillStyle = horizon;
  context.fillRect(0, ground - 42, w, h - ground + 42);

  const shock = clamp01(channel.shockwave ?? 0);
  if (shock > 0.005) {
    context.beginPath();
    context.ellipse(cx, ground, 18 + shock * 260, 6 + shock * 52, 0, 0, Math.PI * 2);
    context.strokeStyle = 'rgba(222,231,236,' + (0.58 * (1 - shock * 0.45)) + ')';
    context.lineWidth = 3 + shock * 2;
    context.stroke();
  }

  const dust = clamp01(channel.dust ?? 0);
  if (dust > 0.005) {
    const haze = context.createLinearGradient(0, ground - 80, 0, ground + 25);
    haze.addColorStop(0, 'rgba(190,164,133,0)');
    haze.addColorStop(0.65, 'rgba(190,164,133,' + (dust * 0.38) + ')');
    haze.addColorStop(1, 'rgba(112,105,98,' + (dust * 0.22) + ')');
    context.fillStyle = haze;
    context.fillRect(0, ground - 90, w, 120);
  }

  const cloud = clamp01(channel.cloud ?? 0);
  if (cloud > 0.005) {
    const stemTop = ground - 55 - cloud * 104;
    const stemWidth = 12 + cloud * 13;
    context.beginPath();
    context.moveTo(cx - 13, ground);
    context.bezierCurveTo(cx - stemWidth, ground - 38, cx - stemWidth * 0.8, stemTop + 34, cx - 8, stemTop);
    context.lineTo(cx + 8, stemTop);
    context.bezierCurveTo(cx + stemWidth * 0.8, stemTop + 34, cx + stemWidth, ground - 38, cx + 13, ground);
    context.closePath();
    context.fillStyle = 'rgba(113,112,108,' + (0.42 + cloud * 0.3) + ')';
    context.fill();

    const capY = stemTop - 4;
    const capWidth = 24 + cloud * 98;
    const capHeight = 13 + cloud * 26;
    const cap = context.createRadialGradient(cx - capWidth * 0.2, capY - capHeight * 0.2, 3, cx, capY, capWidth);
    cap.addColorStop(0, 'rgba(205,198,183,' + (0.55 + cloud * 0.2) + ')');
    cap.addColorStop(1, 'rgba(72,78,83,' + (0.48 + cloud * 0.2) + ')');
    context.fillStyle = cap;
    context.beginPath();
    context.ellipse(cx, capY, capWidth, capHeight, 0, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 7; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const px = cx + side * (capWidth * (0.28 + (i % 3) * 0.16));
      const py = capY + ((i * 11) % 17) - 5;
      context.beginPath();
      context.ellipse(px, py, 13 + cloud * 11, 9 + cloud * 6, 0, 0, Math.PI * 2);
      context.fillStyle = 'rgba(145,145,138,' + (0.35 + cloud * 0.22) + ')';
      context.fill();
    }
  }

  const fireball = clamp01(channel.fireball ?? 0);
  if (fireball > 0.005) {
    const radius = 4 + fireball * 48;
    const y = ground - 22 - fireball * 74;
    const glow = context.createRadialGradient(cx, y, 1, cx, y, radius * 2.6);
    glow.addColorStop(0, 'rgba(255,248,222,' + (0.92 * fireball) + ')');
    glow.addColorStop(0.28, 'rgba(255,177,91,' + (0.72 * fireball) + ')');
    glow.addColorStop(1, 'rgba(255,112,42,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, y, radius * 2.6, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(cx, y, radius, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255,224,174,' + (0.86 * fireball) + ')';
    context.fill();
  }

  const debris = clamp01(channel.debris ?? 0);
  if (debris > 0.005) {
    for (let i = 0; i < 18; i += 1) {
      const x = cx + (((i * 83) % 180) - 90) * debris;
      const y = ground - ((i * 37) % 135) * debris;
      context.fillStyle = 'rgba(225,174,110,' + (debris * (0.28 + (i % 3) * 0.12)) + ')';
      context.fillRect(x, y, 2 + (i % 2), 2 + (i % 2));
    }
  }

  const flash = clamp01(channel.flash ?? 0);
  if (flash > 0.005) {
    context.fillStyle = 'rgba(255,248,225,' + (flash * 0.72) + ')';
    context.fillRect(0, 0, w, h);
  }

  context.fillStyle = 'rgba(226,234,240,0.78)';
  context.font = '600 13px sans-serif';
  context.fillText('ВИЗУАЛЬНЫЙ ЭСКИЗ · УСЛОВНЫЕ КАНАЛЫ', 18, 25);
  context.fillStyle = 'rgba(226,234,240,0.58)';
  context.font = '12px sans-serif';
  context.fillText(formatTime(playbackState.timeMs) + ' / ' + formatTime(playbackState.durationMs), 18, h - 16);
}

function createGlobePreview(viewer, getChannels) {
  if (!viewer?.scene || !viewer?.dataSources) {
    throw new TypeError('A live Cesium Viewer is required for the 3D preview');
  }

  const dataSource = new Cesium.CustomDataSource('atomic-bombs-visual-preview');
  dataSource.show = false;
  viewer.dataSources.add(dataSource);

  let center = null;
  let panelVisible = false;
  let detailsVisible = false;

  const readChannel = (name) => clamp01(getChannels()[name] ?? 0);
  const property = (callback) => new Cesium.CallbackProperty(callback, false);
  const positionAt = (height) => property(() => (
    center
      ? Cesium.Cartesian3.fromDegrees(center.lon, center.lat, Math.max(0, height()))
      : Cesium.Cartesian3.ZERO
  ));
  const visibleWhen = (channel, threshold = 0.01) => property(
    () => dataSource.show && Boolean(center) && readChannel(channel) > threshold,
  );
  const colorAt = (rgb, alpha) => new Cesium.ColorMaterialProperty(property(
    () => new Cesium.Color(rgb[0], rgb[1], rgb[2], clamp01(alpha())),
  ));
  const radiiAt = (channel, base, spread, zBase, zSpread) => property(() => {
    const value = readChannel(channel);
    const radius = base + spread * value;
    return new Cesium.Cartesian3(radius, radius * 0.92, zBase + zSpread * value);
  });

  const addEllipsoid = ({ id, channel, height, base, spread, zBase, zSpread, color, alpha }) => (
    dataSource.entities.add({
      id,
      position: positionAt(() => height(readChannel(channel))),
      show: visibleWhen(channel),
      ellipsoid: {
        radii: radiiAt(channel, base, spread, zBase, zSpread),
        material: colorAt(color, () => alpha * readChannel(channel)),
        outline: false,
      },
    })
  );

  addEllipsoid({
    id: 'atomic-preview-fireball',
    channel: 'fireball',
    height: (v) => 350 + v * 700,
    base: 180, spread: 620, zBase: 180, zSpread: 620,
    color: [1, 0.48, 0.18], alpha: 0.78,
  });
  addEllipsoid({
    id: 'atomic-preview-stem',
    channel: 'cloud',
    height: (v) => 1_700 + v * 1_200,
    base: 280, spread: 520, zBase: 850, zSpread: 2_500,
    color: [0.47, 0.48, 0.48], alpha: 0.42,
  });
  addEllipsoid({
    id: 'atomic-preview-cap',
    channel: 'cloud',
    height: (v) => 3_200 + v * 2_900,
    base: 420, spread: 1_800, zBase: 250, zSpread: 1_150,
    color: [0.62, 0.62, 0.58], alpha: 0.46,
  });

  dataSource.entities.add({
    id: 'atomic-preview-dust',
    position: positionAt(() => 8),
    show: visibleWhen('dust'),
    ellipse: {
      semiMajorAxis: property(() => 700 + readChannel('dust') * 4_500),
      semiMinorAxis: property(() => (700 + readChannel('dust') * 4_500) * 0.94),
      height: 8,
      material: colorAt([0.62, 0.52, 0.42], () => 0.16 * readChannel('dust')),
      outline: false,
    },
  });

  dataSource.entities.add({
    id: 'atomic-preview-shock-ring',
    position: positionAt(() => 14),
    show: visibleWhen('shockwave'),
    ellipse: {
      semiMajorAxis: property(() => 500 + readChannel('shockwave') * 5_500),
      semiMinorAxis: property(() => (500 + readChannel('shockwave') * 5_500) * 0.98),
      height: 14,
      material: Cesium.Color.TRANSPARENT,
      outline: true,
      outlineColor: property(() => Cesium.Color.WHITE.withAlpha(0.54 * readChannel('shockwave'))),
      outlineWidth: 2,
    },
  });

  function sync() {
    dataSource.show = Boolean(center && panelVisible && detailsVisible);
    viewer.scene.requestRender();
  }

  return {
    setCenter(point) {
      if (point === null) {
        center = null;
      } else if (
        !point || !Number.isFinite(point.lon) || !Number.isFinite(point.lat)
        || point.lon < -180 || point.lon > 180 || point.lat < -90 || point.lat > 90
      ) {
        throw new TypeError('3D preview center must be a valid longitude/latitude pair');
      } else {
        center = { lon: point.lon, lat: point.lat };
      }
      sync();
    },
    setPanelVisible(visible) {
      panelVisible = Boolean(visible);
      sync();
    },
    setDetailsVisible(visible) {
      detailsVisible = Boolean(visible);
      sync();
    },
    snapshot() {
      const time = viewer.clock.currentTime;
      const entities = dataSource.entities.values;
      const positionsReady = entities.filter((entity) => (
        entity.position?.getValue?.(time) instanceof Cesium.Cartesian3
      )).length;
      const geometryReady = entities.filter((entity) => (
        entity.ellipsoid?.radii?.getValue?.(time) instanceof Cesium.Cartesian3
        || Number.isFinite(entity.ellipse?.semiMajorAxis?.getValue?.(time))
      )).length;
      return Object.freeze({
        visible: dataSource.show,
        entityCount: entities.length,
        positionsReady,
        geometryReady,
        center: center ? Object.freeze({ ...center }) : null,
      });
    },
    destroy() {
      dataSource.show = false;
      viewer.dataSources.remove(dataSource, true);
      viewer.scene.requestRender();
    },
  };
}

export function createAtomicBombsPreview({ root, viewer }) {
  if (!root || typeof root.appendChild !== 'function') {
    throw new TypeError('Preview root must be a DOM element');
  }
  let state = createVisualPlaybackState(DEFAULT_VISUAL_TIMELINE.durationMs);
  let returnCameraHeight = null;
  const cameraController = createObservationCameraController({
    capture() {
      const pose = {
        position: Cesium.Cartesian3.clone(viewer.camera.positionWC),
        direction: Cesium.Cartesian3.clone(viewer.camera.directionWC),
        up: Cesium.Cartesian3.clone(viewer.camera.upWC),
      };
      returnCameraHeight = viewer.camera.positionCartographic?.height ?? null;
      return pose;
    },
    applyPreset(mode, point, preset) {
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(point.lon, point.lat, preset.height),
        orientation: {
          heading: preset.heading,
          pitch: preset.pitch,
          roll: preset.roll,
        },
      });
      viewer.scene.requestRender();
    },
    restore(pose) {
      viewer.camera.setView({
        destination: pose.position,
        orientation: { direction: pose.direction, up: pose.up },
      });
      returnCameraHeight = null;
      viewer.scene.requestRender();
    },
  });
  const cameraSnapshot = () => {
    const camera = cameraController.snapshot();
    return Object.freeze({
      ...camera,
      height: Number.isFinite(viewer.camera.positionCartographic?.height)
        ? viewer.camera.positionCartographic.height
        : null,
      returnHeight: returnCameraHeight,
    });
  };
  const globePreview = createGlobePreview(viewer, () => sampleVisualTimeline(DEFAULT_VISUAL_TIMELINE, state.timeMs).channels);

  const style = document.createElement('style');
  style.textContent = [
    '.k-ab-preview{margin:10px 0 12px;border:1px solid rgba(137,165,190,.32);border-radius:10px;background:rgba(4,12,22,.55);overflow:hidden}',
    '.k-ab-preview summary{padding:10px 12px;color:#e7edf5;font-weight:700;cursor:pointer;list-style-position:inside}',
    '.k-ab-preview__body{display:grid;gap:8px;padding:0 10px 10px}',
    '.k-ab-preview canvas{display:block;width:100%;height:auto;aspect-ratio:2/1;border:1px solid rgba(186,204,219,.2);border-radius:7px;background:#071321}',
    '.k-ab-preview__controls{display:flex;flex-wrap:wrap;align-items:center;gap:7px}',
    '.k-ab-preview button{min-width:92px}',
    '.k-ab-preview__time{margin-left:auto;color:#c7d5e3;font:600 11px ui-monospace,monospace}',
    '.k-ab-preview input[type=range]{width:100%;padding:0;accent-color:#d6a052}',
    '.k-ab-preview__options{display:flex;flex-wrap:wrap;gap:12px;align-items:center}',
    '.k-ab-preview__options label{display:flex;align-items:center;gap:6px;margin:0;font-size:11px}',
    '.k-ab-preview__options select{width:auto;min-width:82px;padding:5px}',
    '.k-ab-preview__options input[type=checkbox]{width:auto;padding:0}',
    '.k-ab-preview__camera{display:flex;flex-wrap:wrap;align-items:center;gap:7px}',
    '.k-ab-preview__camera button{min-width:68px}',
    '.k-ab-preview__camera button[aria-pressed=true]{border-color:rgba(228,183,112,.85);background:rgba(120,82,35,.42)}',
    '.k-ab-preview__camera-status{margin:0;color:#aebbd0;font-size:10px}',
    '.k-ab-preview__note{margin:0;color:#9baabd;font-size:10px;line-height:1.35}',
    '.k-ab-preview.is-cinema canvas{border-color:rgba(228,183,112,.75)}',
  ].join('');
  const element = document.createElement('section');
  element.className = 'k-ab-preview';
  element.innerHTML = [
    '<details data-preview-details>',
    '<summary>Предпросмотр анимации и шкалы времени</summary>',
    '<div class="k-ab-preview__body">',
    '<canvas data-preview-canvas width="' + WIDTH + '" height="' + HEIGHT + '" aria-label="Условная художественная анимация"></canvas>',
    '<div class="k-ab-preview__controls">',
    '<button type="button" data-preview-play>Воспроизвести</button>',
    '<button type="button" data-preview-replay>Сначала</button>',
    '<span class="k-ab-preview__time" data-preview-time>00:00 / 00:24</span>',
    '</div>',
    '<input type="range" min="0" max="' + DEFAULT_VISUAL_TIMELINE.durationMs + '" step="100" value="0" data-preview-seek aria-label="Позиция воспроизведения">',
    '<div class="k-ab-preview__options">',
    '<label>Скорость <select data-preview-rate aria-label="Скорость воспроизведения">',
    VISUAL_PLAYBACK_RATES.map((rate) => '<option value="' + rate + '"' + (rate === 1 ? ' selected' : '') + '>' + String(rate).replace('-', '−') + '×</option>').join(''),
    '</select></label>',
    '<label><input type="checkbox" data-preview-loop> Цикл</label>',
    '<label><input type="checkbox" data-preview-cinema> Кино-режим</label>',
    '</div>',
    '<div class="k-ab-preview__camera" role="group" aria-label="Ракурс камеры наблюдения">',
    '<button type="button" data-preview-camera="overview" aria-pressed="false">План</button>',
    '<button type="button" data-preview-camera="observer" aria-pressed="false">Наблюдение</button>',
    '<button type="button" data-preview-camera="cinema" aria-pressed="false">Киноракурс</button>',
    '<button type="button" data-preview-camera="restore" aria-pressed="false">Вернуть</button>',
    '</div>',
    '<p class="k-ab-preview__camera-status" data-preview-camera-status role="status" aria-live="polite">Ракурсы доступны после выбора города.</p>',
    '<p class="k-ab-preview__note">Тестовая художественная композиция на нормированных визуальных каналах. Она не рассчитывает физические параметры и не задаёт реальный масштаб.</p>',
    '</div>',
    '</details>',
  ].join('');
  root.appendChild(style);
  root.appendChild(element);

  const details = element.querySelector('[data-preview-details]');
  const canvas = element.querySelector('[data-preview-canvas]');
  const context = canvas.getContext('2d');
  if (!context) {
    element.remove();
    style.remove();
    throw new Error('2D canvas context is unavailable');
  }

  const playButton = element.querySelector('[data-preview-play]');
  const replayButton = element.querySelector('[data-preview-replay]');
  const seek = element.querySelector('[data-preview-seek]');
  const rate = element.querySelector('[data-preview-rate]');
  const loop = element.querySelector('[data-preview-loop]');
  const cinema = element.querySelector('[data-preview-cinema]');
  const timeLabel = element.querySelector('[data-preview-time]');
  const cameraStatus = element.querySelector('[data-preview-camera-status]');
  const cameraButtons = [...element.querySelectorAll('[data-preview-camera]')];

  let frameId = 0;
  let previousFrameTime = null;
  let destroyed = false;

  const stopFrame = () => {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    previousFrameTime = null;
  };

  const render = () => {
    if (destroyed) return;
    drawPreview(context, state);
    viewer.scene.requestRender();
    seek.value = String(Math.round(state.timeMs));
    timeLabel.textContent = formatTime(state.timeMs) + ' / ' + formatTime(state.durationMs);
    playButton.textContent = state.playing ? 'Пауза' : 'Воспроизвести';
    element.dataset.previewTimeMs = String(Math.round(state.timeMs));
    element.dataset.previewPlaying = String(state.playing);
    const cameraState = cameraController.snapshot();
    const cameraLabels = {
      original: 'Исходный ракурс камеры восстановлен.',
      overview: 'План: общий вид выбранной точки.',
      observer: 'Наблюдение: наклонный обзор выбранной точки.',
      cinema: 'Киноракурс: низкий художественный ракурс.',
    };
    for (const button of cameraButtons) {
      const mode = button.dataset.previewCamera;
      button.disabled = !cameraState.center
        || (mode === 'restore' && cameraState.mode === 'original');
      button.setAttribute('aria-pressed', String(mode === cameraState.mode));
    }
    cameraStatus.textContent = cameraState.center
      ? (cameraLabels[cameraState.mode] || 'Выберите ракурс камеры.')
      : 'Ракурсы доступны после выбора города.';
  };

  const advance = (now) => {
    frameId = 0;
    if (destroyed || !state.playing) return;
    if (previousFrameTime !== null) {
      const deltaMs = Math.max(0, Math.min(250, now - previousFrameTime));
      state = reduceVisualPlayback(state, { type: 'tick', deltaMs });
    }
    previousFrameTime = now;
    render();
    if (state.playing) frameId = requestAnimationFrame(advance);
    else previousFrameTime = null;
  };

  const start = () => {
    if (frameId) return;
    previousFrameTime = null;
    frameId = requestAnimationFrame(advance);
  };

  playButton.addEventListener('click', () => {
    if (state.playing) {
      state = reduceVisualPlayback(state, { type: 'pause' });
      stopFrame();
    } else {
      state = reduceVisualPlayback(state, { type: 'play' });
      start();
    }
    render();
  });

  replayButton.addEventListener('click', () => {
    state = reduceVisualPlayback(state, { type: 'replay' });
    start();
    render();
  });

  seek.addEventListener('input', () => {
    state = reduceVisualPlayback(state, { type: 'seek', timeMs: Number(seek.value) });
    render();
  });

  rate.addEventListener('change', () => {
    const nextRate = Number(rate.value);
    state = reduceVisualPlayback(state, { type: 'setRate', rate: nextRate });
    render();
  });

  loop.addEventListener('change', () => {
    state = reduceVisualPlayback(state, { type: 'setLoop', enabled: loop.checked });
    render();
  });

  cinema.addEventListener('change', () => {
    state = reduceVisualPlayback(state, { type: 'setCinema', enabled: cinema.checked });
    element.classList.toggle('is-cinema', state.cinema);
    render();
  });

  for (const button of cameraButtons) {
    button.addEventListener('click', () => {
      try {
        if (button.dataset.previewCamera === 'restore') cameraController.restore();
        else cameraController.setPreset(button.dataset.previewCamera);
        render();
      } catch (error) {
        cameraStatus.textContent = error.message || 'Не удалось изменить ракурс камеры.';
      }
    });
  }

  details.addEventListener('toggle', () => {
    globePreview.setDetailsVisible(details.open);
    if (!details.open && state.playing) {
      state = reduceVisualPlayback(state, { type: 'pause' });
      stopFrame();
      render();
    }
  });

  render();

  return {
    element,
    setLocation(point) {
      cameraController.setCenter(point);
      globePreview.setCenter(point);
      render();
    },
    setVisible(visible) { globePreview.setPanelVisible(visible); },
    snapshot() {
      return Object.freeze({
        ...state,
        globe: globePreview.snapshot(),
        camera: cameraSnapshot(),
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopFrame();
      cameraController.destroy();
      globePreview.destroy();
      element.remove();
      style.remove();
    },
  };
}
