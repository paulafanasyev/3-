#!/usr/bin/env node
// Дымовая проверка «Купола» в настоящем браузере: поднимает dev-сервер (scripts/kupol-dev.mjs)
// без ключа Google, открывает /kupol в headless Chrome с отрезанной внешней сетью и ждёт,
// пока встанет запасной глобус Natural Earth. С --game ещё и играет: выбирает нацию, открывает
// тактический бой (сценарий KUPOL_SCENARIO=battle: враг рядом), досчитывает его автобоем
// и завершает ход. Без зависимостей: Chrome DevTools Protocol через встроенный WebSocket Node.
//   node scripts/kupol-browser-smoke.mjs [--game] [--shot out.png] [--online]
// Код выхода 1 — если игра не запустилась или глобус не загрузился.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OFFLINE_TOAST = 'Офлайн-глобус';

/** Путь к Chrome/Chromium или null. */
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    return execSync('command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser', { shell: '/bin/sh' })
      .toString().trim().split('\n')[0] || null;
  } catch { return null; }
}

/** Dev-сервер «Купола» без ключа Google. Возвращает { url, stop, log }. */
export async function startDevServer({ timeoutMs = 60000, scenario = null } = {}) {
  const env = { ...process.env, GOOGLE_MAPS_API_KEY: '' };
  if (scenario) env.KUPOL_SCENARIO = scenario; else delete env.KUPOL_SCENARIO;
  delete env.NODE_TEST_CONTEXT; // иначе вложенный процесс считает себя частью node --test
  const proc = spawn(process.execPath, [path.join(ROOT, 'scripts/kupol-dev.mjs')], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  const add = (d) => { log += d.toString().replace(/\x1b\[[0-9;]*m/g, ''); };
  proc.stdout.on('data', add); proc.stderr.on('data', add);
  const t0 = Date.now();
  while (!/Local:\s+\S+/.test(log)) {
    if (proc.exitCode !== null) throw new Error(`dev-сервер упал:\n${log.slice(-2000)}`);
    if (Date.now() - t0 > timeoutMs) { proc.kill('SIGKILL'); throw new Error(`dev-сервер не поднялся:\n${log.slice(-2000)}`); }
    await sleep(250);
  }
  const url = log.match(/Local:\s+(\S+)/)[1].replace(/\/$/, '');
  return { url, stop: () => proc.kill('SIGKILL'), get log() { return log; } };
}

async function cdp(port, { timeoutMs = 60000 } = {}) {
  let version = null;
  const startedAt = Date.now();
  let attempts = 0;
  while (!version && Date.now() - startedAt < timeoutMs) {
    attempts += 1;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) version = await response.json();
    } catch { /* Chrome may need several seconds before DevTools is ready. */ }
    if (!version) await sleep(100);
  }
  if (!version) throw new Error(`Chrome не открыл порт отладки за ${timeoutMs} ms (${attempts} попыток)`);
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP: нет соединения')); });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const item = pending.get(m.id);
      clearTimeout(item.timer);
      pending.delete(m.id);
      if (m.error) item.reject(new Error(`CDP ${item.method}: ${m.error.message || JSON.stringify(m.error)}`));
      else item.resolve(m);
    } else handlers.forEach((h) => h(m));
  };
  ws.onclose = () => {
    for (const item of pending.values()) {
      clearTimeout(item.timer);
      item.reject(new Error(`CDP connection closed while waiting for ${item.method}`));
    }
    pending.clear();
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const commandId = ++id;
    const timer = setTimeout(() => {
      pending.delete(commandId);
      reject(new Error(`CDP command timed out after 60s: ${method}`));
    }, 60000);
    pending.set(commandId, { resolve, reject, timer, method });
    try { ws.send(JSON.stringify({ id: commandId, method, params })); }
    catch (error) { clearTimeout(timer); pending.delete(commandId); reject(error); }
  });
  return { send, on: (h) => handlers.push(h), close: () => ws.close() };
}

/**
 * Открыть страницу и дождаться глобуса. offline: внешняя сеть отрезана мёртвым прокси
 * (локальный сервер доступен). Возвращает отчёт; ok — всё в порядке.
 */
