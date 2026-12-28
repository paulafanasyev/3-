// Клиент «Купола» на CesiumJS. Земля та же, что в God's Eye View: Google Photorealistic
// 3D Tiles (спутниковые снимки и 3D-здания от орбиты до улицы), без ключа Google —
// глобус Cesium: встроенный снимок Natural Earth (работает без ключей и интернета),
// поверх него спутник Cesium ion или OpenStreetMap (imagery.js). Игровые слои ложатся поверх (layers.js).
import * as Cesium from 'cesium';
import './hud.css';
import { createCellGeometry } from './geometry.js';
import { createWorldLayers } from './layers.js';
import { createHud } from './hud.js';
import { connectGame } from './net.js';
import { createLiveLayers } from './liveLayers.js';
import { openBattle } from './battle/hud.js';
import { unitPortrait } from './icons.js';
import { addFallbackImagery, SOURCE_TOAST } from './imagery.js';
import { attachCameraFlight } from './cameraFlight.js';
import { attachCameraZoom } from './cameraZoom.js';
import { attachPerfGovernor } from './perfGovernor.js';
import { createNuclearRange } from './nuclear-range.js';
import { isShamed, triggerShame } from './shame.js';
import { NUKE_BAN_ERROR } from '../nuclearBan.js';
import { errorText } from '../i18n/ru.js';

const START_VIEW = { lon: -98, lat: 22, height: 7_500_000 };
/** Кому сообщить, что верхний слой подложки отвалился уже после старта (ставит bootKupol). */
let onImageryChange = () => {};

async function createViewer(container) {
  const cesiumToken = import.meta.env.CESIUM_ION_TOKEN;
  if (cesiumToken) Cesium.Ion.defaultAccessToken = cesiumToken;
  const googleApiKey = import.meta.env.GOOGLE_MAPS_API_KEY;
  if (googleApiKey) Cesium.GoogleMaps.defaultApiKey = googleApiKey;

  const credits = document.createElement('div');
  credits.id = 'cesium-credits';
  document.body.appendChild(credits);
  const viewer = new Cesium.Viewer(container, {
    timeline: false, animation: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, vrButton: false,
    selectionIndicator: false, infoBox: false, baseLayer: false,
    creditContainer: credits, // атрибуция Google обязательна по условиям использования
    msaaSamples: 4,
  });
  viewer.targetFrameRate = 60;
  viewer.scene.skyAtmosphere.show = true;
  viewer.scene.skyAtmosphere.atmosphereLightIntensity = 18;
  viewer.scene.skyAtmosphere.saturationShift = -0.12;
  viewer.scene.skyAtmosphere.brightnessShift = -0.08;
  // Солнце и луна Cesium — это спрайты, show=true по умолчанию. Луна при этом
  // рисуется диском чистого нуля (замер ближнего кадра: 39-45 пикселей
  // rgb[0,0,0] в окне 7x3; с moon.show=false кластер исчезает совсем). Солнце
  // спорит с освещением гриба: у объёмного прохода своё направление STUDY_SUN,
  // а не астрономическое, и яркий диск в небе против теней в объёме читается
  // как брак. Освещать глобус эти два флага не перестают: globe.enableLighting
  // в игре нигде не включён.
  viewer.scene.sun.show = false;
  viewer.scene.moon.show = false;
  viewer.scene.screenSpaceCameraController.enableCollisionDetection = true; // у Viewer нет своего контроллера камеры: он живёт в scene
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  let source = 'google';
  try {
    if (!googleApiKey) throw new Error('нет GOOGLE_MAPS_API_KEY');
    const tileset = await Cesium.createGooglePhotorealistic3DTileset({ onlyUsingWithGoogleGeocoder: true });
    viewer.scene.primitives.add(tileset);
    viewer.scene.globe.show = false; // у 3D-тайлов свой глобус на всех масштабах
  } catch (error) {
    console.warn('[Купол] Google 3D Tiles недоступны, включаю запасной глобус:', error);
    viewer.scene.globe.show = true;
    // ошибки ion приходят асинхронно, поэтому каждый шаг ждём явно (imagery.js)
    source = await addFallbackImagery(Cesium, viewer, {
      online: typeof navigator === 'undefined' || navigator.onLine !== false,
      onChange: (s) => onImageryChange(s),
    });
  }
  await Cesium.GroundPrimitive.initializeTerrainHeights();
  return { viewer, source };
}

