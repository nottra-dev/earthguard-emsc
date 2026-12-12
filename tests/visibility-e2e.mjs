// Real check of the hidden-tab pause. A request is counted only when the page
// actually asks for the feed. The page is made hidden by overriding
// document.hidden/visibilityState and firing visibilitychange, so the timers
// keep running and only the application logic can stop the refresh.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtemp, rm, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, extname} from 'node:path';
import {existsSync} from 'node:fs';
import {createServer as httpServer} from 'node:http';
import {createServer} from 'node:net';
import {raw, feature} from './fixtures.mjs';

const feed = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson';
const hiddenWaitMs = 63000;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, name, tries = 240) { for (let i = 0; i < tries; i++) { if (await fn()) return; await wait(75); } throw Error(`Timed out: ${name}`); }
async function port() { const s = createServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); const p = s.address().port; await new Promise(r => s.close(r)); return p; }
const publicDir = new URL('../public/', import.meta.url);
const mime = {'.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8'};
const server = httpServer(async (req, res) => {
  const name = (req.url ?? '').split('?')[0] === '/' ? 'index.html' : (req.url ?? '').split('?')[0].slice(1);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(name) || !mime[extname(name)]) { res.writeHead(404).end(); return; }
  try { const body = await readFile(new URL(name, publicDir)); res.writeHead(200, {'Content-Type': mime[extname(name)]}); res.end(body); } catch { res.writeHead(404).end(); }
});
function browserExecutable() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const paths = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(dir => ['Google/Chrome/Application/chrome.exe', 'Chromium/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(name => join(dir, name)))
    : process.platform === 'darwin' ? ['/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] : ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'];
  return paths.find(p => existsSync(p)) ?? 'chromium';
}
const debugPort = await port(), dir = await mkdtemp(join(tmpdir(), 'earthguard-visibility-'));
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const root = `http://127.0.0.1:${server.address().port}/`, debug = `http://127.0.0.1:${debugPort}`;
const chrome = spawn(browserExecutable(), ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});
let ws, passed = 0, failed = 0;
const check = async (name, fn) => { try { await fn(); passed++; console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.replace(/\n/g, ' ')}`); } };
const now = Date.now();
const payload = raw([feature('vis1', {place: 'Visibility test', mag: 4.1, time: now - 60000}, [13.5, 42.6, 8])], now);
let feedRequests = 0, duringHidden = 0, hiddenOpened = false;
try {
  let target;
  await until(async () => { try { target = (await (await fetch(debug + '/json/list')).json()).find(x => x.type === 'page'); return !!target; } catch { return false; } }, 'Chromium target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const pending = new Map(), browserErrors = [];
  let seq = 0;
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, {resolve, reject}); ws.send(JSON.stringify({id, method, params})); });
  ws.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p?.reject(new Error(m.error.message)); else p?.resolve(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') browserErrors.push(m.params.exceptionDetails.text);
    if (m.method === 'Fetch.requestPaused') {
      if (m.params.request.url === feed) { feedRequests++; if (hiddenOpened) duringHidden++; }
      void send('Fetch.fulfillRequest', {requestId: m.params.requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'application/json'}, {name: 'Access-Control-Allow-Origin', value: '*'}], body: Buffer.from(JSON.stringify(payload)).toString('base64')});
    }
  };
  const js = async expression => { const r = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const state = () => js(`document.querySelector('#status')?.dataset.state`);
  const settle = () => until(async () => { try { return ['fresh', 'stale', 'cached', 'unavailable'].includes(await state()); } catch { return false; } }, 'settled');
  for (const cmd of ['Runtime.enable', 'Page.enable', 'Network.enable']) await send(cmd);
  await send('Fetch.enable', {patterns: [{urlPattern: feed}]});
  await send('Page.navigate', {url: root});
  await settle();
  // A counter that only the page can change, and a real visibilitychange event.
  await js(`window.__forcedHidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__forcedHidden});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__forcedHidden?'hidden':'visible'});`);

  const before = feedRequests;
  console.log(`EVIDENCE requests before hiding: ${before}`);

  await check('a hidden tab sends no feed request for 63 s', async () => {
    assert.ok(before >= 1, 'the visible page must have loaded the feed at least once');
    await js(`window.__forcedHidden=true;document.dispatchEvent(new Event('visibilitychange'))`);
    hiddenOpened = true;
    await until(async () => (await js(`document.getElementById('refresh-pause').hidden`)) === false, 'pause notice');
    await wait(hiddenWaitMs);
    console.log(`EVIDENCE requests during ${hiddenWaitMs / 1000} s hidden: ${duringHidden}`);
    assert.equal(duringHidden, 0, 'no request may start while the tab is hidden');
    assert.equal(await js(`document.getElementById('refresh-pause').textContent.length > 0`), true, 'the page must declare the pause');
  });

  await check('the same tab refreshes again when it becomes visible', async () => {
    await js(`window.__forcedHidden=false;document.dispatchEvent(new Event('visibilitychange'))`);
    hiddenOpened = false;
    await until(async () => feedRequests > before, 'refresh after visible');
    const after = feedRequests;
    console.log(`EVIDENCE requests after returning visible: ${after - before} (total ${after})`);
    assert.ok(after > before, 'a due refresh must run after the tab is visible again');
    await until(async () => (await js(`document.getElementById('refresh-pause').hidden`)) === true, 'pause notice cleared');
  });

  await check('no uncaught JavaScript error during the pause test', async () => {
    assert.deepEqual(browserErrors, []);
  });
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close(); await wait(300);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
  console.log(`TOTAL passed=${passed} failed=${failed}`);
  if (failed) process.exitCode = 1;
}
