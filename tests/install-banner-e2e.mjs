// Browser check for the install banner: hidden when the app is already
// installed (standalone display mode), shown only when the browser offers
// installation, and hidden again after appinstalled without a reload.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {createServer} from 'node:net';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function browserExecutable() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const paths = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(dir => ['Google/Chrome/Application/chrome.exe', 'Chromium/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(name => join(dir, name)))
    : process.platform === 'darwin' ? ['/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] : ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'];
  return paths.find(path => existsSync(path)) ?? 'chromium';
}
const webPort = await freePort(), debugPort = await freePort();
const root = `http://127.0.0.1:${webPort}/`, debug = `http://127.0.0.1:${debugPort}`;
const dir = await mkdtemp(join(tmpdir(), 'earthguard-install-banner-'));
const server = spawn(process.execPath, ['tools/serve.mjs'], {env: {...process.env, PORT: String(webPort)}, stdio: 'ignore'});
const chrome = spawn(browserExecutable(), ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});

let ws, passed = 0, failed = 0;
const check = async (name, fn) => { try { await fn(); passed++; console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.replace(/\n/g, ' ')}`); } };

try {
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try { target = (await (await fetch(debug + '/json/list')).json()).find(entry => entry.type === 'page'); } catch {}
    if (!target) await wait(100);
  }
  if (!target) throw new Error('Chromium target not available');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const pending = new Map();
  let serial = 0;
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, {resolve, reject});
    ws.send(JSON.stringify({id, method, params}));
  });
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const item = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) item?.reject(new Error(message.error.message));
    else item?.resolve(message.result);
  };
  const evaluate = async expression => {
    const result = await rpc('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await rpc('Runtime.enable');
  await rpc('Page.enable');

  const injected = await rpc('Page.addScriptToEvaluateOnNewDocument', {source: `window.matchMedia = function(q){return {matches:/display-mode:\\\\s*(standalone|window-controls-overlay|minimal-ui|fullscreen)/.test(q),media:q,onchange:null,addEventListener(){},removeEventListener(){},dispatchEvent(){return true;}};}; window.navigator.standalone = true;`});
  await rpc('Page.navigate', {url: root});
  await wait(1000);
  await check('installed app reopened in standalone hides the banner on load', async () => {
    assert.equal(await evaluate(`document.getElementById('install-banner')?.hidden`), true);
  });
  await check('standalone mode hides the install banner even after beforeinstallprompt', async () => {
    await evaluate(`window.dispatchEvent(new Event('beforeinstallprompt', {cancelable:true}))`);
    await wait(200);
    assert.equal(await evaluate(`document.getElementById('install-banner')?.hidden`), true);
  });
  await rpc('Page.removeScriptToEvaluateOnNewDocument', {identifier: injected.identifier});

  await rpc('Page.navigate', {url: root});
  await wait(1000);
  await check('a non-installed browser can show the install banner', async () => {
    await evaluate(`window.dispatchEvent(new Event('beforeinstallprompt', {cancelable:true}))`);
    await wait(200);
    assert.equal(await evaluate(`document.getElementById('install-banner')?.hidden`), false);
  });

  await check('appinstalled hides the banner without a reload', async () => {
    assert.equal(await evaluate(`document.getElementById('install-banner')?.hidden`), false);
    await evaluate(`window.dispatchEvent(new Event('appinstalled'))`);
    await wait(200);
    assert.equal(await evaluate(`document.getElementById('install-banner')?.hidden`), true);
  });
} finally {
  ws?.close();
  chrome.kill();
  server.kill();
  await wait(300);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
}
console.log(`TOTAL passed=${passed} failed=${failed}`);
if (failed) process.exitCode = 1;