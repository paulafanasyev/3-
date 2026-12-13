import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer';
import sharp from 'sharp';

const BASE = process.env.KUPOL_BASE_URL || 'http://10.0.2.2:4173';
mkdirSync('artifacts', { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pageErrors = [];
const audioResponses = new Set();

function adb(args, options = {}) {
  try {
    return execFileSync('adb', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
      ...options,
    }).trim();
  } catch (error) {
    const details = [error.message, error.stderr?.toString(), error.stdout?.toString()].filter(Boolean).join('\n');
    throw new Error(`adb ${args.join(' ')} failed:\n${details}`);
  }
}

function pass(message) {
  console.log(`PASS: ${message}`);
}

async function waitFor(fn, label, timeoutMs = 60_000, intervalMs = 300) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < timeoutMs) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

function dismissPixelLauncherAnr() {
  // Chrome's first cold launch can temporarily own the foreground while
  // Android has not yet exposed an accessibility hierarchy. This recovery is
  // optional: onboarding below has its own bounded UI-dump retries. Do not let
  // a missing hierarchy abort the Chrome first-run flow before it can run.
  let nodes;
  try {
    nodes = chromeUiNodes();
  } catch (error) {
    console.log('Pixel Launcher ANR check deferred: Android UI hierarchy is not ready (' + error.message.split('\\n')[0] + ')');
    return false;
  }
  const dialog = nodes.find((entry) => /Pixel Launcher isn't responding/i.test(entry));
  if (!dialog) return false;

  console.log('Android emulator recovery: Pixel Launcher ANR detected');
  const close = nodes.find((entry) => entry.includes('resource-id="android:id/aerr_close"'));
  const wait = nodes.find((entry) => entry.includes('resource-id="android:id/aerr_wait"'));
  const action = close || wait;
  const bounds = action?.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (bounds) {
    const x = Math.round((Number(bounds[1]) + Number(bounds[3])) / 2);
    const y = Math.round((Number(bounds[2]) + Number(bounds[4])) / 2);
    adb(['shell', 'input', 'tap', String(x), String(y)]);
    console.log('Android emulator recovery: dismissed launcher ANR with ' + (close ? 'Close app' : 'Wait'));
  }
  adb(['shell', 'am', 'force-stop', 'com.google.android.apps.nexuslauncher']);
  return true;
}

function chromeUiNodes() {
  const dumpPath = '/sdcard/kupol-chrome-ui.xml';
  // Some Android 15 Play Store emulator images write a valid hierarchy but
  // return a non-zero shell status from uiautomator. Remove stale output first,
  // then accept that status only when this invocation produced valid XML.
  adb(['shell', 'rm', '-f', dumpPath]);
  let dumpError = null;
  try {
    adb(['shell', 'uiautomator', 'dump', dumpPath]);
  } catch (error) {
    dumpError = error;
  }
  const xml = adb(['shell', 'cat', dumpPath]);
  if (!xml.includes('<hierarchy') || !xml.includes('</hierarchy>')) {
    throw new Error(
      'uiautomator did not produce a valid fresh hierarchy'
      + (dumpError ? ': ' + dumpError.message : '')
      + '\\n' + xml.slice(0, 2_000),
    );
  }
  if (dumpError) {
    console.warn('uiautomator returned non-zero after writing valid fresh XML; continuing with verified hierarchy');
  }
  return [...xml.matchAll(/<node\b[^>]*>/g)].map((match) => match[0]);
}

function findChromeUiNode(pattern) {
  return chromeUiNodes().find((entry) => {
    const text = entry.match(/\btext="([^"]*)"/)?.[1] || '';
    const description = entry.match(/\bcontent-desc="([^"]*)"/)?.[1] || '';
    const resourceId = entry.match(/\bresource-id="([^"]*)"/)?.[1] || '';
    const visible = !/\bvisible-to-user="false"/.test(entry);
    return visible && pattern.test(text + ' ' + description + ' ' + resourceId);
  }) || null;
}

