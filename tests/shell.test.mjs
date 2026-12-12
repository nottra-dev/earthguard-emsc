import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {strings} from '../public/i18n.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('public/index.html');
const css = read('public/style.css');
const app = read('public/app.mjs');
const sw = read('public/sw.js');
const methodology = read('public/methodology.html');

test('every interface key exists in Italian, English and Arabic', () => {
  const italian = Object.keys(strings.it).sort();
  assert.deepEqual(Object.keys(strings.en).sort(), italian);
  assert.deepEqual(Object.keys(strings.ar).sort(), italian);
});
test('every literal key used by the app and the HTML exists', () => {
  const used = new Set();
  for (const [, key] of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) used.add(key);
  for (const source of [html, methodology]) for (const [, key] of source.matchAll(/data-i="([^"]+)"/g)) used.add(key);
  const missing = [...used].filter(key => !(key in strings.it));
  assert.deepEqual(missing, []);
});
test('the shell exposes the new panels and controls', () => {
  for (const id of ['catalog', 'hours', 'reviewed', 'units', 'timezone', 'color-by', 'uncertainty', 'revisions', 'advisory', 'places', 'place-form', 'notify', 'bands', 'search', 'area-toggle', 'area-clear', 'compare', 'compare-a', 'compare-b', 'history', 'selection']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(html.includes('value="EMSC"'));
  assert.ok(html.includes('value="ar"'));
});
test('the CSP allows exactly the three catalogue origins', () => {
  const csp = /content="([^"]*connect-src[^"]*)"/.exec(html)?.[1] ?? '';
  for (const origin of ['https://earthquake.usgs.gov', 'https://webservices.ingv.it', 'https://www.seismicportal.eu']) assert.ok(csp.includes(origin));
  assert.ok(!csp.includes('unsafe-inline'));
  assert.ok(methodology.includes("default-src 'self'"));
});
test('the worker caches the wired modules and recovers a damaged cache', () => {
  for (const file of ['./app.mjs', './emsc.mjs', './format.mjs', './revisions.mjs', './places.mjs', './search.mjs', './area.mjs', './compare.mjs', './history.mjs', './waves.mjs', './refresh.mjs', './forecast.mjs', './sharecard.mjs', './LICENSE.txt', './methodology.html', './methodology.mjs']) {
    assert.ok(sw.includes(`'${file}'`), `worker shell misses ${file}`);
  }
  assert.ok(sw.includes('SKIP_WAITING'));
  assert.ok(sw.includes('CACHE_RECOVERED'));
  assert.ok(sw.includes("u.pathname===scope.pathname||u.pathname===index.pathname"));
});
test('release-critical app guards are still present', () => {
  for (const text of ['storeFor(target)', 'store.seq!==mySeq', 'Feed is older than saved data', 'lastError', 'AbortSignal.timeout']) assert.ok(app.includes(text));
});
test('accessibility and mobile baselines hold', () => {
  assert.ok(html.includes('<html lang="it"'));
  assert.ok(html.includes('class="skip"'));
  assert.ok(html.includes('role="status"'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('min-height:44px'));
  assert.ok(css.includes('@media(min-width:750px)'));
  assert.ok(css.includes('touch-action'));
  assert.ok(css.includes('max-width:1360px'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(!css.includes('min-width:1360px'));
});
test('the code licence is MIT and data credits stay separate', () => {
  const license = read('LICENSE');
  const pkg = JSON.parse(read('package.json'));
  const credits = read('CREDITS.md');
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 Nottra/);
  assert.equal(pkg.license, 'MIT');
  assert.match(html, /href="\.\/LICENSE\.txt"/);
  assert.match(credits, /USGS/);
  assert.match(credits, /INGV/);
  assert.match(credits, /EMSC/);
  assert.match(credits, /CC BY 4\.0/);
});
test('the methodology page exists and is reachable from the app', () => {
  assert.ok(html.includes('href="./methodology.html"'));
  assert.match(read('public/methodology.mjs'), /Nessuna fusione automatica|No automatic merge/);
});