export async function smokeKupol({ url, chrome = findChrome(), offline = true, timeoutMs = 45000, shot = null, game = false } = {}) {
  if (!chrome) throw new Error('не найден Chrome/Chromium (можно указать CHROME_PATH)');
  const port = 9300 + Math.floor(Math.random() * 600);
  const args = ['--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', '--remote-allow-origins=*', '--no-sandbox',
    '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--no-zygote', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720', `--user-data-dir=/tmp/kupol-smoke-chrome-${port}`];
  if (offline) args.push('--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>;localhost;127.0.0.1');
  let chromeLog = '';
  // GitHub-hosted Linux runners may expose a malformed inherited DBus address.
  // Headless Chromium does not need a desktop session; remove it rather than
  // letting a broken session-bus setting interfere with browser startup.
  const chromeEnv = { ...process.env };
  delete chromeEnv.DBUS_SESSION_BUS_ADDRESS;
  const proc = spawn(chrome, args, { env: chromeEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  proc.stdout.on('data', (d) => { chromeLog += d.toString(); });
  proc.stderr.on('data', (d) => { chromeLog += d.toString(); });
  const report = { offline, url, ws: [], exceptions: [], consoleErrors: [], natural: { ok: 0, fail: 0 }, toasts: [], canvas: false, bootError: null, waitedMs: 0 };
  proc.on('error', (error) => { chromeLog += `\\nspawn error: ${error.stack || error}`; });
  try {
    let s;
    try {
      s = await cdp(port);
    } catch (error) {
      await sleep(250);
      throw new Error(`${error.message}; chrome exit=${proc.exitCode ?? 'running'}; stderr/stdout:\\n${chromeLog.slice(-5000)}`);
    }
    s.on((m) => {
      if (m.method === 'Runtime.exceptionThrown') report.exceptions.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 500));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') report.consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 500));
      if (m.method === 'Network.responseReceived' && /NaturalEarthII\/\d/.test(m.params.response.url)) report.natural[m.params.response.status < 400 ? 'ok' : 'fail'] += 1;
      // журнал сокета партии: тип сообщения и важные поля (для разбора падений после перезагрузки)
      if (m.method === 'Network.webSocketFrameReceived' || m.method === 'Network.webSocketFrameSent') {
        let t = '?'; try { const x = JSON.parse(m.params.response.payloadData); t = `${x.type}${x.ok !== undefined ? `:${x.ok}` : ''}${x.battle ? `:t${x.battle.tick}` : ''}${x.command?.kind ? `:${x.command.kind}` : ''}`; } catch { /* не JSON */ }
        report.ws.push(`${m.method.endsWith('Sent') ? '>' : '<'}${t}`); if (report.ws.length > 80) report.ws.splice(0, report.ws.length - 80);
      }
    });
    await s.send('Runtime.enable'); await s.send('Network.enable'); await s.send('Page.enable');
    await s.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__kupolToasts=[];new MutationObserver(()=>{const t=document.querySelector('.k-toast');const a=window.__kupolToasts;if(t&&t.textContent&&a[a.length-1]!==t.textContent)a.push(t.textContent);}).observe(document,{subtree:true,childList:true,characterData:true});" });
    await s.send('Page.navigate', { url: `${url}/kupol` });
    const t0 = Date.now();
    const expectToast = offline ? OFFLINE_TOAST : '';
    for (;;) {
      await sleep(1000);
      const r = await s.send('Runtime.evaluate', { returnByValue: true, expression: "JSON.stringify({toasts: window.__kupolToasts || [], canvas: !!document.querySelector('.cesium-widget canvas'), body: document.body ? document.body.innerText.slice(0, 400) : ''})" });
      const v = JSON.parse(r.result?.result?.value ?? '{}');
      report.toasts = v.toasts ?? []; report.canvas = !!v.canvas; report.waitedMs = Date.now() - t0;
      const boot = /ошибка запуска[^\n]*/.exec(v.body ?? '');
      if (boot) { report.bootError = boot[0]; break; }
      const toastOk = report.toasts.some((x) => x.includes(expectToast));
      if (report.canvas && toastOk && report.natural.ok > 0) break;
      if (report.waitedMs > timeoutMs) break;
    }
    if (game && !report.bootError) report.game = await playGame(s);
    if (shot) {
      const png = await s.send('Page.captureScreenshot', { format: 'png' });
      if (png.result?.data) writeFileSync(shot, Buffer.from(png.result.data, 'base64'));
    }
    s.close();
  } finally { proc.kill('SIGKILL'); }
  report.problems = [];
  if (report.bootError) report.problems.push(`игра не запустилась: ${report.bootError}`);
  if (report.exceptions.length) report.problems.push(`исключения на странице: ${report.exceptions[0]}`);
  if (!report.canvas) report.problems.push('нет холста Cesium');
  if (report.natural.ok === 0) report.problems.push('не загрузился ни один тайл Natural Earth');
  if (offline && !report.toasts.some((x) => x.includes(OFFLINE_TOAST))) report.problems.push('нет подсказки об офлайн-глобусе');
  if (game) for (const p of report.game?.problems ?? ['партия не началась']) report.problems.push(p);
  report.ok = report.problems.length === 0;
  return report;
}

/** Партия в браузере: нация → тактический бой (автобой) → конец хода. Нужен сценарий battle. */
async function playGame(s) {
  const ev = async (expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
  const waitFor = async (expression, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await ev(expression); if (v) return v; await sleep(250); } return null; };
  const g = { problems: [] };
  g.nation = await waitFor("(() => { const b = document.querySelector('.k-start button[data-id]'); if (!b) return null; b.click(); return b.dataset.id; })()", 15000);
  if (!g.nation) { g.problems.push('нет окна выбора нации'); return g; }
  const st = await waitFor("(() => { const s = window.__kupol?.state; if (!s) return null; return JSON.stringify({ turn: s.turn, me: s.nationId, tanks: s.units.filter((u) => u.owner === s.nationId && u.type === 'tank').map((u) => u.id), enemies: [...new Set(s.units.filter((u) => u.owner !== s.nationId).map((u) => u.cell))] }); })()", 20000);
  if (!st) { g.problems.push('сервер не прислал партию после выбора нации'); return g; }
  Object.assign(g, JSON.parse(st));
  if (!g.tanks.length) { g.problems.push('нет танка из сценария battle (dev-сервер без KUPOL_SCENARIO=battle?)'); return g; }
  // бой: перебираем видимые клетки врага, пока сервер не откроет поле
  for (const cell of g.enemies) {
    await ev(`window.__kbDone = undefined; window.__kupol.tactical(${JSON.stringify(g.tanks[0])}, ${cell}).then((r) => { window.__kbDone = r ? JSON.stringify(r) : 'null'; }, (e) => { window.__kbDone = 'error: ' + e; }); window.__kupol.battleSpeed(0).catch(() => {}); true`);
    const opened = await waitFor("document.querySelector('.kb-root') ? true : (window.__kbDone !== undefined ? 'no' : null)", 8000);
    if (opened === true) { g.battleCell = cell; break; }
  }
  if (g.battleCell === undefined) { g.problems.push('тактический бой не открылся'); return g; }
  // пауза сразу: в сценарии танк против воина бой кончается за секунды, а ниже нужна перезагрузка посреди боя
  await ev("document.querySelector('.kb-root [data-pause]')?.click(); true");
  await sleep(1500);
  g.pausedActive = await ev("(() => { const el = document.querySelector('.kb-result'); return !(el && el.style.display === 'flex'); })()");
  if (!g.pausedActive) { g.problems.push('бой закончился раньше паузы: перезагрузку посреди боя проверить нельзя'); return g; }
  g.regiments = await ev("document.querySelectorAll('.kb-cards > *').length");
  g.battleCanvas = await ev("!!document.querySelector('.kb-scene canvas')");
  if (!g.battleCanvas) g.problems.push('у боя нет холста three.js');
  // окно боя должно быть видно игроку, а не только лежать в DOM (стили карты прячут чужие слои body)
  g.battleVisible = await ev("(() => { const r = document.querySelector('.kb-root'); if (!r || getComputedStyle(r).display === 'none') return false; const b = r.getBoundingClientRect(); return b.width > 0 && b.height > 0; })()");
  if (!g.battleVisible) g.problems.push('окно боя скрыто: игрок его не видит');
  // перезагрузка посреди боя: сессия на сервере жива, окно боя возвращается само
  // метка живёт только в старом документе: так ждём именно новую страницу, а не успеваем проверить старую
  await ev('window.__kupolOld = 1; true');
  await s.send('Page.reload', {});
  g.battleRestored = await waitFor("!window.__kupolOld && document.querySelector('.kb-root .kb-scene canvas') && !document.querySelector('.k-start') ? true : null", 60000);
  if (!g.battleRestored) {
    g.afterReload = await ev("JSON.stringify({ old: !!window.__kupolOld, kupol: !!window.__kupol, turn: window.__kupol?.state?.turn ?? null, start: !!document.querySelector('.k-start'), roots: document.querySelectorAll('.kb-root').length, scene: !!document.querySelector('.kb-scene'), canvas: !!document.querySelector('.kb-root canvas'), status: document.querySelector('.k-status')?.textContent ?? null, reconnect: document.querySelector('.k-reconnect')?.style.display ?? null, token: (() => { try { return !!sessionStorage.getItem('kupol.session'); } catch { return 'err'; } })(), body: document.body.innerText.slice(0, 300) })");
    g.problems.push('после перезагрузки посреди боя окно боя не вернулось'); return g;
  }
  await sleep(1000);
  await ev("window.__kbDone = 'resumed'; true");
  g.autoButton = await ev("(() => { const b = document.querySelector('.kb-root [data-auto]'); return JSON.stringify({ roots: document.querySelectorAll('.kb-root').length, found: !!b, disabled: b ? b.disabled : null, offline: document.querySelector('.kb-disconnect')?.style.display ?? null, status: document.querySelector('.k-status')?.textContent ?? null }); })()");
  await ev("document.querySelector('.kb-root [data-auto]')?.click(); true");
  g.result = await waitFor("(() => { const el = document.querySelector('.kb-result'); return el && el.style.display === 'flex' ? el.innerText.slice(0, 200) : null; })()", 60000);
  if (!g.result) {
    g.afterAuto = await ev("JSON.stringify({ roots: document.querySelectorAll('.kb-root').length, time: document.querySelector('.kb-time')?.textContent ?? null, toast: document.querySelector('.kb-toast')?.textContent ?? null, mapToasts: window.__kupolToasts || [] })");
    g.problems.push('автобой не закончился за 60 с'); return g;
  }
  await ev("document.querySelector('.kb-root [data-close]')?.click(); true");
  g.closed = await waitFor("window.__kbDone !== undefined && !document.querySelector('.kb-root') ? window.__kbDone : null", 10000);
  if (!g.closed) g.problems.push('окно боя не закрылось');
  // конец хода
  // конец хода: двойное нажатие (Enter + кнопка) должно дать ровно один ход
  await ev('window.__kupol.endTurn(); window.__kupol.endTurn(); true');
  g.turnAfter = await waitFor(`(window.__kupol.state?.turn ?? 0) > ${g.turn} ? window.__kupol.state.turn : null`, 30000);
  if (!g.turnAfter) { g.problems.push('ход не завершился за 30 с'); return g; }
  await sleep(3000);
  g.turnSettled = await ev('window.__kupol.state?.turn ?? null');
  if (g.turnSettled !== g.turn + 1) g.problems.push(`двойной конец хода: ход ${g.turn} → ${g.turnSettled}, ожидался ${g.turn + 1}`);
  // перезагрузка страницы: партия возвращается по токену сессии, без окна выбора нации
  await ev('window.__kupolOld = 1; true');
  await s.send('Page.reload', {});
  g.resumedTurn = await waitFor("(() => { const st = window.__kupol?.state; return !window.__kupolOld && st && !document.querySelector('.k-start') ? st.turn : null; })()", 60000);
  if (g.resumedTurn !== g.turnSettled) g.problems.push(`после перезагрузки партия не вернулась (ход ${g.resumedTurn ?? '—'} вместо ${g.turnSettled})`);
  return g;
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) {
  const shotAt = process.argv.indexOf('--shot');
  const game = process.argv.includes('--game');
  const server = await startDevServer({ scenario: game ? 'battle' : null });
  try {
    const report = await smokeKupol({ url: server.url, game, offline: !process.argv.includes('--online'), shot: shotAt > 0 ? process.argv[shotAt + 1] : null });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } finally { server.stop(); }
}
