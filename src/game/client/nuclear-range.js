import * as Cesium from 'cesium';
import populatedPlaces from '../data/populated_places.json';
import sourceBombProfiles from '../data/source-bomb-profiles.json';
import { NUCLEAR_AUDIO_SAMPLES, defaultNuclearSound } from './nuclearAudio.js';
import { zonesForBomb } from './nuclearBlastModel.js';
import { blastShapeAt } from './nuclearVolumetrics.js';
import { nuclearBanFor, NUKE_BAN_ERROR } from '../nuclearBan.js';
import { errorText } from '../i18n/ru.js';
import { SHAME_EVENT, isShamed, triggerShame } from './shame.js';
import { CesiumCameraController } from '../../kupol-range/camera/cesium-camera-controller.js';
import { createObserverCameraPresets } from '../../kupol-range/camera/observer-presets.js';

const BOMBS = [
  { id: 'fat-man', name: 'Толстяк (Fat Man)', country: 'США', year: '1945', yieldKt: 21, kind: 'Плутониевая атомная бомба' },
  { id: 'little-boy', name: 'Малыш (Little Boy)', country: 'США', year: '1945', yieldKt: 15, kind: 'Урановая атомная бомба' },
  { id: 'rds-1', name: 'РДС-1', country: 'СССР', year: '1949', yieldKt: 22, kind: 'Атомная бомба' },
  { id: 'rds-2', name: 'РДС-2', country: 'СССР', year: '1951', yieldKt: 38, kind: 'Атомная бомба' },
  { id: 'rds-3', name: 'РДС-3', country: 'СССР', year: '1951', yieldKt: 41, kind: 'Атомная бомба' },
  { id: 'ivy-mike', name: 'Ivy Mike', country: 'США', year: '1952', yieldKt: 10400, kind: 'Термоядерное устройство' },
  { id: 'rds-4', name: 'РДС-4', country: 'СССР', year: '1953', yieldKt: 28, kind: 'Тактическая атомная бомба' },
  { id: 'rds-5', name: 'РДС-5', country: 'СССР', year: '1953', yieldKt: 10, kind: 'Атомная бомба' },
  { id: 'rds-6s', name: 'РДС-6с', country: 'СССР', year: '1953', yieldKt: 400, kind: 'Термоядерное устройство' },
  { id: 'castle-bravo', name: 'Castle Bravo', country: 'США', year: '1954', yieldKt: 15000, kind: 'Термоядерная бомба' },
  { id: 'castle-romeo', name: 'Castle Romeo', country: 'США', year: '1954', yieldKt: 11000, kind: 'Термоядерная бомба' },
  { id: 'castle-yankee', name: 'Castle Yankee', country: 'США', year: '1954', yieldKt: 13500, kind: 'Термоядерная бомба' },
  { id: 'mk17', name: 'Mk 17', country: 'США', year: '1954', yieldKt: 10000, kind: 'Стратегическая термоядерная бомба (оценка)' },
  { id: 'rds-37', name: 'РДС-37', country: 'СССР', year: '1955', yieldKt: 1600, kind: 'Термоядерная бомба' },
  { id: 'grapple-x', name: 'Grapple X', country: 'Великобритания', year: '1957', yieldKt: 1800, kind: 'Термоядерная бомба' },
  { id: 'grapple-y', name: 'Grapple Y', country: 'Великобритания', year: '1958', yieldKt: 3000, kind: 'Термоядерная бомба' },
  { id: 'b41', name: 'B41', country: 'США', year: '1961', yieldKt: 25000, kind: 'Стратегическая термоядерная бомба (расчётная максимальная мощность)' },
  { id: 'tsar', name: 'Царь-бомба (АН602)', country: 'СССР', year: '1961', yieldKt: 50000, kind: 'Термоядерная авиабомба' },
  { id: 'b53', name: 'B53', country: 'США', year: '1962', yieldKt: 9000, kind: 'Стратегическая термоядерная бомба' },
  { id: 'china-test-6', name: 'Испытание № 6', country: 'Китай', year: '1967', yieldKt: 3300, kind: 'Термоядерное испытание' },
  { id: 'canopus', name: 'Canopus', country: 'Франция', year: '1968', yieldKt: 2600, kind: 'Термоядерное испытание' },
];
const PROFILE_FOR_BOMB = Object.freeze({
  'fat-man': 'trinity', 'little-boy': 'little_boy',
  'rds-1': 'rds37', 'rds-2': 'rds37', 'rds-3': 'rds37', 'rds-4': 'rds37', 'rds-5': 'rds37', 'rds-6s': 'rds37', 'rds-37': 'rds37',
  'ivy-mike': 'ivy_mike',
  'castle-bravo': 'castle_bravo', 'castle-romeo': 'castle_bravo', 'castle-yankee': 'castle_bravo', mk17: 'castle_bravo',
  'grapple-x': 'rds37', 'grapple-y': 'rds37',
  b41: 'test219', tsar: 'tsar', b53: 'b83', 'china-test-6': 'rds37', canopus: 'rds37',
});
const CITY_ALIASES = Object.freeze({
  Moscow: ['москва'], 'Saint Petersburg': ['санкт-петербург', 'петербург'], Hanoi: ['ханой'],
  'Ho Chi Minh City': ['хошимин', 'сайгон'], 'Da Nang': ['дананг'], Bangkok: ['бангкок'],
  Beijing: ['пекин'], Shanghai: ['шанхай'], Tokyo: ['токио'], Seoul: ['сеул'],
  'Los Angeles': ['лос-анджелес'], Rome: ['рим'], Kyiv: ['киев', 'київ'], Minsk: ['минск'],
  Tashkent: ['ташкент'], Almaty: ['алматы'], Astana: ['астана'], Dubai: ['дубай'],
  Cairo: ['каир'], Istanbul: ['стамбул'], Delhi: ['дели'], Mumbai: ['мумбаи'],
  'Washington,  D.C.': ['вашингтон', 'washington', 'washington d.c.', 'washington dc'],
  'New York': ['нью-йорк', 'new york', 'nyc'], London: ['лондон', 'london'],
  Paris: ['париж', 'paris'], Berlin: ['берлин', 'berlin'],
});
const CITIES = populatedPlaces.places;
const SOURCE_PROFILES = sourceBombProfiles.bombs;
const formatYield = (kt) => kt >= 1000 ? `${(kt / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} Мт` : `${kt.toLocaleString('ru-RU')} кт`;
const formatDistance = (km) => km >= 1 ? `${km.toLocaleString('ru-RU', { maximumFractionDigits: km < 10 ? 1 : 0 })} км` : `${Math.round(km * 1000)} м`;
const formatDamage = (d) => {
  const parts = [];
  if (d.craterDiameterM > 0) parts.push(`воронка ⌀${Math.round(d.craterDiameterM)} м`);
  parts.push(`огненный шар ${formatDistance(d.fireballKm)}`);
  parts.push(`полное разрушение ${formatDistance(d.severeKm)}`);
  parts.push(`разрушение жилых районов ${formatDistance(d.heavyKm)}`);
  parts.push(`выбитые окна ${formatDistance(d.lightKm)}`);
  if (Number.isFinite(d.cloudTopKm)) parts.push(`гриб на ${Math.round(d.cloudTopKm)} км`);
  return `Разрушения по реальным зонам поражения: ${parts.join(', ')}.`;
};