function tapChromeUiNode(node, label) {
  const bounds = node?.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!bounds) throw new Error('Chrome UI node has no parsable bounds (' + label + '): ' + (node || 'not found'));
  const x = Math.round((Number(bounds[1]) + Number(bounds[3])) / 2);
  const y = Math.round((Number(bounds[2]) + Number(bounds[4])) / 2);
  console.log('Chrome UI tap "' + label + '" at ' + x + ',' + y + ': ' + node);
  adb(['shell', 'input', 'tap', String(x), String(y)]);
}

async function dismissChromeOptionalPrompts() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const noThanks = findChromeUiNode(/no thanks|not now|maybe later/i);
    if (!noThanks) break;
    tapChromeUiNode(noThanks, 'Dismiss optional Chrome prompt');
    pass('Dismissed optional Chrome prompt with No thanks');
    await sleep(800);
  }
}

function findChromeOmniboxInput() {
  // Match the actual editable URL field, not its non-editable parent
  // location_bar container (the parent may include the security icon).
  return chromeUiNodes().find((entry) => (
    /resource-id="com\.android\.chrome:id\/url_bar"/.test(entry)
    && /class="android\.widget\.EditText"/.test(entry)
    && !/visible-to-user="false"/.test(entry)
  )) || null;
}

async function navigateChromeFlagsPage(flagsUrl, reason) {
  // A VIEW intent delivered to Chrome's existing activity can leave the
  // current /kupol tab untouched. Stop Chrome first, then cold-start it with
  // the internal URL so Android routes the exact destination on launch.
  adb(['shell', 'am', 'force-stop', 'com.android.chrome']);
  const launch = adb([
    'shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW',
    '-d', flagsUrl, '-p', 'com.android.chrome',
  ]);
  console.log('Chrome cold-start navigation to ' + flagsUrl + ': ' + launch.replace(/\\s+/g, ' ').slice(0, 500));

  await waitFor(() => {
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
    return /org\\.chromium\\.chrome\\.browser\\.ChromeTabbedActivity/.test(activity)
      && !/FirstRunActivity/.test(activity)
      ? activity
      : null;
  }, 'Chrome tabbed activity after cold-start navigation to ' + flagsUrl, 20_000, 500);

  const omnibox = await waitFor(() => {
    const node = findChromeOmniboxInput();
    const value = node?.match(/\\btext="([^"]*)"/)?.[1] || '';
    return node && value.toLowerCase().includes(flagsUrl.toLowerCase()) ? node : null;
  }, 'Chrome omnibox to contain ' + flagsUrl, 15_000, 300);

  const actualUrl = omnibox.match(/\\btext="([^"]*)"/)?.[1] || flagsUrl;
  pass('Chrome cold-start navigated to ' + actualUrl + ' (' + reason + ')');
  await sleep(800);
}
async function waitForChromeFlagsSettingsRow(flagsUrl, timeoutMs = 30_000) {
  // The Enhanced ad privacy modal can appear after FirstRunActivity has ended.
  // Dismiss it in the live Chrome process, then type the internal URL into the
  // actual editable URL field; a VIEW intent alone does not navigate this task.
  const deadline = Date.now() + timeoutMs;
  let lastNodes = [];
  let lastDumpError = '';

  while (Date.now() < deadline) {
    try {
      lastNodes = chromeUiNodes();
      lastDumpError = '';
    } catch (error) {
      lastDumpError = error.message;
      await sleep(750);
      continue;
    }

    const privacyAcknowledge = lastNodes.find((entry) => {
      const text = entry.match(/\btext="([^"]*)"/)?.[1] || '';
      const description = entry.match(/\bcontent-desc="([^"]*)"/)?.[1] || '';
      const resourceId = entry.match(/\bresource-id="([^"]*)"/)?.[1] || '';
      return !/\bvisible-to-user="false"/.test(entry)
        && /got it|ack_button/i.test(text + ' ' + description + ' ' + resourceId);
    });
    if (privacyAcknowledge) {
      tapChromeUiNode(privacyAcknowledge, 'Dismiss Chrome privacy notice');
      pass('Dismissed Chrome privacy notice');
      await sleep(800);
      await navigateChromeFlagsPage(flagsUrl, 'after Chrome privacy consent');
      continue;
    }

    const optionalPrompt = lastNodes.find((entry) => {
      const text = entry.match(/\btext="([^"]*)"/)?.[1] || '';
      const description = entry.match(/\bcontent-desc="([^"]*)"/)?.[1] || '';
      const resourceId = entry.match(/\bresource-id="([^"]*)"/)?.[1] || '';
      return !/\bvisible-to-user="false"/.test(entry)
        && /no thanks|not now|maybe later|negative_button/i.test(text + ' ' + description + ' ' + resourceId);
    });
    if (optionalPrompt) {
      tapChromeUiNode(optionalPrompt, 'Dismiss optional Chrome prompt');
      pass('Dismissed optional Chrome prompt while waiting for flags');
      await sleep(800);
      await navigateChromeFlagsPage(flagsUrl, 'after optional Chrome prompt');
      continue;
    }

    const flagNode = lastNodes.find((entry) => {
      const text = entry.match(/\btext="([^"]*)"/)?.[1] || '';
      const description = entry.match(/\bcontent-desc="([^"]*)"/)?.[1] || '';
      const resourceId = entry.match(/\bresource-id="([^"]*)"/)?.[1] || '';
      return !/\bvisible-to-user="false"/.test(entry)
        && /enable command line on non-rooted devices/i.test(text + ' ' + description + ' ' + resourceId);
    });
    if (flagNode) return flagNode;

    await sleep(750);
  }

  throw new Error(
    'Timed out waiting for Chrome command-line flag settings row after editable-omnibox navigation'
    + (lastDumpError ? ': ' + lastDumpError : '')
    + '\nLast Chrome UI nodes:\n' + (lastNodes.join('\n') || 'UI hierarchy empty/unavailable'),
  );
}

