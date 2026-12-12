// Layout gate in a real browser at four device sizes, in Italian and in
// Arabic: no horizontal scrolling, touch targets of at least 44 px outside
// running text, no clipped text, RTL direction respected.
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
const dir = await mkdtemp(join(tmpdir(), 'earthguard-layout-'));
const server = spawn(process.execPath, ['tools/serve.mjs'], {env: {...process.env, PORT: String(webPort)}, stdio: 'ignore'});
const browser = spawn(process.env.CHROMIUM || 'chromium', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});

const SIZES = [
  ['iPhone', 390, 844],
  ['iPad', 820, 1180],
  ['Android', 360, 800],
  ['Narrow', 320, 800],
  ['desktop', 1440, 900],
];

const MEASURE = `(() => {
  const visible = el => {
    if (el.closest('[hidden]')) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) return false;
    return true;
  };
  const label = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.getAttribute('data-i') ? '[' + el.getAttribute('data-i') + ']' : '')) + ' “' + (el.textContent || '').trim().slice(0, 24) + '”';
  // A checkbox or radio inside a label is tapped through the label: measure
  // the label, not the 24 px box. The skip link is off-screen until focused.
  const controls = [...document.querySelectorAll('a[href], button, select, input:not([type=hidden]), summary, [role=button]')]
    .filter(el => visible(el) && !el.closest('.skip'))
    .map(el => (el.tagName === 'INPUT' && el.closest('label')) || el);
  const targets = [...new Set(controls)].map(el => {
    const rect = el.getBoundingClientRect();
    const inline = el.tagName === 'A' && !!el.closest('p, li, h1, h2, h3, footer, .hint, .credit');
    return {label: label(el), w: Math.round(rect.width), h: Math.round(rect.height), inline};
  });
  const clipped = [...document.querySelectorAll('body *')].filter(visible).filter(el => {
    const style = getComputedStyle(el);
    if (style.overflowX !== 'hidden' && style.overflowY !== 'hidden') return false;
    if (el.classList.contains('sr') || el.classList.contains('skip') || el.tagName === 'svg') return false;
    return el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2;
  }).map(label);
  return {
    dir: document.documentElement.dir,
    bodyDir: getComputedStyle(document.body).direction,
    horizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: targets.filter(target => !target.inline && Math.min(target.w, target.h) < 44),
    inline: targets.filter(target => target.inline && Math.min(target.w, target.h) < 44).length,
    clipped,
    install: (document.getElementById('install')?.textContent || '').length,
  };
})()`;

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
  await rpc('Network.enable');
  await rpc('Network.setBlockedURLs', {urls: ['*earthquake.usgs.gov*', '*webservices.ingv.it*', '*seismicportal.eu*']});

  for (const [name, width, height] of SIZES) {
    await rpc('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: width < 900});
    for (const lang of ['it', 'ar']) {
      await rpc('Page.navigate', {url: `${base}/`});
      for (let i = 0; i < 80; i++) {
        if (await evaluate(`document.readyState === 'complete'`).catch(() => false)) break;
        await wait(100);
      }
      await evaluate(`(() => { const select = document.getElementById('language'); select.value = '${lang}'; select.dispatchEvent(new Event('change')); })()`);
      await wait(400);
      const data = await evaluate(MEASURE);
      console.log(`${name} ${width}x${height} ${lang}: scroll +${data.horizontal}px, small ${data.small.length}, inline <44px ${data.inline}, clipped ${data.clipped.length}, dir ${data.dir}, install text ${data.install}`);
      if (name === 'Narrow') {
        await evaluate(`document.documentElement.style.zoom='2'`);
        await wait(300);
        const zdata = await evaluate(MEASURE);
        console.log(`${name} ${width}x${height} ${lang} zoom200: scroll +${zdata.horizontal}px, small ${zdata.small.length}, clipped ${zdata.clipped.length}`);
        if (zdata.clipped.length) fail(`${name} ${lang} zoom200: clipped text ${zdata.clipped.join(', ')}`);
        for (const target of zdata.small) fail(`${name} ${lang} zoom200: touch target ${target.w}x${target.h} ${target.label}`);
        await evaluate(`document.documentElement.style.zoom=''`);
      }
      if (data.horizontal > 1) fail(`${name} ${lang}: horizontal scroll of ${data.horizontal} px`);
      if (name === 'Narrow' && data.horizontal !== 0) fail(`${name} ${lang}: scrollWidth ${width + data.horizontal} !== ${width}`);
      if (data.dir !== (lang === 'ar' ? 'rtl' : 'ltr')) fail(`${name} ${lang}: dir is ${data.dir}`);
      if (lang === 'ar' && data.bodyDir !== 'rtl') fail(`${name} ar: body direction is ${data.bodyDir}`);
      if (data.install < 40) fail(`${name} ${lang}: install guide text is empty`);
      for (const target of data.small) fail(`${name} ${lang}: touch target ${target.w}x${target.h} ${target.label}`);
      for (const node of data.clipped) fail(`${name} ${lang}: clipped text ${node}`);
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
