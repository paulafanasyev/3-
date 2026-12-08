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
  const nodes = chromeUiNodes();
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

let lastChromeUiDumpError = null;

function chromeUiNodes() {
  const dumpPath = '/sdcard/kupol-chrome-ui.xml';
  let lastError = null;

  // ADB can briefly report the emulator as online before uiautomator is ready.
  // Never let a missing dump file abort the entire smoke test on the first read.
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      adb(['shell', 'rm', '-f', dumpPath]);
      const dumpOutput = adb(['shell', 'uiautomator', 'dump', dumpPath]);
      const xml = adb(['shell', 'cat', dumpPath]);
      const nodes = [...xml.matchAll(/<node\b[^>]*>/g)].map((match) => match[0]);
      if (nodes.length > 0) {
        lastChromeUiDumpError = null;
        return nodes;
      }
      lastError = `uiautomator dump produced no UI nodes (attempt ${attempt}/3): ${dumpOutput || 'empty dump output'}`;
    } catch (error) {
      lastError = `uiautomator UI dump attempt ${attempt}/3 failed: ${error.message}`;
    }
  }

  lastChromeUiDumpError = lastError || 'uiautomator UI dump unavailable';
  console.warn('Android UI hierarchy unavailable: ' + lastChromeUiDumpError);
  return [];
}
function collectChromeProfileDiagnostics({
  phase,
  chromeDataDir,
  chromeDebugDataDir,
  chromePackageDump,
  deviceChromeCommandLine,
}) {
  const safe = (label, args) => {
    try {
      return `${label}:\n${adb(args)}`;
    } catch (error) {
      return `${label}:\n<unavailable> ${error.message}`;
    }
  };
  const processTable = safe('Chrome process table', ['shell', 'ps', '-A']);
  const processLines = processTable.split('\n').filter((line) => /com\.android\.chrome|org\.chromium/i.test(line));
  const pids = processLines
    .map((line) => line.trim().split(/\s+/)[1])
    .filter((pid) => /^\d+$/.test(pid || ''));
  const processCommandLines = pids.map((pid) => safe(
    `Chrome PID ${pid} command line`,
    ['shell', 'cat', `/proc/${pid}/cmdline`],
  )).join('\n');
  const paths = [
    ['Chrome package data directory', chromeDataDir],
    ['Custom debugging profile', chromeDebugDataDir],
    ['Custom profile Default directory', `${chromeDebugDataDir}/Default`],
    ['Custom profile Preferences', `${chromeDebugDataDir}/Default/Preferences`],
    ['Default app_chrome directory', `${chromeDataDir}/app_chrome`],
    ['Default app_chrome profile', `${chromeDataDir}/app_chrome/Default`],
    ['Default app_chrome Preferences', `${chromeDataDir}/app_chrome/Default/Preferences`],
  ];
  const pathListings = paths.map(([label, path]) => safe(
    `${label} (${path})`,
    ['shell', 'ls', '-la', path],
  )).join('\n');
  const logcat = safe('Filtered Chrome logcat', ['logcat', '-d', '-t', '1200'])
    .split('\n')
    .filter((line) => /chrom(e|ium)|fatal|crash|profile|prefs|sqlite|sandbox/i.test(line))
    .slice(-120)
    .join('\n');
  const unixSockets = safe('Chrome-related UNIX sockets', ['shell', 'cat', '/proc/net/unix'])
    .split('\n')
    .filter((line) => /chrome|webview|devtools/i.test(line))
    .join('\n');
  const activity = safe('Android activities', ['shell', 'dumpsys', 'activity', 'activities'])
    .split('\n')
    .filter((line) => /mResumedActivity|topResumedActivity|com\.android\.chrome|FirstRunActivity/i.test(line))
    .slice(-40)
    .join('\n');
  const ui = chromeUiNodes().join('\n');
  const commandLine = safe('Injected Chrome command-line', ['shell', 'cat', deviceChromeCommandLine]);
  const selinux = safe('SELinux mode', ['shell', 'getenforce']);
  const packageMetadata = chromePackageDump
    .split('\n')
    .filter((line) => /dataDir|userId|appId|flags=|pkgFlags/i.test(line))
    .join('\n');

  return [
    `Chrome profile diagnostics (${phase})`,
    `Derived dataDir: ${chromeDataDir}`,
    `Isolated user-data-dir: ${chromeDebugDataDir}`,
    'Chrome package metadata:',
    packageMetadata || '<no matching package metadata>',
    pathListings,
    processTable,
    'Chrome process command lines:',
    processCommandLines || '<no Chrome process found>',
    unixSockets,
    activity,
    'Chrome UI hierarchy:',
    ui || '<no UI nodes>',
    commandLine,
    selinux,
    'Chrome-related logcat (last 120 matching lines):',
    logcat || '<no matching logcat entries>',
  ].join('\n\n');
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
    if (lastChromeUiDumpError) console.log('Chrome first-run UI dump diagnostic: ' + lastChromeUiDumpError);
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
  assert.match(chromePackage, /package:/, 'Google Chrome must be installed in the Google APIs userdebug emulator image');
  pass('Google Chrome package is installed');

  adb(['shell', 'wm', 'size', '1080x2400']);
  adb(['shell', 'wm', 'density', '480']);
  adb(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0']);
  adb(['shell', 'settings', 'put', 'system', 'user_rotation', '0']);
  // Chrome for Android reads its command-line switches from
  // /data/local/tmp/chrome-command-line (Chromium Telemetry convention). The first token is the argv[0]
  // placeholder used by Chromium's Android command-line parser.
  const buildType = adb(['shell', 'getprop', 'ro.build.type']);
  const debuggable = adb(['shell', 'getprop', 'ro.debuggable']);
  assert.equal(debuggable, '1', `Chrome CDP requires a userdebug emulator image (buildType=${buildType}, ro.debuggable=${debuggable})`);
  pass(`Android emulator image is debuggable (${buildType}, ro.debuggable=${debuggable})`);
  // Switch ADB to root before touching Chrome's private app-data directory.
  // userdebug enables adb root, but shell mkdir is still unprivileged until this.
  adb(['root']);
  await waitFor(() => adb(['get-state']) === 'device', 'ADB root reconnection', 30_000, 500);
  const chromePackageDump = adb(['shell', 'dumpsys', 'package', 'com.android.chrome']);
  const chromeDataDir = chromePackageDump.match(/dataDir\s*=\s*([^\s]+)/)?.[1]
    || '/data/user/0/com.android.chrome';
  const chromeUidDump = adb(['shell', 'cmd', 'package', 'list', 'packages', '-U', 'com.android.chrome']);
  const chromeUid = chromeUidDump.match(/\buid:(\d+)\b/)?.[1]
    || chromePackageDump.match(/\b(?:userId|appId)\s*=\s*(\d+)\b/)?.[1];
  assert.ok(chromeUid,
    'Package Manager must report Chrome app UID; package UID output: ' + chromeUidDump.trim()
    + '; package metadata: ' + chromePackageDump.split('\n').filter(line => /dataDir|userId|appId/i.test(line)).join(' | '));
  const chromeDebugDataDir = `${chromeDataDir}/kupol-debug-profile`;
  adb(['shell', 'mkdir', '-p', chromeDebugDataDir]);
  adb(['shell', 'chown', `${chromeUid}:${chromeUid}`, chromeDebugDataDir]);
  adb(['shell', 'chmod', '0700', chromeDebugDataDir]);
  const debugDirListing = adb(['shell', 'ls', '-ldn', chromeDebugDataDir]);
  const debugDirFields = debugDirListing.trim().split(/\s+/);
  assert.ok(debugDirFields.length >= 4 && debugDirFields[0].startsWith('d')
    && debugDirFields[2] === chromeUid && debugDirFields[3] === chromeUid,
    'Isolated Chrome debugging profile must be owned by the Chrome app UID: ' + debugDirListing);
  pass(`Created isolated Chrome debugging profile at ${chromeDebugDataDir} (uid=${chromeUid})`);
  adb(['shell', 'settings', 'put', 'global', 'development_settings_enabled', '1']);
  adb(['shell', 'settings', 'put', 'global', 'adb_enabled', '1']);
  const selinuxMode = adb(['shell', 'getenforce']).trim();
  if (selinuxMode === 'Enforcing') {
    // Chromium Telemetry temporarily disables SELinux so Chrome can read the
    // protected /data/local/chrome-command-line file on Android N+.
    adb(['shell', 'setenforce', '0']);
    pass('SELinux temporarily permissive for Chrome command-line startup');
  }
  // Chrome 136+ ignores remote-debugging switches for its default profile.
  // Use a separate app-owned data directory so CDP is enabled without exposing
  // the emulator's normal Chrome profile.
  const chromeCommandLine = `chrome --remote-debugging-port=9222 --user-data-dir=${chromeDebugDataDir} --disable-fre --no-default-browser-check --no-first-run`;
  const localChromeCommandLine = 'artifacts/chrome-command-line';
  const deviceChromeCommandLine = '/data/local/tmp/chrome-command-line';
  writeFileSync(localChromeCommandLine, chromeCommandLine, 'utf8');
  adb(['push', localChromeCommandLine, deviceChromeCommandLine]);
  adb(['shell', 'chmod', '0644', deviceChromeCommandLine]);
  const storedCommandLine = adb(['shell', 'cat', deviceChromeCommandLine]).trim();
  assert.equal(storedCommandLine, chromeCommandLine, 'Chrome command-line flags are written to the supported path');
  adb(['shell', 'am', 'set-debug-app', '--persistent', 'com.android.chrome']);
  adb(['shell', 'am', 'force-stop', 'com.android.chrome']);
  const launch = adb(['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `${BASE}/kupol`, '-p', 'com.android.chrome']);
  console.log(`Chrome launch result: ${launch.replace(/\s+/g, ' ').slice(0, 500)}`);

  // Pixel Launcher can ANR on a cold Google APIs AVD while Chrome starts.
  // The launcher is not needed for browser QA; dismiss its system ANR dialog
  // and stop the launcher process so it cannot block Chrome's first-run UI.
  dismissPixelLauncherAnr();

  // Complete any remaining native welcome/sign-in UI before gameplay.
  // Continue without adding a Google account.
  // Fresh Chrome images may land directly on the welcome page where
  // "Use without an account" is the primary dismissal action (there is no
  // "Accept & continue" button on that screen). Handle both variants and any
  // subsequent sync prompt before waiting for the DevTools socket.
  let chromeFirstRunComplete = false;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
    const visibleNodes = chromeUiNodes();
    const notificationPrompt = visibleNodes.some((entry) => /Chrome notifications make things easier/i.test(entry));
    if (notificationPrompt) {
      // Newer Chrome versions can show this modal after FirstRunActivity has
      // already finished. Dismiss only the positively identified notification
      // prompt; otherwise the modal can sit above the tab and block CDP startup.
      const dismissed = await tapChromeFirstRunButton(
        /no thanks|negative_button/i,
        'Dismiss Chrome notifications prompt',
        3_000,
      );
      if (!dismissed) {
        throw new Error('Chrome notification prompt is visible but its No thanks action could not be tapped. UI nodes:\\n'
          + visibleNodes.join('\\n'));
      }
      await sleep(750);
      continue;
    }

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
      + chromeUiNodes().join('\\n')
      + '\\nLast UI dump error: ' + (lastChromeUiDumpError || 'none'),
    );
  }

  // Chromium Telemetry enables remote debugging both through startup flags
  // and the Chrome profile preference. Keep both mechanisms explicit and verify
  // the persisted preference before waiting for the abstract DevTools socket.
  let devToolsSocketNames = [];
  try {
    const preferencesPath = `${chromeDebugDataDir}/Default/Preferences`;
    // Capture the live Chrome process, selected profile directories, UI and logcat
    // before force-stop. If Preferences never appears, the post-stop snapshot below
    // preserves the evidence instead of failing before diagnostics can be written.
    const beforeStopDiagnostics = collectChromeProfileDiagnostics({
      phase: 'before Chrome force-stop',
      chromeDataDir,
      chromeDebugDataDir,
      chromePackageDump,
      deviceChromeCommandLine,
    });
    writeFileSync('artifacts/android-chrome-profile-before-stop.txt', beforeStopDiagnostics, 'utf8');
    console.log(beforeStopDiagnostics);
    adb(['shell', 'am', 'force-stop', 'com.android.chrome']);
    let profileListing;
    try {
      profileListing = await waitFor(() => {
        try {
          return adb(['shell', 'ls', '-ln', preferencesPath]);
        } catch {
          return null;
        }
      }, 'Chrome Preferences exists at dataDir-derived default path', 30_000, 500);
    } catch (error) {
      const afterStopDiagnostics = collectChromeProfileDiagnostics({
        phase: 'after Chrome force-stop; Preferences wait failed',
        chromeDataDir,
        chromeDebugDataDir,
        chromePackageDump,
        deviceChromeCommandLine,
      });
      writeFileSync('artifacts/android-chrome-profile-failure.txt', afterStopDiagnostics, 'utf8');
      console.error(afterStopDiagnostics);
      throw new Error(error.message + '\n' + afterStopDiagnostics);
    }
    // Android's toybox stat does not consistently support GNU stat's -c
    // format option. Parse the portable ls -ln output instead.
    const profileFields = profileListing.trim().split(/\s+/);
    assert.ok(profileFields.length >= 6 && profileFields[0].startsWith('-'),
      'Chrome Preferences metadata must be readable from ls -ln: ' + JSON.stringify(profileListing.trim()));
    const [profilePermissions, , profileUid, profileGid, profileSize] = profileFields;
    assert.ok(Number(profileSize) > 0, 'Chrome Preferences file is non-empty');
    const permissionDigits = [profilePermissions.slice(1, 4), profilePermissions.slice(4, 7), profilePermissions.slice(7, 10)]
      .map((permissions) => (permissions[0] === 'r' ? 4 : 0)
        + (permissions[1] === 'w' ? 2 : 0)
        + (permissions[2] === 'x' || permissions[2] === 's' || permissions[2] === 't' ? 1 : 0));
    const profileMode = permissionDigits.join('');
    const profileOwner = `${profileUid}:${profileGid}`;
    console.log(`Chrome profile Preferences found at ${preferencesPath} (size=${profileSize}, owner=${profileOwner}, mode=${profileMode})`);
    const preferences = JSON.parse(adb(['shell', 'cat', preferencesPath]));
    const previousRemoteEnabled = preferences.devtools?.remote_enabled === true;
    preferences.devtools = { ...(preferences.devtools || {}), remote_enabled: true };

    // Preserve the original profile file's ownership and mode when replacing
    // it. This keeps the profile readable by Chrome after the root ADB write.
    // Preserve the metadata read above when replacing the existing file.
    const localPreferencesPath = 'artifacts/chrome-preferences.json';
    const temporaryPreferencesPath = preferencesPath + '.kupol-tmp';
    writeFileSync(localPreferencesPath, JSON.stringify(preferences), 'utf8');
    adb(['push', localPreferencesPath, temporaryPreferencesPath]);
    adb(['shell', 'chown', profileOwner, temporaryPreferencesPath]);
    adb(['shell', 'chmod', profileMode, temporaryPreferencesPath]);
    adb(['shell', 'mv', temporaryPreferencesPath, preferencesPath]);

    const persistedPreferences = JSON.parse(adb(['shell', 'cat', preferencesPath]));
    assert.equal(persistedPreferences.devtools?.remote_enabled, true,
      'Chrome profile enables DevTools remote debugging');
    pass(`Chrome DevTools preference persisted (previous remote_enabled=${previousRemoteEnabled})`);

    const restart = adb(['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `${BASE}/kupol`, '-p', 'com.android.chrome']);
    console.log(`Chrome restart after DevTools preference: ${restart.replace(/\s+/g, ' ').slice(0, 500)}`);

    devToolsSocketNames = await waitFor(() => {
      const activity = adb(['shell', 'dumpsys', 'activity', 'activities']);
      const ps = adb(['shell', 'ps', '-A']);
      const sockets = adb(['shell', 'cat', '/proc/net/unix']).split('\n')
        .filter((line) => /devtools_remote/i.test(line)).join('\n');
      const socketNames = sockets.split('\n')
        .map((line) => {
          const path = line.trim().split(/\s+/).at(-1);
          const name = path?.startsWith('@') ? path.slice(1) : '';
          return /^(?:chrome|webview)_devtools_remote(?:_\d+)?$/i.test(name) ? name : null;
        })
        .filter(Boolean);
      if (!/FirstRunActivity/.test(activity) && ps.includes('com.android.chrome') && socketNames.length > 0) {
        pass('Chrome remote debugging enabled; DevTools socket available');
        console.log('Chrome activity ready; DevTools socket: ' + sockets.replace(/\s+/g, ' ').slice(0, 500));
        return socketNames.sort((a, b) => Number(b.startsWith('chrome_')) - Number(a.startsWith('chrome_')));
      }
      return null;
    }, 'Chrome Android DevTools socket after first-run setup', 60_000, 1_000).catch((error) => {
      const ps = adb(['shell', 'ps', '-A']).split('\n').filter((line) => /com\.android\.chrome|org\.chromium/i.test(line)).slice(-12).join('\n');
      const chromePids = ps.split('\n').map((line) => line.trim().split(/\s+/)[1]).filter((pid) => /^\d+$/.test(pid || ''));
      const processCmdlines = chromePids.map((pid) => {
        try {
          return `PID ${pid}: ${adb(['shell', 'cat', `/proc/${pid}/cmdline`]).replaceAll('\0', ' ')}`;
        } catch (diagnosticError) {
          return `PID ${pid}: cmdline unavailable: ${diagnosticError.message}`;
        }
      }).join('\n');
      const unixSockets = adb(['shell', 'cat', '/proc/net/unix']).split('\n')
        .filter((line) => /chrome|webview|devtools/i.test(line)).join('\n');
      const sockets = adb(['shell', 'cat', '/proc/net/unix']).split('\n')
        .filter((line) => /devtools_remote/i.test(line)).join('\n');
      const commandLineFile = adb(['shell', 'cat', deviceChromeCommandLine]).trim();
      const activity = adb(['shell', 'dumpsys', 'activity', 'activities']).split('Hist #')[0].slice(0, 1_000);
      const ui = chromeUiNodes().slice(0, 30).join('\n');
      const logcat = adb(['logcat', '-d', '-t', '500']).split('\n').filter((line) => /chrom(e|ium)|devtools|crash|fatal/i.test(line)).slice(-40).join('\n');
      const diagnostics = [
        'Chrome process table:', ps || 'none',
        'Chrome process command lines:', processCmdlines || 'none',
        'Chrome-related abstract UNIX sockets:', unixSockets || 'none',
        'Expected DevTools socket:', sockets || 'none',
        'Injected command-line file:', commandLineFile || 'empty',
        'SELinux mode:', adb(['shell', 'getenforce']),
        'Activity snapshot:', activity,
        'Chrome UI:', ui,
        'Chrome logcat:', logcat,
      ].join('\n');
      writeFileSync('artifacts/android-chrome-devtools-diagnostics.txt', diagnostics, 'utf8');
      throw new Error(error.message + '\n' + diagnostics);
    });
  } finally {
    if (selinuxMode === 'Enforcing') {
      adb(['shell', 'setenforce', '1']);
      pass('SELinux enforcement restored after Chrome command-line startup');
    }
  }

  let devToolsEndpoint = null;
  let connectedDevToolsSocket = null;
  for (const socketName of devToolsSocketNames) {
    try {
      try { adb(['forward', '--remove', 'tcp:9222']); } catch { /* no previous forward */ }
      adb(['forward', 'tcp:9222', `localabstract:${socketName}`]);
      const endpoint = await waitFor(async () => {
        const response = await fetch('http://127.0.0.1:9222/json/version');
        if (!response.ok) return null;
        const version = await response.json();
        return typeof version.webSocketDebuggerUrl === 'string' ? version : null;
      }, `Chrome DevTools HTTP endpoint via ${socketName}`, 10_000, 500);
      devToolsEndpoint = endpoint;
      connectedDevToolsSocket = socketName;
      pass(`Chrome DevTools HTTP endpoint responds via ${socketName}`);
      break;
    } catch (error) {
      console.warn(`DevTools socket ${socketName} did not expose a usable Chrome endpoint: ${error.message}`);
    }
  }
  assert.ok(
    devToolsEndpoint && connectedDevToolsSocket,
    `No usable Chrome DevTools endpoint for detected sockets: ${devToolsSocketNames.join(', ')}`,
  );
  console.log(`ADB forwards: ${adb(['forward', '--list'])}`);

  browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
  const pages = await browser.pages();
  const targets = browser.targets();
  const attachableTargets = targets.filter((target) => (
    ['page', 'webview', 'background_page'].includes(target.type())
  ));
  const pageTarget = attachableTargets.find((target) => target.url().includes('/kupol'))
    || attachableTargets.find((target) => target.type() === 'webview')
    || attachableTargets[0]
    || null;
  page = pages.find((candidate) => candidate.url().includes('/kupol'))
    || pages[0]
    || (pageTarget ? await pageTarget.page() : null);
  const targetInventory = targets.map((target) => ({
    type: target.type(),
    url: target.url(),
    urlMatchesKupol: target.url().includes('/kupol'),
  }));
  assert.ok(
    page,
    'Android Chrome DevTools did not expose an existing attachable page. Targets: '
      + JSON.stringify(targetInventory),
  );
  console.log(
    `Attached to existing Android target (type=${pageTarget?.type() || 'visible-page'}, url=${page.url()})`,
  );
  // Android Chrome does not support Target.createTarget consistently. Reuse the
  // already-open tab and navigate it, rather than asking Puppeteer to create one.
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
  console.error(`ANDROID EMULATOR SMOKE FAIL: ${error.stack || error}`);
  process.exitCode = 1;
} finally {
  if (browser) await browser.disconnect().catch(() => {});
}