async function prepareChromeRemoteDebugging() {
  await dismissChromeOptionalPrompts();

  const adbEnabled = adb(['shell', 'settings', 'get', 'global', 'adb_enabled']).trim();
  if (adbEnabled !== '1') {
    throw new Error('Android ADB debugging must be enabled before discovering Chrome DevTools; adb_enabled=' + adbEnabled);
  }
  pass('Android ADB debugging is enabled for Chrome DevTools socket discovery');

  // Prefer behavioral proof over requiring a particular Chrome settings UI.
  // The startup command line can already expose the standard DevTools socket on
  // Play Store images; when it does, the later /json/version request proves the
  // endpoint itself before Puppeteer attaches. Keep the flags UI as a fallback
  // only when the real socket is not available.
  let startupSocket = null;
  try {
    startupSocket = await waitFor(() => {
      const sockets = adb(['shell', 'sh', '-c', "cat /proc/net/unix | grep -i devtools_remote || true"]);
      return sockets.includes('devtools_remote') ? sockets : null;
    }, 'Chrome DevTools socket from the startup command line', 15_000, 500);
  } catch {
    // No socket yet: continue through the supported Chrome flags UI below.
  }
  if (startupSocket) {
    pass('Chrome DevTools socket is already active from the startup command line');
    return;
  }

  // Official production Chrome builds may ignore /data/local/tmp/chrome-command-line
  // until this setting is explicitly enabled. On non-rooted Play Store builds,
  // retain the UI route when the behavioral socket check above did not succeed.
  const flagsUrl = 'chrome://flags';
  await navigateChromeFlagsPage(flagsUrl, 'initial navigation');
  const flagNode = await waitForChromeFlagsSettingsRow(flagsUrl, 30_000);
  tapChromeUiNode(flagNode, 'Open Enable command line on non-rooted devices');
  await sleep(500);

  let nodes = chromeUiNodes();
  let enabledNode = nodes.find((entry) => /\btext="Enabled"\b/i.test(entry));
  if (!enabledNode) {
    const label = findChromeUiNode(/enable command line on non-rooted devices/i);
    const bounds = label?.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    const centerY = bounds ? (Number(bounds[2]) + Number(bounds[4])) / 2 : 0;
    const defaults = nodes.filter((entry) => /\btext="Default"\b/i.test(entry));
    const nearest = defaults.sort((a, b) => {
      const ay = a.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      const by = b.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      return Math.abs((ay ? (Number(ay[2]) + Number(ay[4])) / 2 : 1e9) - centerY)
        - Math.abs((by ? (Number(by[2]) + Number(by[4])) / 2 : 1e9) - centerY);
    })[0];
    if (!nearest) throw new Error('Chrome command-line flag dropdown was not exposed in the accessibility tree');
    tapChromeUiNode(nearest, 'Open command-line flag dropdown');
    enabledNode = await waitFor(() => chromeUiNodes().find((entry) => /\btext="Enabled"\b/i.test(entry)),
      'Enabled option for Chrome command-line flag', 10_000, 500);
  }
  tapChromeUiNode(enabledNode, 'Enable command line on non-rooted devices');
  pass('Chrome command-line support enabled in chrome://flags');

  // Restart after the flag has been persisted, then relaunch the game with the
  // underscore-prefixed command line already installed in /data/local/tmp.
  adb(['shell', 'am', 'force-stop', 'com.android.chrome']);
  const launch = adb(['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW',
    '-d', BASE + '/kupol', '-p', 'com.android.chrome']);
  console.log('Chrome relaunch after enabling command-line support: ' + launch.replace(/\s+/g, ' ').slice(0, 500));
}
async function tapChromeFirstRunButton(pattern, label, timeoutMs = 12_000) {
  let lastUi = '';
  let attempts = 0;
  try {
    return await waitFor(() => {
      attempts += 1;
      const nodes = chromeUiNodes();
      lastUi = nodes.join('\n');
      const node = nodes.find((entry) => {
        const text = entry.match(/\btext="([^"]*)"/)?.[1] || '';
        const description = entry.match(/\bcontent-desc="([^"]*)"/)?.[1] || '';
        const resourceId = entry.match(/\bresource-id="([^"]*)"/)?.[1] || '';
        const visible = !/\bvisible-to-user="false"/.test(entry);
        return visible && pattern.test(text + ' ' + description + ' ' + resourceId);
      });
      if (!node) return null;
      const bounds = node.match(/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      if (!bounds) {
        console.log('Chrome first-run matched node has no parsable bounds: ' + node);
        return null;
      }
      const x = Math.round((Number(bounds[1]) + Number(bounds[3])) / 2);
      const y = Math.round((Number(bounds[2]) + Number(bounds[4])) / 2);
      console.log('Chrome first-run button matched: ' + node);
      console.log('Chrome first-run tap coordinates: ' + x + ',' + y);
      adb(['shell', 'input', 'tap', String(x), String(y)]);
      pass('Chrome first-run: ' + label);
      return true;
    }, label, timeoutMs, 500);
  } catch (error) {
    console.log('Chrome first-run diagnostic for "' + label + '": attempts=' + attempts + '; wait=' + error.message);
    console.log('Chrome first-run UI nodes at timeout:\n' + (lastUi || 'UI hierarchy empty/unavailable'));
    return false;
  }
}
async function checkLayout(page, label) {
  const result = await page.evaluate(() => {
    const selectors = ['.k-top', '.k-left', '.k-right', '.k-chron', '.k-end', '.k-zoom', '.k-nrange-trigger'];
    const elements = selectors.flatMap((selector) => [...document.querySelectorAll(selector)]);
    const visible = elements.filter((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    });
    return {
      width: innerWidth,
      height: innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      outside: visible.map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          selector: typeof element.className === 'string' ? element.className : element.tagName,
          left: rect.left,
          right: rect.right,
        };
      }).filter((rect) => rect.left < -1 || rect.right > innerWidth + 1),
    };
  });
  assert.ok(result.width > 250 && result.height > 250, `${label}: invalid browser viewport ${result.width}x${result.height}`);
  assert.ok(result.documentWidth <= result.width + 1, `${label}: horizontal document overflow ${JSON.stringify(result)}`);
  assert.equal(result.outside.length, 0, `${label}: HUD elements exceed screen ${JSON.stringify(result.outside)}`);
  pass(`${label}: Android viewport ${result.width}x${result.height}, no horizontal overflow`);
  return result;
}

