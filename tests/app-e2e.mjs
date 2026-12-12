// End-to-end checks for the wired UI. Loopback only; every catalogue response
// is a synthetic fixture intercepted through DevTools. No public API is used.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
const webPort = await freePort(), debugPort = await freePort();
const root = `http://127.0.0.1:${webPort}/`, debug = `http://127.0.0.1:${debugPort}`;
const dir = await mkdtemp(join(tmpdir(), 'earthguard-app-'));
const server = spawn('python', ['-m', 'http.server', String(webPort), '--bind', '127.0.0.1', '--directory', 'public'], {stdio: 'ignore'});
const chrome = spawn(process.env.CHROMIUM || 'chromium', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});

const now = Date.now();
let usgsMagnitude = 5.0;
const usgsFeature = (id, options = {}) => ({
  type: 'Feature', id,
  properties: {type: 'earthquake', place: options.place ?? `Synthetic ${id}`, mag: options.mag ?? 5, magType: 'mw', time: options.time ?? now - 20000, updated: now - 10000, status: options.status ?? 'reviewed'},
  geometry: {type: 'Point', coordinates: [options.lon ?? 13.4, options.lat ?? 42.5, options.depth ?? 10]},
});
const usgsPayload = () => ({
  type: 'FeatureCollection', metadata: {generated: now},
  features: [
    usgsFeature('us1', {place: 'Reviewed Epicentre', mag: usgsMagnitude}),
    usgsFeature('us2', {place: 'Automatic Epicentre', mag: 4, status: 'automatic', lat: 43.5, time: now - 60000}),
    usgsFeature('us3', {place: 'Old Epicentre', mag: 3, lon: 12, time: now - 30 * 3600000}),
  ],
});
const emscFeature = {
  type: 'Feature', id: '20261207_0000001',
  geometry: {type: 'Point', coordinates: [13.41, 42.51, -11]},
  properties: {unid: '20261207_0000001', time: new Date(now - 25000).toISOString(), lat: 42.51, lon: 13.41, depth: 11, evtype: 'ke', auth: 'SYNTH', mag: 4.9, magtype: 'mw', flynn_region: 'Synthetic EMSC region', lastupdate: new Date(now - 15000).toISOString()},
};
const ingvBody = `#EventID|Time|Latitude|Longitude|Depth/Km|Author|MagType|Magnitude|EventLocationName|EventType
9001|${new Date(now - 26000).toISOString().slice(0, 19)}|42.5|13.41|10|SYNTH|ML|5.0|Synthetic INGV region|earthquake`;

