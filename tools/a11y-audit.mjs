// Run axe-core in a real Chromium page over the local static server. Catalogue
// hosts are blocked so the audit never contacts a public API. Fails on any
// WCAG 2.x A/AA violation, not only serious/critical ones.
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import axe from 'axe-core';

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
const dir = await mkdtemp(join(tmpdir(), 'earthguard-axe-'));
const server = spawn(process.execPath, ['tools/serve.mjs'], {env: {...process.env, PORT: String(webPort)}, stdio: 'ignore'});
const browser = spawn(process.env.CHROMIUM || 'chromium', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-proxy-server', `--user-data-dir=${dir}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], {stdio: 'ignore'});
const errors = [];
let ws;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${base}/`)).ok) break; } catch {}
    await wait(100);
  }
  const target = await (async () => {
    for (let i = 0; i < 100; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
        const page = list.find(entry => entry.type === 'page');
        if (page) return page;
      } catch {}
      await wait(100);
    }
    throw new Error('Chromium target not available');
  })();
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
  for (const page of ['/', '/methodology.html', '/fonti.html']) {
    await rpc('Page.navigate', {url: `${base}${page}`});
    for (let i = 0; i < 80; i++) {
      if (await evaluate(`document.readyState==='complete'`).catch(() => false)) break;
      await wait(100);
    }
    await wait(400);
    const findings = await evaluate(`(async()=>{${axe.source}\nconst result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.slice(0,6).map(n=>n.target)}));})()`);
    if (findings.length) {
      errors.push({page, findings});
      console.error(`FAIL axe ${page}: ${findings.length} rule(s)`);
      for (const finding of findings) console.error(`  ${finding.id} [${finding.impact}] ${finding.help} ${JSON.stringify(finding.nodes)}`);
    } else console.log(`PASS axe ${page}: 0 WCAG A/AA violations`);
  }
} finally {
  ws?.close();
  browser.kill();
  server.kill();
  await wait(300);
  await rm(dir, {recursive: true, force: true}).catch(() => {});
}
if (errors.length) process.exitCode = 1;
