import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

const webPort = await freePort(), debugPort = await freePort();
const base = `http://127.0.0.1:${webPort}`;
const dir = await mkdtemp(join(tmpdir(), 'earthguard-language-rtl-'));
const server = spawn(process.execPath, ['tools/serve.mjs'], {env: {...process.env, PORT: String(webPort)}, stdio: 'ignore'});
const browser = spawn(process.env.CHROMIUM || 'chromium', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});

let ws, failures = 0;
const fail = message => { failures++; console.error(`FAIL ${message}`); };

try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${base}/`)).ok) break; } catch {}
    await wait(100);
  }
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).find(entry => entry.type === 'page'); } catch {}
    if (!target) await wait(100);
  }
  if (!target) throw new Error('Chromium target not available');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const item = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) item.reject(new Error(message.error.message));
    else item.resolve(message.result);
  };
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const serial = ++id;
    pending.set(serial, {resolve, reject});
    ws.send(JSON.stringify({id: serial, method, params}));
  });
  const evaluate = async expression => {
    const result = await rpc('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await rpc('Runtime.enable');
  await rpc('Page.enable');
  // Served HTML must already declare language and direction.
  const arHtml = await (await fetch(`${base}/ar`)).text();
  if (!/<html lang="ar" dir="rtl">/.test(arHtml)) fail('/ar served HTML lacks lang="ar" dir="rtl"');
  const enHtml = await (await fetch(`${base}/en`)).text();
  if (!/<html lang="en"/.test(enHtml)) fail('/en served HTML lacks lang="en"');

  await rpc('Network.enable');
  await rpc('Network.setBlockedURLs', {urls: ['*earthquake.usgs.gov*', '*webservices.ingv.it*', '*seismicportal.eu*']});

  for (const width of [320, 768, 1440]) {
    await rpc('Emulation.setDeviceMetricsOverride', {width, height: 900, deviceScaleFactor: 1, mobile: width < 900});
    await rpc('Page.navigate', {url: `${base}/`});
    for (let i = 0; i < 80; i++) {
      if (await evaluate(`document.readyState === 'complete'`).catch(() => false)) break;
      await wait(100);
    }
    for (const lang of ['it', 'en', 'ar']) {
      await evaluate(`(() => { const select = document.getElementById('language'); select.value = '${lang}'; select.dispatchEvent(new Event('change')); })()`);
      await wait(300);
      const data = await evaluate(`({scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, dir: document.documentElement.dir, selected: document.getElementById('language').value})`);
      console.log(`${width}px ${lang}: scrollWidth=${data.scrollWidth} clientWidth=${data.clientWidth} dir=${data.dir}`);
      if (data.selected !== lang) fail(`${width}px ${lang}: selector value is ${data.selected}`);
      if (data.dir !== (lang === 'ar' ? 'rtl' : 'ltr')) fail(`${width}px ${lang}: dir is ${data.dir}`);
      if (data.scrollWidth > data.clientWidth) fail(`${width}px ${lang}: horizontal overflow ${data.scrollWidth - data.clientWidth}px`);
    }
  }
} finally {
  ws?.close();
  browser.kill();
  server.kill();
  await wait(300);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
}
console.log(`TOTAL passed=${failures ? 0 : 1} failed=${failures}`);
if (failures) process.exitCode = 1;