let ws;
const errors = [];
const requests = {USGS: [], INGV: [], EMSC: []};
async function until(fn, label) {
  for (let i = 0; i < 140; i++) {
    try { const value = await fn(); if (value) return value; } catch {}
    await wait(75);
  }
  throw new Error(`Timed out: ${label}`);
}
try {
  const target = await until(async () => (await (await fetch(debug + '/json/list')).json()).find(entry => entry.type === 'page'), 'Chromium target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const pending = new Map();
  let id = 0;
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const serial = ++id;
    pending.set(serial, {resolve, reject});
    ws.send(JSON.stringify({id: serial, method, params}));
  });
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const item = pending.get(message.id); pending.delete(message.id);
      if (message.error) item?.reject(new Error(message.error.message)); else item?.resolve(message.result);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(message.params.entry.text)) errors.push(message.params.entry.text);
    if (message.method === 'Fetch.requestPaused') {
      const {requestId, request} = message.params;
      const url = request.url;
      const host = new URL(url).hostname;
      if (host === 'earthquake.usgs.gov') requests.USGS.push(url);
      if (host === 'webservices.ingv.it') requests.INGV.push(url);
      if (host === 'www.seismicportal.eu') requests.EMSC.push(url);
      let body = '{}', contentType = 'application/json';
      if (host === 'earthquake.usgs.gov') body = JSON.stringify(usgsPayload());
      if (host === 'webservices.ingv.it') { body = ingvBody; contentType = 'text/plain'; }
      if (host === 'www.seismicportal.eu') body = JSON.stringify({type: 'FeatureCollection', metadata: {count: 1}, features: [emscFeature]});
      void rpc('Fetch.fulfillRequest', {requestId, responseCode: 200, responseHeaders: [
        {name: 'Content-Type', value: contentType},
        {name: 'Access-Control-Allow-Origin', value: '*'},
      ], body: Buffer.from(body).toString('base64')});
    }
  };
  const value = async expression => {
    const result = await rpc('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const select = (id, next) => value(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(String(next))};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const clickEvent = name => value(`([...document.querySelectorAll('#list button')].find(b=>b.querySelector('strong').textContent===${JSON.stringify(name)})).click()`);
  const text = selector => value(`document.querySelector(${JSON.stringify(selector)})?.textContent`);
  const settled = () => value(`['fresh','stale','cached','unavailable'].includes(document.querySelector('#status')?.dataset.state)`);

  await rpc('Runtime.enable'); await rpc('Page.enable'); await rpc('Log.enable');
  await rpc('Fetch.enable', {patterns: [
    {urlPattern: 'https://earthquake.usgs.gov/*'},
    {urlPattern: 'https://webservices.ingv.it/*'},
    {urlPattern: 'https://www.seismicportal.eu/*'},
  ]});
  await rpc('Emulation.setDeviceMetricsOverride', {width: 1280, height: 900, deviceScaleFactor: 1, mobile: false});
  const open = async () => {
    await value('window.__earthguardOld=1').catch(() => {});
    await value("localStorage.setItem('earthguard.1.onboarded','1')").catch(() => {});
    await rpc('Page.navigate', {url: root});
    await until(async () => {
      try { return await value(`document.readyState==='complete' && window.__earthguardOld===undefined`); } catch { return false; }
    }, 'new document');
    await until(settled, 'settled state');
    await until(async () => (await value(`document.getElementById('status').dataset.state`)) === 'fresh', 'fresh fetch');
  };

  await open();
  assert.equal(await value(`document.getElementById('status').dataset.state`), 'fresh');
  assert.equal(await value(`document.querySelectorAll('#list li').length`), 2);
  console.log('PASS initial USGS render');
  await select('language', 'en');
  assert.equal(await value('document.documentElement.lang'), 'en');

  await value(`document.getElementById('search').value='Automatic';document.getElementById('search').dispatchEvent(new Event('input',{bubbles:true}))`);
  await wait(280);
  assert.deepEqual(await value(`[...document.querySelectorAll('#list strong')].map(e=>e.textContent)`), ['Automatic Epicentre']);
  await value(`document.getElementById('search').value='';document.getElementById('search').dispatchEvent(new Event('input',{bubbles:true}))`);
  await wait(280);
  assert.equal(await value(`document.querySelectorAll('#list li').length`), 2);
  console.log('PASS search filters the register');

  await select('catalog', 'EMSC');
  await until(async () => (await value(`document.getElementById('source-name').textContent`)) === 'EMSC' && (await value(`document.getElementById('status').dataset.state`)) === 'fresh', 'EMSC fresh');
  assert.match(requests.EMSC.at(-1), /minmag=4/);
  assert.match(requests.EMSC.at(-1), /limit=201/);
  assert.match(await text('#list strong'), /Synthetic EMSC region/);
  assert.ok(await value(`!!JSON.parse(localStorage.getItem('earthguard.1.snapshot.emsc'))`));
  console.log('PASS EMSC catalogue selector, query and storage');

  await clickEvent('Synthetic EMSC region');
  assert.equal(await value(`document.getElementById('uncertainty').hidden`), false);
  assert.match(await text('#uncertainty'), /EMSC/);
  assert.match(await text('#uncertainty'), /review state/i);
  assert.match(await text('#uncertainty'), /Data age|age/i);
  console.log('PASS provenance and uncertainty panel');

  await select('catalog', 'USGS');
  await until(async () => (await value(`document.getElementById('status').dataset.state`)) === 'fresh', 'USGS back');
  await clickEvent('Reviewed Epicentre');
  assert.equal(await value(`document.getElementById('advisory').hidden`), false);
  assert.match(await text('#advisory'), /Possible same event/i);
  assert.match(await text('#advisory'), /not independent confirmation/i);
  console.log('PASS advisory comparison is labelled, never merged');

  assert.match(await text('#compare-body'), /Event A/);
  assert.match(await text('#compare-body'), /USGS · us1/);
  assert.match(await text('#compare-body'), /Epicentral distance/);
  assert.equal(await value(`document.querySelectorAll('#compare-body tbody tr').length`), 8);
  console.log('PASS side-by-side comparison uses both published records');

  await value(`document.getElementById('area-toggle').click()`);
  assert.equal(await value(`document.getElementById('area-toggle').getAttribute('aria-pressed')`), 'true');
  await value(`document.getElementById('map').scrollIntoView({block:'center'})`);
  await wait(150);
  const rect = await value(`(()=>{const r=document.getElementById('map').getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}})()`);
  const screenX = lon => rect.left + ((lon + 180) / 360) * rect.width;
  const screenY = lat => rect.top + ((90 - lat) / 180) * rect.height;
  const mouse = (type, x, y) => rpc('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1});
  await mouse('mousePressed', screenX(5), screenY(50));
  await wait(50);
  await mouse('mouseMoved', screenX(10), screenY(46));
  await wait(50);
  await mouse('mouseMoved', screenX(14.5), screenY(43));
  await wait(50);
  await mouse('mouseReleased', screenX(14.5), screenY(43));
  await until(async () => (await value(`document.querySelectorAll('#list li').length`)) === 1, 'area filter');
  assert.equal(await text('#list strong'), 'Automatic Epicentre');
  assert.match(await text('#area-status'), /Selected area/);
  await value(`document.getElementById('area-clear').click()`);
  assert.equal(await value(`document.querySelectorAll('#list li').length`), 2);
  await clickEvent('Reviewed Epicentre');
  console.log('PASS drawn area filters events and can be cleared');

  await select('units', 'imperial');
  assert.match(await text('#facts'), /6\.21 mi/);
  await select('units', 'metric');
  assert.match(await text('#facts'), /10 km/);
  await select('language', 'ar');
  assert.equal(await value(`document.documentElement.dir`), 'rtl');
  assert.equal(await value(`document.documentElement.lang`), 'ar');
  await select('language', 'en');
  assert.equal(await value(`document.documentElement.dir`), 'ltr');
  console.log('PASS units and RTL');

  usgsMagnitude = 5.1;
  await open();
  await clickEvent('Reviewed Epicentre');
  assert.equal(await value(`document.getElementById('revisions').hidden`), false);
  assert.match(await text('#revisions'), /Magnitude/);
  assert.match(await text('#revisions'), /5\)?\s*→\s*5\.1|5 → 5\.1/);
  console.log('PASS observed revision timeline');

  await value(`document.getElementById('reviewed').checked=true;document.getElementById('reviewed').dispatchEvent(new Event('change',{bubbles:true}))`);
  assert.equal(await value(`document.querySelectorAll('#list li').length`), 1);
  assert.equal(await text('#list strong'), 'Reviewed Epicentre');
  await value(`document.getElementById('reviewed').checked=false;document.getElementById('reviewed').dispatchEvent(new Event('change',{bubbles:true}))`);
  console.log('PASS reviewed-only filter');

  await value(`document.getElementById('place-name').value='Home';document.getElementById('place-lat').value=42.5;document.getElementById('place-lon').value=13.4;document.getElementById('place-radius').value=300;document.getElementById('place-form').requestSubmit()`);
  assert.equal(await value(`document.querySelectorAll('#places-list li').length`), 1);
  assert.ok(await value(`JSON.parse(localStorage.getItem('earthguard.1.places')).places.length===1`));
  await open();
  assert.equal(await value(`document.querySelectorAll('#places-list li').length`), 1);
  console.log('PASS saved place persists across reload');

  await value(`[...document.querySelectorAll('#places-list button')].find(b=>b.textContent==='Place history').click()`);
  await until(async () => await value(`!!document.querySelector('#history .history-chart')`), 'history chart');
  assert.equal(await value(`document.querySelectorAll('#history .series-dot').length`), 2);
  assert.equal(await value(`document.querySelectorAll('#history tbody tr').length`), 2);
  console.log('PASS place history draws real downloaded magnitudes');

  await value(`document.getElementById('history-close').click()`);
  await clickEvent('Reviewed Epicentre');
  const downloads = join(dir, 'downloads');
  await mkdir(downloads, {recursive: true});
  await rpc('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads}).catch(async () => {
    await rpc('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: downloads});
  });
  await value(`[...document.querySelectorAll('#facts button')].find(b=>b.textContent==='Export CSV').click()`);
  let csvName = null;
  for (let i = 0; i < 40 && !csvName; i++) {
    const files = await readdir(downloads).catch(() => []);
    csvName = files.find(name => name.endsWith('.csv')) ?? null;
    if (!csvName) await wait(100);
  }
  assert.ok(csvName, 'CSV download did not appear');
  const csv = await readFile(join(downloads, csvName), 'utf8');
  assert.match(csv.split('\n')[0], /^id,source,originalId,name/);
  assert.match(csv, /USGS:us1/);
  console.log('PASS CSV export downloads a real file');

  await value(`window.__earthguardOld=1;location.hash='#/event/USGS/us1';location.reload()`);
  await until(async () => {
    try { return await value(`document.readyState==='complete' && window.__earthguardOld===undefined`); } catch { return false; }
  }, 'permalink document');
  await until(async () => (await value(`document.getElementById('facts')?.textContent`))?.includes('Reviewed Epicentre'), 'permalink selection');
  assert.match(await text('#facts'), /Reviewed Epicentre/);
  assert.equal(await value(`localStorage.getItem('earthguard.1.lang')`), 'en');
  console.log('PASS validated permalink selects the event');

  assert.deepEqual(errors, []);
  console.log('PASS no unexpected runtime errors');
} finally {
  ws?.close();
  chrome.kill();
  server.kill();
  await wait(300);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
}
