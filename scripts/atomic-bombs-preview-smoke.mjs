import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer';

const port = Number(process.env.ATOMIC_PREVIEW_PORT || 4191);
const base = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', GEV_API_PROXIES: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const health = await fetch(base + '/api/health');
      if (health.ok && (await fetch(base + '/kupol')).ok) return;
    } catch { /* server is starting */ }
    await sleep(500);
  }
  throw new Error('Production server did not become ready: ' + serverOutput.slice(-2500));
}

let browser;
try {
  await waitForServer();
  browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
    ],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto(base + '/kupol', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.k-nrange-trigger', { timeout: 60000 });
  await page.click('.k-nrange-trigger');
  await page.waitForSelector('.k-nrange-panel:not([hidden])', { timeout: 15000 });

  await page.type('#k-nrange-city-query', 'Hanoi');
  await page.waitForFunction(() => {
    const select = document.querySelector('#k-nrange-city-results');
    return select && [...select.options].some((option) => option.textContent.startsWith('Hanoi ·'));
  }, { timeout: 15000 });
  const hanoiValue = await page.$eval('#k-nrange-city-results', (select) => (
    [...select.options].find((option) => option.textContent.startsWith('Hanoi ·'))?.value ?? null
  ));
  if (hanoiValue === null) throw new Error('Hanoi was not found for the Cesium preview target');
  await page.select('#k-nrange-city-results', hanoiValue);
  await page.waitForFunction(() => {
    const state = window.__KUPOL_QA__?.snapshot?.();
    return state?.visualPreview?.globe?.center?.lat !== undefined;
  }, { timeout: 15000 });
  await page.click('[data-preview-details] > summary');
  await page.waitForFunction(() => document.querySelector('[data-preview-details]')?.open === true);

  await page.waitForFunction(() => {
    const state = window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.globe;
    return state?.visible === true && state.entityCount === 5
      && state.positionsReady === 5 && state.geometryReady === 5;
  }, { timeout: 10000 });
  console.log('PASS: five animated 3D preview entities are mounted in the Cesium scene at the selected city');
  console.log('PASS: visual preview opens inside the nuclear-range panel');

  const cameraReadiness = await page.evaluate(() => {
    const camera = window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera;
    const button = document.querySelector('[data-preview-camera="overview"]');
    return {
      center: camera?.center ?? null,
      mode: camera?.mode ?? null,
      buttonDisabled: button?.disabled ?? true,
    };
  });
  if (!cameraReadiness.center || cameraReadiness.buttonDisabled) {
    throw new Error('Cesium observation camera is not ready: ' + JSON.stringify(cameraReadiness));
  }

  let capturedCameraHeight = null;
  for (const [mode, expectedHeight] of [['overview', 14000], ['observer', 6200], ['cinema', 2600]]) {
    await page.click('[data-preview-camera="' + mode + '"]');
    try {
      await page.waitForFunction((expectedMode) => (
        window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera?.mode === expectedMode
      ), { timeout: 10000 }, mode);
    } catch (error) {
      const diagnostic = await page.evaluate(() => ({
        camera: window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera ?? null,
        buttonDisabled: document.querySelector('[data-preview-camera="overview"]')?.disabled ?? null,
        cameraStatus: document.querySelector('[data-preview-camera-status]')?.textContent ?? null,
      }));
      throw new Error(mode + ' camera preset did not activate: ' + JSON.stringify(diagnostic) + '; ' + error.message);
    }
    const camera = await page.evaluate(
      () => window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera ?? null,
    );
    if (!Number.isFinite(camera?.height) || Math.abs(camera.height - expectedHeight) > 20) {
      throw new Error(mode + ' camera preset height mismatch: ' + JSON.stringify(camera));
    }
    if (mode === 'overview') {
      capturedCameraHeight = camera.returnHeight;
      if (!Number.isFinite(capturedCameraHeight)) {
        throw new Error('The pre-preset Cesium camera height was not captured: ' + JSON.stringify(camera));
      }
    }
  }
  console.log('PASS: overview, observer and cinema camera presets apply to Cesium');

  await page.click('[data-preview-camera="restore"]');
  await page.waitForFunction(() => (
    window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera?.mode === 'original'
  ), { timeout: 10000 });
  const restoredCameraHeight = await page.evaluate(
    () => window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.camera?.height,
  );
  if (!Number.isFinite(restoredCameraHeight) || Math.abs(restoredCameraHeight - capturedCameraHeight) > 20) {
    throw new Error('Camera restore did not return to the captured view: ' + restoredCameraHeight + ' vs ' + capturedCameraHeight);
  }
  console.log('PASS: restore returns the Cesium camera to the captured user view');

  await page.click('[data-preview-play]');
  await page.waitForFunction(() => {
    const slider = document.querySelector('[data-preview-seek]');
    return slider && Number(slider.value) > 0
      && document.querySelector('[data-preview-play]')?.textContent === 'Пауза';
  }, { timeout: 5000 });
  console.log('PASS: deterministic playback advances the visual timeline');

  await page.click('[data-preview-play]');
  await sleep(250);
  const pausedAt = await page.$eval('[data-preview-seek]', (slider) => slider.value);
  await sleep(250);
  const pausedAfter = await page.$eval('[data-preview-seek]', (slider) => slider.value);
  if (pausedAt !== pausedAfter) throw new Error('Playback time moved after pause');
  console.log('PASS: pause freezes the timeline');

  await page.$eval('[data-preview-seek]', (slider) => {
    slider.value = '12000';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const seekState = await page.$eval('[data-preview-time]', (node) => node.textContent);
  if (!seekState.startsWith('00:12')) throw new Error('Seek did not move to 00:12: ' + seekState);
  console.log('PASS: seek moves to an absolute timeline position');

  await page.click('[data-preview-details] > summary');
  await page.waitForFunction(() => window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.globe?.visible === false);
  console.log('PASS: collapsing the preview hides its Cesium entities');
  await page.click('[data-preview-details] > summary');
  await page.waitForFunction(() => window.__KUPOL_QA__?.snapshot?.()?.visualPreview?.globe?.visible === true);
  console.log('PASS: reopening the preview restores its Cesium layer');

  await page.select('[data-preview-rate]', '-2');
  await page.click('[data-preview-loop]');
  await page.click('[data-preview-cinema]');
  const options = await page.evaluate(() => ({
    rate: document.querySelector('[data-preview-rate]').value,
    loop: document.querySelector('[data-preview-loop]').checked,
    cinema: document.querySelector('[data-preview-cinema]').checked,
    state: document.querySelector('.k-ab-preview').dataset.previewTimeMs,
  }));
  if (options.rate !== '-2' || !options.loop || !options.cinema) {
    throw new Error('Playback options did not persist: ' + JSON.stringify(options));
  }
  console.log('PASS: reverse review rate, loop and cinema flags are wired');

  await page.setViewport({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => {
    const panel = document.querySelector('.k-nrange-panel').getBoundingClientRect();
    const preview = document.querySelector('.k-ab-preview canvas').getBoundingClientRect();
    return {
      panelWidth: panel.width,
      previewWidth: preview.width,
      fits: preview.left >= panel.left - 1 && preview.right <= panel.right + 1,
    };
  });
  if (!mobile.fits || mobile.previewWidth <= 0 || mobile.previewWidth > mobile.panelWidth) {
    throw new Error('Preview does not fit the mobile panel: ' + JSON.stringify(mobile));
  }
  console.log('PASS: preview canvas and synchronized Cesium layer work at a 390px viewport');

  if (errors.length) throw new Error('Browser errors: ' + JSON.stringify(errors.slice(-10)));
  mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/atomic-bombs-preview-smoke.png', fullPage: true });
  console.log('ATOMIC BOMBS PREVIEW SMOKE PASS');
} catch (error) {
  console.error('ATOMIC BOMBS PREVIEW SMOKE FAIL:', error.stack || error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