async function countChangedPixels(before, after) {
  const options = { width: 180, height: 360, fit: 'fill' };
  const a = await sharp(before).resize(options).removeAlpha().raw().toBuffer();
  const b = await sharp(after).resize(options).removeAlpha().raw().toBuffer();
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) changed += 1;
  }
  return changed;
}

let browser;
let page;
try {
  const sdk = adb(['shell', 'getprop', 'ro.build.version.sdk']);
  assert.ok(Number(sdk) >= 35, `Android API 35 or later required, got ${sdk}`);
  pass(`Android emulator booted (API ${sdk})`);

  const chromePackage = adb(['shell', 'pm', 'path', 'com.android.chrome'], { encoding: 'utf8' });
  assert.match(chromePackage, /package:/, 'Google Chrome must be installed in the Google Play emulator image');
  pass('Google Chrome package is installed');

  adb(['shell', 'wm', 'size', '1080x2400']);
  adb(['shell', 'wm', 'density', '480']);
  adb(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0']);
  adb(['shell', 'settings', 'put', 'system', 'user_rotation', '0']);
  // Chrome exposes the localabstract DevTools socket only after its process is
  // started. Enable the emulator's developer settings, launch the target tab,
  // wait for that socket, and only then create the host-side ADB forward.
  adb(['shell', 'settings', 'put', 'global', 'development_settings_enabled', '1']);
  adb(['shell', 'settings', 'put', 'global', 'adb_enabled', '1']);
  // Chromium's ChromeDriver implementation sets the app debug flag before
  // writing /data/local/tmp/chrome-command-line. Without that flag, Chrome
  // reads a protected /data/local path and the shell cannot write it.
  adb(['shell', 'am', 'set-debug-app', '--persistent', 'com.android.chrome']);
  adb(['shell', 'echo "_ --remote-debugging-port=9222" > /data/local/tmp/chrome-command-line']);
  const chromeCommandLine = adb(['shell', 'cat', '/data/local/tmp/chrome-command-line']);
  assert.match(chromeCommandLine, /--remote-debugging-port=9222/, 'Chrome remote debugging flag must be installed before launch');
  pass('Chrome remote debugging command line configured before app launch');
  adb(['shell', 'am', 'force-stop', 'com.android.chrome']);
  const launch = adb(['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `${BASE}/kupol`, '-p', 'com.android.chrome']);
  console.log(`Chrome launch result: ${launch.replace(/\s+/g, ' ').slice(0, 500)}`);

  // Pixel Launcher can ANR on a cold Google Play AVD while Chrome starts.
  // The launcher is not needed for browser QA; dismiss its system ANR dialog
  // and stop the launcher process so it cannot block Chrome's first-run UI.
  dismissPixelLauncherAnr();

  // Complete the browser's one-time native welcome/sign-in flow. On a fresh
  // Google Play emulator image it blocks the deep-link URL and DevTools socket.
  // Continue without adding a Google account.
  // Chrome Play Store images may land directly on the welcome page where
  // "Use without an account" is the primary dismissal action (there is no
  // "Accept & continue" button on that screen). Handle both variants and any
  // subsequent sync prompt before waiting for the DevTools socket.
  let chromeFirstRunComplete = false;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
    if (!/FirstRunActivity/.test(activity)) {
      chromeFirstRunComplete = true;
      break;
    }

    const skipped = await tapChromeFirstRunButton(
      /use without an account|no thanks|negative_button|skip|not now|signin_fre_dismiss_button/i,
      'Use without an account / skip sign-in',
      3_000,
    );
    if (skipped) {
      await sleep(750);
      continue;
    }

    const accepted = await tapChromeFirstRunButton(
      /terms_accept|accept.*continue|accept.*terms/i,
      'Accept & continue',
      3_000,
    );
    if (accepted) {
      await sleep(750);
      continue;
    }

    // Chrome may still be rendering the first-run page (logo/progress spinner).
    // Do not abandon onboarding just because the action buttons are not ready yet.
    console.log('Chrome first-run UI is still loading; retry ' + (attempt + 1) + '/12');
    await sleep(1_000);
  }
  if (!chromeFirstRunComplete) {
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
    chromeFirstRunComplete = !/FirstRunActivity/.test(activity);
  }
  if (!chromeFirstRunComplete) {
    throw new Error(
      'Chrome first-run onboarding did not finish after 12 retries. UI nodes:\\n'
      + chromeUiNodes().join('\\n'),
    );
  }

  // Connect through Chrome's standard Android ADB DevTools socket after
  // explicitly enabling command-line support for non-rooted production builds.
  await prepareChromeRemoteDebugging();

  await waitFor(() => {
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
    const ps = adb(['shell', 'ps', '-A']);
    const sockets = adb(['shell', 'sh', '-c', "cat /proc/net/unix | grep -i devtools_remote || true"]);
    if (!/FirstRunActivity/.test(activity) && ps.includes('com.android.chrome') && sockets.includes('devtools_remote')) {
      pass('Chrome DevTools socket available through the standard Android ADB interface');
      console.log('Chrome activity ready; DevTools socket: ' + sockets.replace(/\s+/g, ' ').slice(0, 500));
      return sockets;
    }
    return null;
  }, 'Chrome Android DevTools socket after first-run setup', 60_000, 1_000).catch((error) => {
    const ps = adb(['shell', 'ps', '-A']).split('\n').filter((line) => /com\.android\.chrome|org\.chromium/i.test(line)).slice(-12).join('\n');
    const sockets = adb(['shell', 'sh', '-c', "cat /proc/net/unix | grep -i devtools_remote || true"]);
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']).split('Hist #')[0].slice(0, 1_000);
    const ui = chromeUiNodes().slice(0, 30).join('\n');
    const logcat = adb(['logcat', '-d', '-t', '500']).split('\n').filter((line) => /chrom(e|ium)|devtools|crash|fatal/i.test(line)).slice(-40).join('\n');
    throw new Error(error.message + '\nChrome processes=\n' + (ps || 'none') + '\nDevTools sockets=' + (sockets || 'none') + '\nActivity snapshot=\n' + activity + '\nChrome UI=\n' + ui + '\nChrome logcat=\n' + logcat);
  });

  try { adb(['forward', '--remove', 'tcp:9222']); } catch { /* no previous forward */ }
  adb(['forward', 'tcp:9222', 'localabstract:chrome_devtools_remote']);
  console.log(`ADB forwards: ${adb(['forward', '--list'])}`);

  await waitFor(async () => {
    const response = await fetch('http://127.0.0.1:9222/json/version');
    return response.ok ? response.json() : null;
  }, 'Chrome remote debugging endpoint', 30_000);

  browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const pages = await browser.pages();
  page = pages.find((candidate) => candidate.url().includes('/kupol')) || pages[0] || await browser.newPage();
  await page.goto('about:blank');
  await page.evaluateOnNewDocument(() => {
    const NativeAudio = window.Audio;
    Object.defineProperty(window, '__KUPOL_AUDIO_EVENTS__', { value: [], configurable: true });
    function TrackedAudio(source) {
      const audio = new NativeAudio(source);
      const nativePlay = audio.play.bind(audio);
      audio.play = (...args) => {
        const event = { src: audio.src, fulfilled: false, error: null };
        window.__KUPOL_AUDIO_EVENTS__.push(event);
        const result = nativePlay(...args);
        if (result && typeof result.then === 'function') {
          result.then(() => { event.fulfilled = true; }, (error) => { event.error = String(error?.message || error); });
        } else {
          event.fulfilled = true;
        }
        return result;
      };
      return audio;
    }
    TrackedAudio.prototype = NativeAudio.prototype;
    Object.setPrototypeOf(TrackedAudio, NativeAudio);
    window.Audio = TrackedAudio;
  });
  page.setDefaultTimeout(120_000);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    if (response.url().includes('/audio/nuclear/')) {
      audioResponses.add(`${response.url().split('/').pop()}:${response.status()}`);
    }
  });

  const health = await fetch(`${BASE}/api/health`);
  assert.equal(health.status, 200, 'production health endpoint must return HTTP 200');
  assert.equal((await health.json()).ok, true, 'production health endpoint payload');
  await page.goto(`${BASE}/kupol`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForSelector('.cesium-widget canvas', { timeout: 120_000 });
  await page.waitForSelector('.k-nrange-trigger', { timeout: 120_000 });
  await page.waitForSelector('.k-start .k-nations button[data-id]', { timeout: 120_000 });
  pass('production /kupol loaded in Android Chrome and Cesium canvas mounted');
  const portrait = await checkLayout(page, 'portrait/touch');

  await page.tap('.k-start .k-nations button[data-id]');
  await page.waitForSelector('.k-start', { hidden: true, timeout: 45_000 });
  await waitFor(
    () => page.evaluate(() => Number.isFinite(window.__kupol?.state?.turn)),
    'game session over WebSocket',
    45_000,
  );
  pass('touch selection starts a playable game session');

  await page.tap('.k-nrange-trigger');
  await page.waitForSelector('.k-nrange-panel:not([hidden])', { timeout: 30_000 });
  await page.tap('#k-nrange-city-query');
  await page.type('#k-nrange-city-query', 'Hanoi', { delay: 65 });
  await page.waitForFunction(() => {
    const select = document.querySelector('#k-nrange-city-results');
    return select && [...select.options].some((option) => option.textContent.startsWith('Hanoi ·'));
  }, { timeout: 30_000 });
  const hanoi = await page.$eval('#k-nrange-city-results', (select) => (
    [...select.options].find((option) => option.textContent.startsWith('Hanoi ·'))?.value ?? null
  ));
  assert.ok(hanoi, 'offline populated-place catalogue must contain Hanoi');
  await page.select('#k-nrange-city-results', hanoi);
  await page.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Выбран город: Hanoi'));
  await page.waitForFunction(() => {
    const probe = window.__KUPOL_QA__?.snapshot();
    return probe?.target?.name === 'Hanoi' && probe?.camera?.aimDot > 0.97
      && probe?.camera?.height > 0 && probe.camera.height < 1_000_000;
  }, { timeout: 45_000 });
  pass('Hanoi selection moves the real Cesium camera to city scale');

  await page.keyboard.press('Escape');
  const beforeBlast = await page.screenshot({ type: 'png' });
  await page.tap('[data-test]');
  await page.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Испытание выполнено'), { timeout: 90_000 });
  await page.waitForFunction(() => {
    const probe = window.__KUPOL_QA__?.snapshot();
    return probe?.lastTestResult?.ok === true && probe.damageEntities > 0 && probe.nuclearLive === true;
  }, { timeout: 45_000 });
  const probe = await page.evaluate(() => window.__KUPOL_QA__.snapshot());
  assert.ok(probe.damageEntities > 0, 'Cesium damage entities were generated');
  assert.equal(probe.nuclearLive, true, 'nuclear volumetric effect is active');
  const afterBlast = await page.screenshot({ type: 'png' });
  const changedPixels = await countChangedPixels(beforeBlast, afterBlast);
  assert.ok(changedPixels >= 80, `Android rendered scene must visibly change after the strike; got ${changedPixels} changed samples`);
  pass(`Android WebGL rendered nuclear effect; ${probe.damageEntities} damage entities, ${changedPixels} changed pixel samples`);

  await waitFor(() => page.evaluate(() => {
    const events = window.__KUPOL_AUDIO_EVENTS__ || [];
    return events.some((event) => event.src.endsWith('/trinity-front.ogg') && event.fulfilled)
      && events.some((event) => event.src.endsWith('/trinity-tail.ogg') && event.fulfilled);
  }), 'front and tail audio playback promises', 30_000);
  assert.ok([...audioResponses].some((value) => /^trinity-front\.ogg:(200|206)$/.test(value)), 'front audio HTTP request succeeds');
  assert.ok([...audioResponses].some((value) => /^trinity-tail\.ogg:(200|206)$/.test(value)), 'tail audio HTTP request succeeds');
  pass('Android Chrome resolves both front and tail audio playback promises');

  await page.tap('[data-reset]');
  await page.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('очищены'));
  await page.tap('.k-nrange-close');
  pass('touch reset clears test effects and panel closes');

  // Rotate the actual Android virtual display, not just a desktop browser viewport.
  adb(['shell', 'settings', 'put', 'system', 'user_rotation', '1']);
  adb(['shell', 'wm', 'size', '2400x1080']);
  await waitFor(async () => {
    const dimensions = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    return dimensions.width > dimensions.height ? dimensions : null;
  }, 'Android landscape rotation', 30_000);
  const landscape = await checkLayout(page, 'landscape/touch');
  assert.ok(landscape.width > landscape.height, 'emulator must really be in landscape orientation');
  await page.screenshot({ path: 'artifacts/kupol-android-landscape.png', type: 'png' });
  pass('Android emulator rotated to landscape and HUD remains inside the screen');

  // Restore portrait, then reload to verify the server-backed session resumes.
  adb(['shell', 'settings', 'put', 'system', 'user_rotation', '0']);
  adb(['shell', 'wm', 'size', '1080x2400']);
  await waitFor(async () => {
    const dimensions = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    return dimensions.height > dimensions.width ? dimensions : null;
  }, 'Android portrait restoration', 30_000);
  const turnBeforeReload = await page.evaluate(() => window.__kupol?.state?.turn ?? null);
  assert.ok(Number.isFinite(turnBeforeReload), 'game turn exists before reload');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForSelector('.cesium-widget canvas', { timeout: 120_000 });
  await waitFor(() => page.evaluate(() => (
    !!window.__kupol && Number.isFinite(window.__kupol.state?.turn) && !document.querySelector('.k-start')
  )), 'game session restored after Android Chrome reload', 60_000);
  const turnAfterReload = await page.evaluate(() => window.__kupol.state.turn);
  assert.equal(turnAfterReload, turnBeforeReload, 'game session turn must survive browser reload');
  pass(`Android browser reload restored the same session at turn ${turnAfterReload}`);

  assert.equal(pageErrors.length, 0, `Android page has no uncaught JavaScript errors: ${pageErrors.join('; ')}`);
  mkdirSync('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/kupol-android-portrait.png', type: 'png' });
  writeFileSync('artifacts/kupol-android-device.txt', [
    `Android API: ${sdk}`,
    `Portrait viewport: ${portrait.width}x${portrait.height}`,
    `Landscape viewport: ${landscape.width}x${landscape.height}`,
    `Turn after reload: ${turnAfterReload}`,
    `Damage entities: ${probe.damageEntities}`,
    `Changed pixel samples: ${changedPixels}`,
    `Audio responses: ${[...audioResponses].join(', ')}`,
  ].join('\n'));
  writeFileSync('artifacts/kupol-android-screen.png', execFileSync('adb', ['exec-out', 'screencap', '-p']));
  pass('Android screenshots and emulator evidence saved');
  console.log('ANDROID EMULATOR SMOKE PASS');
} catch (error) {
  console.error('ANDROID EMULATOR SMOKE FAIL: ' + (error.stack || error));
  try {
    mkdirSync('artifacts', { recursive: true });
    let activity = 'unavailable';
    let ui = 'unavailable';
    let logcat = 'unavailable';
    let screenshot = 'not captured';
    try { activity = adb(['shell', 'dumpsys', 'activity', 'activities']).split('\n').slice(0, 80).join('\n'); } catch (diagnosticError) { activity = String(diagnosticError); }
    try { ui = chromeUiNodes().join('\n') || 'UI hierarchy empty'; } catch (diagnosticError) { ui = String(diagnosticError); }
    try {
      logcat = adb(['logcat', '-d', '-t', '800']).split('\n')
        .filter((line) => /chrom(e|ium)|devtools|fatal|exception|crash|AndroidRuntime/i.test(line))
        .slice(-160).join('\n');
    } catch (diagnosticError) { logcat = String(diagnosticError); }
    try {
      writeFileSync('artifacts/kupol-android-failure.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 15_000 }));
      screenshot = 'artifacts/kupol-android-failure.png';
    } catch (diagnosticError) { screenshot = 'capture failed: ' + String(diagnosticError); }
    writeFileSync('artifacts/kupol-android-failure.txt', [
      'Failure: ' + (error.stack || error),
      'Screenshot: ' + screenshot,
      'Activity snapshot:\n' + activity,
      'Chrome UI hierarchy:\n' + ui,
      'Filtered logcat:\n' + logcat,
    ].join('\n\n'));
    console.log('Android failure diagnostics saved: ' + screenshot + ', artifacts/kupol-android-failure.txt');
  } catch (diagnosticError) {
    console.warn('Could not save Android failure diagnostics: ' + String(diagnosticError));
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.disconnect().catch(() => {});
  // The emulator is disposable, but leave no persistent debug-app setting or
  // command-line override behind if this script is reused on a developer device.
  try { adb(['shell', 'am', 'clear-debug-app']); } catch { /* emulator may already be shutting down */ }
  try { adb(['shell', 'rm', '-f', '/data/local/tmp/chrome-command-line']); } catch { /* emulator may already be shutting down */ }
}