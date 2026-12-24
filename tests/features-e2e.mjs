// Browser checks for the release-1.2 features: estimated wave arrival, official
// USGS aftershock forecast, safety sheet, freshness clock and saved places.
// Every catalogue and forecast response is a synthetic fixture served by
// DevTools; no public API is contacted.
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
const oafQuery = 'https://earthquake.usgs.gov/fdsnws/event/1/query?';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, name) { for (let i = 0; i < 200; i++) { if (await fn()) return; await wait(75); } throw Error(`Timed out: ${name}`); }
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
const debugPort = await port(), dir = await mkdtemp(join(tmpdir(), 'earthguard-features-'));
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const root = `http://127.0.0.1:${server.address().port}/`, debug = `http://127.0.0.1:${debugPort}`;
const chrome = spawn(browserExecutable(), ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});
let ws, passed = 0, failed = 0;
const check = async (name, fn) => { try { await fn(); passed++; console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.replace(/\n/g, ' ')}`); } };
const now = Date.now(), minute = 60000;
const forecastPayload = raw([
  feature('us7000u5lg', {place: 'Kuril Islands', mag: 5.1, magType: 'mww', time: now - 5 * minute, status: 'reviewed'}, [179.9356, 51.6345, 35.4]),
  feature('us6000plain', {place: 'Plain event', mag: 5.4, time: now - 6 * minute}, [10, 40, 20]),
  feature('us7000local', {place: 'Local test', mag: 4.2, time: now - 7 * minute}, [13.5, 42.6, 8]),
], now);
// Real USGS product shape read on 2026-12-12 for us7000u5lg (M5.1).
const oafDetail = {
  type: 'FeatureCollection',
  properties: {products: {oaf: [{updateTime: 1797060602053, properties: {eventsource: 'us', eventsourcecode: '7000u5lg'}, contents: {'forecast.json': {url: 'https://earthquake.usgs.gov/product/oaf/us7000u5lg/us/1797060602053/forecast.json'}}}]}},
};
const oafForecast = {
  creationTime: 1797060000264, expireTime: 1828596600000, advisoryTimeFrame: '1 Week', template: 'Mainshock',
  model: {name: 'Reasenberg-Jones (1989, 1994) aftershock model (Bayesian Combination)'},
  forecast: [{timeStart: 1797060600000, timeEnd: 1797147000000, label: '1 Day', bins: [{magnitude: 3, probability: 0.2116}, {magnitude: 4, probability: 0.0471}]}],
};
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
      const {requestId, request} = m.params;
      const json = body => send('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'application/json'}, {name: 'Access-Control-Allow-Origin', value: '*'}], body: Buffer.from(JSON.stringify(body)).toString('base64')});
      if (request.url === feed) void json(forecastPayload);
      else if (request.url.startsWith(oafQuery)) void json(request.url.includes('us6000plain') ? {type: 'FeatureCollection', properties: {products: {}}} : oafDetail);
      else if (request.url.includes('/realtime/product/oaf/')) void json(oafForecast);
      else void send('Fetch.failRequest', {requestId, errorReason: 'InternetDisconnected'});
    }
  };
  const js = async expression => { const r = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const read = sel => js(`document.querySelector(${JSON.stringify(sel)})?.textContent`);
  const text = sel => js(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
  const select = (id, v) => js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(String(v))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const clickEvent = name => js(`([...document.querySelectorAll('#list button')].find(b=>b.querySelector('strong').textContent===${JSON.stringify(name)})).click()`);
  const settle = () => until(async () => { try { return ['fresh', 'stale', 'cached', 'unavailable'].includes(await js(`document.querySelector('#status')?.dataset.state`)); } catch { return false; } }, 'settled');
  for (const cmd of ['Runtime.enable', 'Page.enable', 'Network.enable']) await send(cmd);
  await send('Fetch.enable', {patterns: [{urlPattern: feed}, {urlPattern: oafQuery + '*'}, {urlPattern: 'https://earthquake.usgs.gov/realtime/product/oaf/*'}]});
  await send('Page.navigate', {url: root});
  await settle();
  await js(`localStorage.setItem('earthguard.1.lang','en')`);
  await send('Page.reload');
  await settle();

  await check('estimated P and S arrival needs a saved position, then shows both estimates', async () => {
    await clickEvent('Local test');
    assert.match(await text('#wave-panel'), /Save a place/i);
    await js(`document.getElementById('latitude').value=42.5;document.getElementById('longitude').value=13.4;document.getElementById('radius').value=100;document.getElementById('local-form').requestSubmit()`);
    await until(async () => (await text('#wave-body')).includes('P wave'), 'wave rows');
    const body = await text('#wave-body');
    await js(`document.getElementById('clear').click()`);
    assert.match(body, /Epicentral distance[\d.,]+ km/);
    assert.match(body, /P wave \(estimate\)\d+ (s|min)/);
    assert.match(body, /S wave \(estimate\)\d+ (s|min)/);
    assert.match(await text('#wave-note'), /Not an official alert/);
  });

  await check('the safety sheet opens in English and switches to Arabic with RTL', async () => {
    await clickEvent('Kuril Islands');
    await js(`document.getElementById('advice-toggle').click()`);
    const body = await text('#advice-body');
    for (const label of ['Indoors', 'Outdoors', 'In a car', 'After the shaking']) assert.ok(body.includes(label), `missing ${label}`);
    assert.equal(await js(`document.getElementById('advice-toggle').getAttribute('aria-expanded')`), 'true');
    await select('language', 'ar');
    await until(async () => (await js(`document.documentElement.dir`)) === 'rtl' && /في الداخل/.test(await text('#advice-body')), 'Arabic safety sheet');
    assert.equal(await js(`document.documentElement.dir`), 'rtl');
    assert.match(await text('#advice-body'), /في الداخل/);
    assert.equal(await js(`document.getElementById('language').value`), 'ar');
    await select('language', 'en');
    await until(async () => (await js(`document.documentElement.dir`)) === 'ltr' && /Indoors/.test(await text('#advice-body')), 'English safety sheet');
    assert.equal(await js(`document.documentElement.dir`), 'ltr');
  });

  await check('the official USGS forecast shows real probabilities and its window', async () => {
    await clickEvent('Kuril Islands');
    await js(`document.getElementById('forecast-load').click()`);
    await until(async () => (await text('#forecast-body')).includes('21.2%'), 'forecast probabilities');
    const body = await text('#forecast-body');
    assert.match(body, /Forecast updated at/);
    assert.match(body, /1 Day/);
    assert.match(body, /Probability of at least M 3/);
    assert.match(body, /21\.2%/);
    assert.match(body, /Probability of at least M 4 in the window: 4\.7%/);
    assert.match(body, /Reasenberg-Jones/);
    assert.equal(await js(`document.getElementById('forecast-source').hidden`), false);
  });

  await check('an event without the product says the forecast is not available', async () => {
    await clickEvent('Plain event');
    assert.equal(await js(`document.getElementById('forecast-load').disabled`), false);
    await js(`document.getElementById('forecast-load').click()`);
    await until(async () => (await text('#forecast-body')).includes('not available'), 'forecast unavailable');
    assert.match(await text('#forecast-body'), /Forecast not available for this event/);
    assert.equal(await js(`document.getElementById('forecast-source').hidden`), true);
  });

  await check('non-USGS catalogues do not offer a forecast button', async () => {
    await select('catalog', 'INGV');
    await settle();
    assert.equal(await js(`document.getElementById('forecast-panel').hidden`), true);
    await select('catalog', 'USGS');
    await settle();
  });

  await check('the size of the newest real data is shown in seconds', async () => {
    await until(async () => /Newest data: \d+ s ago/.test(await text('#freshness')), 'freshness label');
    const label = await text('#freshness');
    assert.match(label, /Newest data: \d+ s ago/);
    assert.equal(await js(`document.getElementById('refresh-pause').hidden`), true);
  });

  await check('saved places keep at most three entries and list events in radius', async () => {
    const add = async (name, lon, lat) => {
      await js(`(()=>{const f=document.getElementById('place-form');document.getElementById('place-name').value=${JSON.stringify(name)};document.getElementById('place-lat').value=${lat};document.getElementById('place-lon').value=${lon};document.getElementById('place-radius').value=100;document.getElementById('place-minmag').value='';f.requestSubmit();})()`);
    };
    await js(`document.getElementById('hours').value=168;document.getElementById('hours').dispatchEvent(new Event('change',{bubbles:true}))`);
    await add('Home', 179.9, 51.6);
    await until(async () => (await js(`document.querySelectorAll('#places-list > li').length`)) === 1 && /Events in the radius/.test(await text('#places-list')), 'saved place list');
    assert.equal(await js(`document.querySelectorAll('#places-list > li').length`), 1);
    assert.match(await text('#places-list'), /Events in the radius/);
    await add('Work', 13.4, 42.5);
    await add('Third', 12.5, 41.9);
    await add('Fourth', 12.6, 41.8);
    await until(async () => (await js(`document.querySelectorAll('#places-list > li').length`)) === 3 && /limit of 3 places/i.test(await text('#places-status')), 'place limit notice');
    assert.equal(await js(`document.querySelectorAll('#places-list > li').length`), 3);
    assert.match(await text('#places-status'), /limit of 3 places/i);
    assert.ok(await js(`JSON.parse(localStorage.getItem('earthguard.1.places')).places.length===3`));
  });

  await check('no uncaught JavaScript error during the feature checks', async () => {
    assert.deepEqual(browserErrors, []);
  });
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close(); await wait(350);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
  console.log(`TOTAL passed=${passed} failed=${failed}`);
  if (failed) process.exitCode = 1;
}