export function createNuclearRange({ root, viewer, layers, onOpen = () => {}, onCameraIntent = () => {} }) {
  const style = document.createElement('style');
  style.textContent = `
    .k-nrange-trigger{position:absolute;right:62px;top:80px;z-index:25;pointer-events:auto;padding:9px 13px;border:1px solid rgba(255,190,75,.5);border-radius:10px;background:rgba(22,19,16,.9);color:#ffd58a;font:700 12px "Noto Sans",sans-serif;cursor:pointer;box-shadow:0 5px 18px rgba(0,0,0,.28)}
    .k-nrange-panel{position:absolute;right:16px;top:124px;z-index:55;width:min(390px,calc(100vw - 32px));max-height:calc(100vh - 150px);overflow:auto;padding:16px;border:1px solid rgba(255,190,75,.35);border-radius:14px;background:rgba(10,16,25,.97);color:#edf2fa;box-shadow:0 14px 40px rgba(0,0,0,.45);font:13px/1.45 "Noto Sans",sans-serif;pointer-events:auto}
    .k-nrange-panel[hidden]{display:none}.k-nrange-panel h3{margin:0 30px 6px 0;color:#ffd58a;font-size:17px}.k-nrange-panel p{margin:0 0 12px;color:#aebbd0}
    .k-nrange-panel label{display:block;margin:10px 0 5px;color:#c9d4e4}.k-nrange-panel select,.k-nrange-panel input{box-sizing:border-box;width:100%;padding:9px;border:1px solid #46546a;border-radius:8px;background:#172437;color:#fff;font:inherit}
    .k-nrange-panel select[size]{height:116px}.k-nrange-panel .k-nrange-check{display:flex;align-items:center;gap:9px}.k-nrange-panel .k-nrange-check input{width:auto;accent-color:#d89a42}
    .k-nrange-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px}.k-nrange-panel button{padding:9px 10px;border:1px solid #46546a;border-radius:8px;background:#1b2a3e;color:#eef4ff;font:600 12px "Noto Sans",sans-serif;cursor:pointer}
    .k-nrange-panel button.primary{border-color:#b47b2b;background:linear-gradient(180deg,#e8b65e,#bb7e2e);color:#211607}.k-nrange-panel button:disabled{opacity:.55;cursor:wait}
    .k-nrange-panel .k-nrange-close{position:absolute;right:10px;top:9px;padding:3px 8px;border:0;background:transparent;color:#b7c2d2;font-size:20px}
    .k-nrange-status{min-height:34px;margin-top:10px;padding:8px;border-radius:8px;background:rgba(255,255,255,.05);color:#bdc9da;font-size:11px}
    .k-nrange-muted{font-size:10px;color:#8998ad;margin-top:5px}
    .k-nrange-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:130;max-width:min(720px,calc(100vw - 48px));padding:15px 22px;border:1px solid rgba(255,96,84,.62);border-radius:14px;background:rgba(30,7,7,.96);color:#ffd8d2;font:700 17px/1.4 "Noto Sans",sans-serif;text-align:center;box-shadow:0 18px 54px rgba(0,0,0,.55);pointer-events:none}
    .k-nrange-toast[hidden]{display:none}
    @media(max-width:900px){.k-nrange-trigger{right:60px;top:118px}.k-nrange-panel{top:158px}}
  `;
  root.appendChild(style);

  const trigger = document.createElement('button');
  trigger.className = 'k-nrange-trigger';
  trigger.type = 'button';
  trigger.textContent = '☢ ИСПЫТАТЕЛЬНЫЙ ПОЛИГОН';
  trigger.setAttribute('aria-expanded', 'false');
  root.appendChild(trigger);

  const panel = document.createElement('section');
  panel.className = 'k-nrange-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <button class="k-nrange-close" type="button" aria-label="Закрыть">×</button>
    <h3>Испытательный полигон</h3>
    <p>Отдельный игровой сценарий. Выберите город, устройство и звуковую дорожку.</p>
    <label for="k-nrange-city-query">Город — каталог God's Eye View / Natural Earth</label>
    <input id="k-nrange-city-query" type="search" placeholder="Например: Москва, Tokyo, Hanoi" autocomplete="off">
    <select id="k-nrange-city-results" size="5" aria-label="Результаты поиска города"></select>
    <div class="k-nrange-muted">В каталоге ${CITIES.length.toLocaleString('ru-RU')} городов и населённых пунктов. Поиск работает локально.</div>
    <label for="k-nrange-bomb">Модель испытания</label>
    <select id="k-nrange-bomb">${BOMBS.map((bomb) => `<option value="${bomb.id}">${bomb.name} · ${formatYield(bomb.yieldKt)} · ${bomb.year}</option>`).join('')}</select>
    <div class="k-nrange-status" data-bomb-info aria-live="polite"></div>
    <label for="k-nrange-profile">Визуальный профиль из исходного репозитория</label>
    <select id="k-nrange-profile">${SOURCE_PROFILES.map((profile) => `<option value="${profile.id}">${profile.name.ru} · ${formatYield(profile.yield_kt)}</option>`).join('')}</select>
    <div class="k-nrange-muted">Доступны все 20 исходных профилей; по умолчанию выбран ближайший профиль к историческому устройству.</div>
    <label for="k-nrange-sound">Звуковая дорожка — библиотека источника</label>
    <select id="k-nrange-sound">${NUCLEAR_AUDIO_SAMPLES.map((sample) => `<option value="${sample.id}">${sample.name}</option>`).join('')}</select>
    <div class="k-nrange-muted">20 пар исходных OGG: фронт взрыва и отложенный гул. Для исторических моделей по умолчанию выбрана наиболее близкая доступная запись.</div>
    <label for="k-nrange-camera-mode">Режим наблюдения</label>
    <select id="k-nrange-camera-mode">
      <option value="overview">Обзор</option>
      <option value="cinematic">Кинематографический</option>
      <option value="free">Свободная камера</option>
    </select>
    <div class="k-nrange-muted">Режимы управляют только камерой наблюдения; свободный режим отменяет автоматический перелёт.</div>
    <label class="k-nrange-check"><input type="checkbox" data-damage checked> Показывать разрушение города</label>
    <div class="k-nrange-status" data-status>Город не выбран. Можно также указать точку на глобусе.</div>
    <div class="k-nrange-actions">
      <button type="button" data-pick>Указать точку на карте</button>
      <button type="button" class="primary" data-test>Запустить испытание</button>
      <button type="button" data-reset>Сбросить разрушения</button>
      <button type="button" data-close>Закрыть полигон</button>
    </div>
    <div class="k-nrange-muted">Разрушения — процедурная игровая визуализация поверх карты. Исходные Google 3D Tiles не изменяются; состояние основной партии и сервера не затрагивается.</div>
    <div class="k-nrange-muted">Полёт над городом: W/S — вперёд-назад, A/D — вбок, Q/E — разворот, Z/X — вниз/вверх, Shift — ускорение. Колесо мыши — зум от 1 м до всего диска Земли, тот же шаг у кнопок «+» и «−» на карте. Пока полигон открыт, интерфейс партии скрыт, а любое движение камеры или колеса перебивает авто-наводку кадра.</div>
  `;
  root.appendChild(panel);

  // Пищалка правила. Вне панели она держится специально: панель скроллится и
  // живёт справа, а запрет игрок должен увидеть по центру экрана ровно в тот
  // момент, когда нажал курок над запрещённой территорией. В body, а не в
  // #kupol-root: отказ поднимает экран позора (z-index 120), а весь HUD-слой
  // стоит z-index 10 и красится под ним — в панели строка правила была бы
  // закрыта гербом. Поэтому её класс добавлен и в белый список `body.kupol`
  // в hud.css: без него прямой ребёнок body получает display:none, и замер
  // 15.11 дал прямоугольник 0x0.
  const toast = document.createElement('div');
  toast.className = 'k-nrange-toast';
  toast.setAttribute('role', 'alert');
  toast.hidden = true;
  document.body.appendChild(toast);

  const status = panel.querySelector('[data-status]');
  const bombInfo = panel.querySelector('[data-bomb-info]');
  const bombSelect = panel.querySelector('#k-nrange-bomb');
  const soundSelect = panel.querySelector('#k-nrange-sound');
  const profileSelect = panel.querySelector('#k-nrange-profile');
  const cityQuery = panel.querySelector('#k-nrange-city-query');
  const cityResults = panel.querySelector('#k-nrange-city-results');
  const damageToggle = panel.querySelector('[data-damage]');
  const cameraModeSelect = panel.querySelector('#k-nrange-camera-mode');
  let cameraController = null;
  const testButton = panel.querySelector('[data-test]');
  const pickButton = panel.querySelector('[data-pick]');
  let target = null;
  let targetName = '';
  let selecting = false;
  let matches = [];
  let lastTestResult = null;

  // Test-only probe: enabled only in the dedicated CI build. It exposes actual
  // Cesium camera orientation and generated damage entities, not UI text.
  if (import.meta.env.VITE_KUPOL_QA === '1' && typeof window !== 'undefined') {
    window.__KUPOL_QA__ = Object.freeze({
      snapshot() {
        const cameraPosition = viewer.camera.positionCartographic;
        let aimDot = null;
        if (target) {
          const worldTarget = Cesium.Cartesian3.fromDegrees(target.lon, target.lat, 0);
          const towardTarget = Cesium.Cartesian3.normalize(
            Cesium.Cartesian3.subtract(worldTarget, viewer.camera.position, new Cesium.Cartesian3()),
            new Cesium.Cartesian3(),
          );
          aimDot = Cesium.Cartesian3.dot(viewer.camera.direction, towardTarget);
        }
        const damageSource = viewer.dataSources.getByName('nuclear-city-damage')[0];
        return {
          target: target ? { ...target, name: targetName } : null,
          cameraMode: cameraController?.mode ?? 'free',
          camera: {
            longitude: Cesium.Math.toDegrees(cameraPosition.longitude),
            latitude: Cesium.Math.toDegrees(cameraPosition.latitude),
            height: cameraPosition.height,
            aimDot,
          },
          damageEntities: damageSource?.entities?.values?.length ?? 0,
          lastTestResult,
          nuclearLive: layers.nuclearLive(),
        };
      },
    });
  }

  // Отказ полигона поднимает экран позора; бан держит именно он, поэтому здесь
  // только текст пищалки, строка состояния и вызов triggerShame. Порядок важен:
  // замок пишет свою строку, а текст отказа должен остаться вид поверх неё.
  let toastTimer = 0;
  const refuse = (text, bannedTarget) => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    // пищалка уходит сама: своё она сказала, а постоянная строка правила в
    // панели больше не висит
    toastTimer = setTimeout(() => { toast.hidden = true; }, 9000);
    triggerShame({ target: bannedTarget });
    status.textContent = text;
  };

  const lockRange = () => {
    if (!isShamed()) return;
    selecting = false;
    pickButton.textContent = 'Указать точку на карте';
    for (const node of [testButton, pickButton, cityQuery, cityResults, bombSelect, profileSelect, soundSelect, damageToggle]) node.disabled = true;
    status.textContent = `${errorText('NUKE_SHAMED')} Полигон заперт до перезапуска страницы.`;
  };
  const onShame = () => lockRange();
  window.addEventListener(SHAME_EVENT, onShame);
  // полигон живёт в том же окне, что и партия: если позор случился раньше
  // монтирования панели, замок вешаем сразу
  lockRange();

  // Пока фокус в поле панели, клавиатура принадлежит форме, и W/S долетают до
  // камеры как ввод в текст. Выбор завершён — отдаём клавиши полёту.
  const releaseKeys = () => document.activeElement?.blur?.();

  const updateBombInfo = () => {
    const bomb = BOMBS.find((item) => item.id === bombSelect.value) ?? BOMBS[0];
    bombInfo.textContent = `${bomb.country} · ${bomb.year} · ${formatYield(bomb.yieldKt)} · ${bomb.kind}`;
    soundSelect.value = defaultNuclearSound(bomb.id);
    profileSelect.value = PROFILE_FOR_BOMB[bomb.id] ?? 'rds37';
    if (target) {
      onCameraIntent();
      frameBlast(target.lon, target.lat);
    }
  };
  cameraModeSelect.addEventListener('change', () => {
    if (!target) {
      status.textContent = 'Режим камеры выбран. Сначала укажите город или точку наблюдения.';
      return;
    }
    const bomb = BOMBS.find((item) => item.id === bombSelect.value) ?? BOMBS[0];
    const profile = sourceBombProfiles.bombs.find((item) => item.id === profileSelect.value) ?? null;
    const radii = zonesForBomb(profile, bomb.yieldKt).radiiM;
    const radius = Math.max(radii.light * 1.25, radii.fireball * 1.6, 1500);
    setObserverCameraMode(target.lon, target.lat, radius, 'overview');
    onCameraIntent();
  });
  bombSelect.addEventListener('change', updateBombInfo);
  updateBombInfo();

  // Кадр подбирается под реальный след выбранного заряда: с орбитальной высоты
  // 15 кт и 50 Мт неразличимы, а задача полигона — разглядеть руины.
  // Дистанция считается из вертикального FOV камеры: фиксированный множитель
  // радиуса резал верх гриба на 16:9 (сфера выходила на 22° при половинном
  // угле зрения 17.9°).
  const fitRange = (radiusM) => {
    const fovy = viewer.camera.frustum.fovy ?? Cesium.Math.toRadians(60);
    return radiusM / Math.tan(fovy * 0.5 * 0.85);
  };

  const setObserverCameraMode = (lon, lat, radiusM, fallbackMode = 'overview', duration = 2.6) => {
    const presets = createObserverCameraPresets({ longitude: lon, latitude: lat, radiusMeters: radiusM });
    cameraController = new CesiumCameraController(viewer, {
      presets,
      initialMode: 'free',
      transitionSeconds: duration,
      onModeChange: (mode) => { cameraModeSelect.value = mode; },
    });
    const mode = cameraModeSelect.value || fallbackMode;
    cameraController.setMode(mode, { duration });
    return mode;
  };

  const frameBlast = (lon, lat) => {
    const bomb = BOMBS.find((item) => item.id === bombSelect.value) ?? BOMBS[0];
    const profile = sourceBombProfiles.bombs.find((item) => item.id === profileSelect.value) ?? null;
    const R = zonesForBomb(profile, bomb.yieldKt).radiiM;
    const radiusM = Math.max(R.light * 1.25, R.fireball * 1.6, 1500);
    setObserverCameraMode(lon, lat, radiusM, 'overview', 2.6);
  };

  const flyToCity = (city) => frameBlast(city[2], city[1]);

  // Кадр самого облака: гриб в 3–50 раз больше зоны разрушений, и с высоты
  // «разрушений» он уходит за верхний край экрана — ровно так и было в прогоне.
  // Рамку берём по cloudTop/capRadius, как ставит камеру источник.
  const frameCloud = (lon, lat) => {
    const bomb = BOMBS.find((item) => item.id === bombSelect.value) ?? BOMBS[0];
    const profile = sourceBombProfiles.bombs.find((item) => item.id === profileSelect.value) ?? null;
    const zones = zonesForBomb(profile, bomb.yieldKt);
    const timing = blastShapeAt(profile, zones, bomb.yieldKt, 0).timing;
    const { cloudTop, capRadius, tFull } = timing;
    // Кадр берём по ЗРЕЛОМУ грибу: к tFull шляпа расходится до половины высоты
    // подъёма, и по паспортному capRadius камера не успевает за шапкой — верх
    // облака уезжал за край экрана ровно на тех кадрах, где гриб красивее всего.
    const capR = Math.max(capRadius, blastShapeAt(profile, zones, bomb.yieldKt, tFull * 0.75).head.r);
    // Сфера — вокруг реального гриба (высота cloudTop, шляпа capR), а не
    // вокруг высоты облака: иначе кадр выходит в два раза дальше, чем нужно.
    const radius = Math.max(Math.hypot(cloudTop * 0.55, capR * 1.5), 1500);
    setObserverCameraMode(lon, lat, radius, 'cinematic', 2.2);
    return radius;
  };

  const updateCityResults = () => {
    const query = cityQuery.value.trim().toLocaleLowerCase();
    cityResults.replaceChildren();
    matches = [];
    if (query.length < 2) return;
    matches = CITIES
      .filter((city) => city[0].toLocaleLowerCase().includes(query)
        || (CITY_ALIASES[city[0]] ?? []).some((alias) => alias.includes(query)))
      .sort((a, b) => {
        const ap = a[0].toLocaleLowerCase().startsWith(query) ? 1 : 0;
        const bp = b[0].toLocaleLowerCase().startsWith(query) ? 1 : 0;
        return bp - ap || b[4] - a[4] || a[3] - b[3] || a[0].localeCompare(b[0]);
      })
      .slice(0, 14);
    for (const [index, city] of matches.entries()) {
      const option = document.createElement('option');
      option.value = String(index);
      // Правило в списке молчит: наводка свободна на любой город каталога, а
      // встречает игрока запрет только на кнопке запуска испытания.
      option.textContent = `${city[0]} · ${city[1].toFixed(3)}, ${city[2].toFixed(3)}`;
      cityResults.appendChild(option);
    }
  };
  cityQuery.addEventListener('input', updateCityResults);
  cityResults.addEventListener('change', () => {
    const city = matches[Number(cityResults.value)];
    if (!city) return;
    target = { lon: city[2], lat: city[1] };
    targetName = city[0];
    status.textContent = `Выбран город: ${city[0]} · ${city[1].toFixed(3)}°, ${city[2].toFixed(3)}°`;
    onCameraIntent();
    flyToCity(city);
    releaseKeys();
  });
  cityResults.addEventListener('dblclick', () => cityResults.dispatchEvent(new Event('change')));

  // Полигон — это кинотеатр: интерфейс партии уходит, чтобы гриб смотрелся на
  // пустом экране, и возвращается ровно в момент закрытия панели.
  const setOpen = (open) => {
    panel.hidden = !open;
    root.classList.toggle('k-cinema', open);
    trigger.setAttribute('aria-expanded', String(open));
    // Открытие витрины сообщается наверх: пока полигон виден, качество картинки
    // не понижается (perfGovernor иначе занижает именно показ).
    onOpen(open);
    if (open) return;
    toast.hidden = true;
    selecting = false;
    pickButton.textContent = 'Указать точку на карте';
  };
  const close = () => setOpen(false);
  trigger.addEventListener('click', () => setOpen(panel.hidden));
  panel.querySelector('.k-nrange-close').addEventListener('click', close);
  panel.querySelector('[data-close]').addEventListener('click', close);

  const readPoint = (position) => {
    let cartesian;
    if (viewer.scene.pickPositionSupported) cartesian = viewer.scene.pickPosition(position);
    if (!Cesium.defined(cartesian)) cartesian = viewer.camera.pickEllipsoid(position, viewer.scene.globe.ellipsoid);
    if (!Cesium.defined(cartesian)) return null;
    const c = Cesium.Cartographic.fromCartesian(cartesian);
    return { lon: Cesium.Math.toDegrees(c.longitude), lat: Cesium.Math.toDegrees(c.latitude) };
  };

  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
  handler.setInputAction((event) => {
    if (!selecting || panel.hidden) return;
    const point = readPoint(event.position);
    if (!point) {
      status.textContent = 'Не удалось определить поверхность. Приблизьте глобус и выберите точку ещё раз.';
      return;
    }
    // Маска территории стреляет не здесь: точка берётся любая, иначе запрет
    // выглядел бы как сломанная наводка, а не как отказ по кнопке запуска.
    target = point;
    targetName = 'Пользовательская точка';
    onCameraIntent();
    selecting = false;
    pickButton.textContent = 'Указать другую точку';
    status.textContent = `Точка испытания: ${point.lat.toFixed(3)}°, ${point.lon.toFixed(3)}°`;
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  pickButton.addEventListener('click', () => {
    selecting = true;
    pickButton.textContent = 'Щёлкните по глобусу…';
    status.textContent = 'Выберите точку на поверхности глобуса';
  });

  testButton.addEventListener('click', async () => {
    if (isShamed()) {
      status.textContent = `${errorText('NUKE_SHAMED')} Полигон заперт до перезапуска страницы.`;
      return;
    }
    if (!target) {
      status.textContent = 'Сначала выберите город в списке или укажите точку на глобусе.';
      return;
    }
    const bomb = BOMBS.find((item) => item.id === bombSelect.value) ?? BOMBS[0];
    // Проверяем до кадра: камера не должна успеть долететь до запрещённой цели.
    // Маска накрывает и все города каталога РФ, поэтому здесь достаточно
    // координаты, а не выбранной строки списка.
    if (nuclearBanFor(target)) {
      const bannedName = targetName || `${target.lat.toFixed(3)}°, ${target.lon.toFixed(3)}°`;
      target = null;
      targetName = '';
      // Единственное место, где правило показывает себя словами: до этого на
      // экране нет ни строки о запрете, ни перечёркнутых городов.
      refuse(`${errorText(NUKE_BAN_ERROR)} Полигон заперт до перезапуска страницы.`, bannedName);
      return;
    }
    // Кадр ставим ДО запуска: испытание стартует мгновенно, и камера, которая
    // летит 2.4 s, иначе приезжает уже на остывший гриб.
    releaseKeys();
    const frameRadius = frameCloud(target.lon, target.lat);
    testButton.disabled = true;
    status.textContent = `Запускаю ${bomb.name} над ${targetName}, кадр с ${Math.round(frameRadius / 100) / 10} км…`;
    try {
      const result = await layers.playNuclearTest(target, bomb.yieldKt / 1000, {
        bombId: bomb.id,
        profileId: profileSelect.value,
        soundId: soundSelect.value,
        cityName: targetName,
        damage: damageToggle.checked,
      });
      // Keep the structured result for the opt-in CI probe; UI text is not used
      // as evidence that Cesium actually created the visual effects.
      lastTestResult = result;
      // Слои сами отказали по маске (например, цель успела смениться под курсором) —
      // пищалка и позор должны быть и здесь, иначе остались бы только слова без
      // наказания.
      if (!result?.ok && result?.error === NUKE_BAN_ERROR) refuse(errorText(NUKE_BAN_ERROR), targetName || 'точка на карте');
      status.textContent = result?.ok
        ? `Испытание выполнено: ${bomb.name} · ${formatYield(bomb.yieldKt)} · ${targetName}${result.damage ? `. ${formatDamage(result.damage)} Снесено застройки: ${Math.round(result.damage.levelledAreaKm2).toLocaleString('ru-RU')} км² (строений в сцене: ${result.damage.buildingCount}).` : '. Без разрушений.'}`
        : errorText(NUKE_BAN_ERROR);
    } catch (error) {
      status.textContent = `Ошибка испытания: ${String(error?.message || error)}`;
    } finally {
      testButton.disabled = isShamed();
    }
  });

  panel.querySelector('[data-reset]').addEventListener('click', () => {
    layers.resetNuclearDamage();
    status.textContent = 'Все игровые разрушения и следы испытаний очищены.';
  });

  return {
    close,
    destroy() {
      window.removeEventListener(SHAME_EVENT, onShame);
      cameraController?.cancelTransition();
      handler.destroy();
      clearTimeout(toastTimer);
      root.classList.remove('k-cinema');
      trigger.remove();
      panel.remove();
      toast.remove();
      style.remove();
    },
  };
}