function flyToCell(viewer, geometry, cell, height = 2_200_000, duration = 2.2) {
  const { lat, lon } = geometry.cells[cell];
  const pitch = height < 200_000 ? -35 : -70;
  // камера смотрит на клетку под углом: отодвигаем точку обзора к югу на высоту/тангенс
  const back = height < 200_000 ? (height / Math.tan(Cesium.Math.toRadians(35))) / 111_000 : height / 400_000;
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lon, lat - back, height),
    orientation: { heading: 0, pitch: Cesium.Math.toRadians(pitch), roll: 0 },
    duration,
  });
}

export async function bootKupol() {
  document.body.classList.add('kupol');
  document.title = 'Купол';
  const globe = document.createElement('div'); globe.id = 'kupol-globe'; document.body.appendChild(globe);
  const root = document.createElement('div'); root.id = 'kupol-root'; document.body.appendChild(root);

  const geometry = createCellGeometry();
  const { viewer, source } = await createViewer(globe);
  viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(START_VIEW.lon, START_VIEW.lat, START_VIEW.height) });
  const flight = attachCameraFlight(viewer);
  const zoom = attachCameraZoom(viewer);
  const layers = createWorldLayers(viewer, geometry);

  let state = null;
  let selection = { cell: null, unitId: null };
  const log = [];
  let firstState = true;
  let turnBusy = false;
  let setupStarted = false;
  let lastSeq = 0; // события с этим и меньшим номером уже в хронике
  let replaying = false; // снимок после переподключения: старые бои и удары не проигрываем заново
  let battleWindow = null; // открытое окно тактического боя
  let tacticalPending = false;

  const myUnit = (id) => state?.units.find((u) => u.id === id && u.owner === state.nationId);

  const hud = createHud(root, {
    research: (d) => send({ kind: 'research', tech: d.tech }),
    produce: (d) => send({ kind: 'produce', cityId: d.city, append: d.append === '1', item: d.kind === 'dome' ? { kind: 'dome' } : { kind: d.kind, id: d.id } }),
    gift: (d) => send({ kind: 'gift', target: d.target, gold: Math.max(1, Math.floor(Number(d.amount) || 0)) }),
    annex: (d) => send({ kind: 'annex', target: d.target }),
    cancelTreaty: (d) => { if (confirm('Расторгнуть договор? Это ударит по отношениям и репутации.')) send({ kind: 'cancelTreaty', target: d.target, treaty: d.treaty }).then((r) => r.ok && hud.toast('Договор расторгнут')); },
    negotiate: (d) => send({ kind: 'negotiate', target: d.target, deal: { give: { gold: Math.max(1, Math.floor(Number(d.amount) || 0)) }, take: {} } }),
    demand: (d) => send({ kind: 'demand', target: d.target, take: { gold: Math.max(1, Math.floor(Number(d.amount) || 0)) } }),
    spy: (d) => send({ kind: 'spy', op: d.op, target: d.target, ...(d.third ? { third: d.third } : {}) }),
    buy: (d) => send({ kind: 'buy', cityId: d.city }),
    fly: (d) => flyToCell(viewer, geometry, Number(d.cell), 9_000),
    zoomIn: () => zoom.zoomIn(),
    zoomOut: () => zoom.zoomOut(),
    selectUnit: (d) => { selection.unitId = d.unit; redraw(); },
    found: (d) => send({ kind: 'found', unitId: d.unit }),
    fortify: (d) => send({ kind: 'fortify', unitId: d.unit }),
    disband: (d) => send({ kind: 'disband', unitId: d.unit }),
    propose: (d) => send({ kind: 'propose', target: d.target, treaty: d.treaty }).then((r) => r.ok && hud.toast(r.queued ? 'Предложение отправлено' : 'Договор заключён')),
    peace: (d) => send({ kind: 'proposePeace', target: d.target }),
    war: (d) => { if (confirm('Объявить войну? Это ударит по репутации, если нет повода.')) send({ kind: 'declareWar', target: d.target }); },
    respond: (d) => send({ kind: 'respond', offerId: d.offer, accept: d.accept === '1' }),
    path: (d) => send({ kind: 'choosePath', path: d.path }),
    contribute: () => { const me = state.nations.find((n) => n.id === state.nationId); send({ kind: 'contribute', gold: Math.floor(me.gold / 2) }); },
    live: (d) => { if (hud.unlocked(d.key)) liveLayers.toggle(d.key); else hud.toast('Прибор ещё не изобретён'); },
    dismantle: (d) => send({ kind: 'dismantle', unitId: d.unit }).then((r) => r.ok && hud.toast(`Боеголовка ушла в щит: +${r.points}`)),
    endTurn: endTurn,
    newGame: () => { try { sessionStorage.removeItem('kupol.session'); } catch {} location.reload(); },
    reload: () => location.reload(),
  });
  // Полигон монтируется после createHud: тот перезаписывает innerHTML root и
  // стёр бы кнопку полигона.
  // Качество картинки считает сам игрок: на чужой машине FPS не измерить (см.
  // шапку perfGovernor.js), поэтому часы берём отсюда, а не из замерщика.
  let rangeOpen = false;
  // A late first game snapshot must not override a destination explicitly
  // selected in the Nuclear Test Range while the new party is starting.
  let userCameraIntent = false;
  const perf = attachPerfGovernor({ viewer, scene: viewer.scene, root }, {
    isBusy: () => rangeOpen || layers.nuclearLive(),
    onNotice: (text) => hud.toast(text),
  });
  createNuclearRange({
    root, viewer, layers,
    onOpen: (open) => {
      rangeOpen = open;
      // Витрина всегда в полном качестве: иначе адаптив занижал бы ровно тот
      // кадр, который игрок разглядывает, и красота мерилась бы замерщиком.
      if (open) perf.toFull();
    },
    onCameraIntent: () => { userCameraIntent = true; },
  });
  // настоящие слои GEV (самолёты, спутники, землетрясения, запуски) поверх партии
  const liveLayers = createLiveLayers(viewer, (st) => hud.live(st));
  const net = connectGame({
    onState(next) {
      state = next;
      const quiet = firstState || replaying;
      replaying = false;
      for (const e of next.events) {
        if (Number.isFinite(e.seq)) { if (e.seq <= lastSeq) continue; lastSeq = e.seq; }
        log.push({ turn: e.turn, text: e.text });
        if (quiet) continue;
        if (e.combat) layers.playCombat(e.combat, next);
        if ((e.key === 'nuclearStrike' || e.key === 'nuclearStrikeField' || e.key === 'nuclearIntercepted')) {
          hud.alarm(e.text, e.key === 'nuclearIntercepted');
          if (e.cell !== undefined) flyToCell(viewer, geometry, e.cell, 900_000, 2.5);
        }
      }
      if (log.length > 200) log.splice(0, log.length - 200);
      // выбранный юнит мог уйти или погибнуть: выделение следует за ним
      const picked = state.units.find((u) => u.id === selection.unitId);
      if (picked) selection.cell = picked.cell;
      else if (selection.unitId) selection.unitId = null;
      if (firstState) {
        firstState = false;
        const me = state.nations.find((n) => n.id === state.nationId);
        const home = state.cities.find((c) => c.owner === me.id)?.cell ?? state.units.find((u) => u.owner === me.id)?.cell;
        if (home !== undefined && !userCameraIntent) {
          flyToCell(viewer, geometry, home, 2_400_000, 3.5);
        } else if (home !== undefined) {
          console.info('[Купол] Skipping initial home flight: the user already selected a camera destination.');
        }
      }
      redraw();
    },
    onError(msg) { hud.toast(msg.message ?? 'Ошибка сервера'); },
    onResume() { replaying = true; },
    onResumeFailed() { setupStarted = false; hud.reset(); hud.toast('Прежняя партия не найдена, начните новую'); startNewGame(); },
    onStatus(status) { hud.setStatus(status); if (state) redraw(); },
  });

  // бой шёл до перезагрузки или обрыва: сервер присылает кадр, окна ещё нет — открываем
  net.onBattle((m) => {
    if (battleWindow || tacticalPending || !state || !m.battle || m.finished || m.battle.result) return;
    showBattle(m.battle);
    // бой на сервере стоял на паузе: окно показывает то же самое, а не «идёт» при замершем времени
    if (m.speed === 0) battleWindow?.pause(true);
  });

  function selectionView() {
    if (!state || selection.cell === null) return null;
    const city = state.cities.find((c) => c.cell === selection.cell && c.owner === state.nationId && c.queue);
    const units = state.units.filter((u) => u.cell === selection.cell);
    return { city, units, unitId: selection.unitId };
  }

  function redraw() {
    if (!state) return;
    layers.update(state, { selectedUnitId: selection.unitId, selectedCell: selection.cell });
    hud.render(state, selectionView(), log);
  }

  async function send(command) {
    // Позор снимается только перезагрузкой страницы, поэтому запрет держим и
    // здесь: команда ядерного пуска не уходит на сервер уже заблокированной партии.
    if (isShamed() && command.kind === 'nuke') {
      hud.toast(errorText('NUKE_SHAMED'));
      return { ok: false, error: 'NUKE_SHAMED' };
    }
    const r = await net.command(command).catch(() => ({ ok: false, message: 'Нет связи с сервером' }));
    if (!r.ok) hud.toast(r.message ?? 'Нельзя');
    return r;
  }

  hud.setStatus('connecting');
  if (source !== 'google') hud.toast(SOURCE_TOAST[source] ?? SOURCE_TOAST.offline);
  onImageryChange = (s) => hud.toast(SOURCE_TOAST[s] ?? SOURCE_TOAST.offline);

  async function endTurn() {
    if (turnBusy || !state || state.status !== 'running') return;
    turnBusy = true;
    hud.busy(true);
    try {
      const r = await net.endTurn().catch(() => ({ ok: false, message: 'Нет связи с сервером' }));
      if (!r.ok) hud.toast(r.message ?? 'Ход не завершён');
    } finally {
      turnBusy = false;
      hud.busy(false);
    }
  }

  // тактический бой в реальном времени: сервер ведёт часы и шлёт кадры сам
  async function runTactical(unit, cell) {
    if (battleWindow) return null;
    tacticalPending = true;
    const r = await send({ kind: 'battle', unitId: unit.id, to: cell }).finally(() => { tacticalPending = false; });
    if (!r.ok) return null;
    return showBattle(r.battle);
  }

  /** Окно боя; одно на страницу. Тот же путь — для боя, восстановленного после перезагрузки. */
  async function showBattle(first) {
    const colorOf = (id) => state.nations.find((n) => n.id === id)?.color ?? state.neutrals.find((n) => n.id === id)?.color ?? '#9a8f7a';
    const battle = openBattle({ net, first, colorOf, iconOf: (type, color) => `<img src="${unitPortrait(type, color, 46)}" alt="">` });
    battleWindow = battle;
    flight.setEnabled(false); // в бою WASD принадлежит тактической камере
    const combat = await battle.finished.finally(() => { battleWindow = null; flight.setEnabled(true); });
    if (combat) hud.toast(combat.won ? (combat.captured ? 'Город взят' : 'Победа в бою') : 'Бой проигран');
    selection.cell = myUnit(selection.unitId)?.cell ?? selection.cell;
    redraw();
    return combat;
  }

  // мышь: ЛКМ — выбор, ПКМ — приказ идти, Shift+ПКМ — тактический бой, двойной щелчок — подлёт к земле (как в God's Eye View)
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
  handler.setInputAction((e) => {
    const hit = layers.pick(e.position);
    if (!hit || !state) return;
    if (hit.kind === 'units') {
      selection = { cell: hit.cell, unitId: hit.ids.find((id) => myUnit(id)) ?? hit.ids[0] };
    } else if (hit.kind === 'city') {
      const c = state.cities.find((x) => x.id === hit.id);
      selection = { cell: c.cell, unitId: null };
    } else {
      const mine = state.units.find((u) => u.cell === hit.cell && u.owner === state.nationId);
      selection = { cell: hit.cell, unitId: mine?.id ?? null };
    }
    redraw();
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  handler.setInputAction(async (e) => {
    if (!state || !myUnit(selection.unitId)) return;
    const hit = layers.pick(e.position);
    const cell = hit?.kind === 'city' ? state.cities.find((x) => x.id === hit.id)?.cell : hit?.cell;
    if (cell === undefined || cell === null) return;
    const unit = myUnit(selection.unitId);
    if (unit.type === 'icbm') {
      if (isShamed()) { hud.toast(errorText('NUKE_SHAMED')); return; }
      const owner = state.owner[cell];
      const name = state.nations.find((n) => n.id === owner)?.name ?? state.neutrals.find((n) => n.id === owner)?.name ?? 'ничья земля';
      if (!confirm(`Ядерный удар по цели (${name})? Репутация рухнет, все нации получат повод к войне против вас.`)) return;
      const city = state.cities.find((c) => c.cell === cell);
      send({ kind: 'nuke', unitId: unit.id, to: cell }).then((r) => {
        // Отказ сервера по маске территории = экран позора; он же и держит бан.
        if (r.error === NUKE_BAN_ERROR) triggerShame({ target: city ? `${city.name} (${name})` : name });
        selection.unitId = null; redraw();
      });
      return;
    }
    if (unit.type === 'satellite') {
      send({ kind: 'recon', unitId: unit.id, to: cell }).then((r) => { if (r.ok) hud.toast('Снимки получены: зона открыта на 5 ходов'); redraw(); });
      return;
    }
    // соседняя клетка с противником: сначала окно шансов, как в Civilization
    const odds = await net.command({ kind: 'odds', unitId: unit.id, to: cell }).catch(() => null);
    if (odds?.ok && odds.preview) {
      const go = await hud.combatPreview(odds.preview, state);
      if (!go) return;
      if (go === 'tactical') { await runTactical(unit, cell); return; }
    }
    send({ kind: 'move', unitId: selection.unitId, to: cell }).then((r) => {
      const u = myUnit(selection.unitId);
      if (u) selection.cell = u.cell;
      if (r.ok && r.attacked) hud.toast(r.won ? 'Победа в бою' : 'Атака отбита');
      redraw();
    });
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  // Shift+ПКМ по врагу рядом — сразу командовать боем самому, без окна шансов
  handler.setInputAction(async (e) => {
    const unit = state && myUnit(selection.unitId);
    if (!unit) return;
    const hit = layers.pick(e.position);
    const cell = hit?.kind === 'city' ? state.cities.find((x) => x.id === hit.id)?.cell : hit?.cell;
    if (cell === undefined || cell === null) return;
    const odds = await net.command({ kind: 'odds', unitId: unit.id, to: cell }).catch(() => null);
    if (!odds?.ok || !odds.preview) { hud.toast('Shift+ПКМ — по врагу на соседней клетке'); return; }
    if (!odds.preview.tactical) { hud.toast('Этот бой нельзя вести вручную'); return; }
    await runTactical(unit, cell);
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK, Cesium.KeyboardEventModifier.SHIFT);
  handler.setInputAction((e) => {
    const hit = layers.pick(e.position);
    const cell = hit?.kind === 'city' ? state?.cities.find((x) => x.id === hit.id)?.cell : hit?.cell;
    if (cell !== undefined && cell !== null) flyToCell(viewer, geometry, cell, 9_000);
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input,textarea')) return;
    if (e.key === 'Enter') endTurn();
    if (e.key === 'Escape') { selection = { cell: null, unitId: null }; redraw(); }
    if ((e.key === 'f' || e.key === 'а') && myUnit(selection.unitId)?.type === 'settler') send({ kind: 'found', unitId: selection.unitId });
  });

  async function startNewGame() {
    if (setupStarted) return;
    setupStarted = true;
    const setup = await hud.chooseNation();
    hud.toast('Новая партия начинается');
    net.newGame(setup);
  }
  if (!net.hasSession()) startNewGame();
  // ручки для отладки и дымовой проверки в браузере: те же команды, что у мыши и Enter
  window.__kupol = {
    viewer, get state() { return state; },
    flight,
    zoom,
    perf,
    // update(state) нужен дымовой проверке: без ручки на слои снимок партии
    // нечем протолкнуть в syncStrikes, а остальной путь клиента тот же.
    layers,
    endTurn,
    tactical: (unitId, cell) => { const u = myUnit(unitId); return u ? runTactical(u, cell) : Promise.resolve(null); },
    battleSpeed: (speed) => net.battleSpeed(speed),
  };
}
