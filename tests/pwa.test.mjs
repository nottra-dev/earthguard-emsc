import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync, statSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public');
const indexHtml = readFileSync(join(publicDir, 'index.html'), 'utf8');
const manifestRaw = readFileSync(join(publicDir, 'manifest.webmanifest'), 'utf8');
const manifest = JSON.parse(manifestRaw);
const swRaw = readFileSync(join(publicDir, 'sw.js'), 'utf8');
const appRaw = readFileSync(join(publicDir, 'app.mjs'), 'utf8');
const icons = ['icon-192.png', 'icon-512.png', 'icon.svg'];

test('manifest PWA valido con campi obbligatori', () => {
  assert.ok(typeof manifest.name === 'string' && manifest.name.length > 0, 'name presente');
  assert.ok(typeof manifest.short_name === 'string' && manifest.short_name.length > 0, 'short_name presente');
  assert.ok(typeof manifest.start_url === 'string', 'start_url presente');
  assert.ok(manifest.display === 'standalone' || manifest.display === 'fullscreen' || manifest.display === 'minimal-ui', 'display accettabile');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 1, 'icons presente con almeno un elemento');
  assert.ok(typeof manifest.theme_color === 'string', 'theme_color presente');
  assert.ok(typeof manifest.background_color === 'string', 'background_color presente');
  assert.ok(typeof manifest.lang === 'string' && manifest.lang.length > 0, 'lang presente');
  assert.ok(typeof manifest.dir === 'string' && ['ltr','rtl','auto'].includes(manifest.dir), 'dir presente e valido');
});

test('icone PWA esistenti sul disco', () => {
  for (const name of icons) {
    const path = join(publicDir, name);
    assert.ok(statSync(path).isFile(), `icona ${name} esistente`);
  }
});

test('ogni icona del manifest esiste come file', () => {
  for (const icon of manifest.icons) {
    assert.ok(icon.src && typeof icon.src === 'string', 'icon.src presente');
    assert.ok(icon.sizes && typeof icon.sizes === 'string', 'icon.sizes presente');
    assert.ok(icon.type === 'image/png' || icon.type === 'image/svg+xml', 'icon.type accettabile');
    const path = join(publicDir, icon.src.replace(/^\\.\/?/, ''));
    assert.ok(statSync(path).isFile(), `file icona ${icon.src} esistente`);
  }
});

test('service worker ha eventi install/activate/fetch e cache dichiarata', () => {
  const lower = swRaw.toLowerCase();
  assert.ok(/self\.addEventListener\s*\(\s*['"]install['"]/.test(swRaw), 'evento install presente');
  assert.ok(/self\.addEventListener\s*\(\s*['"]activate['"]/.test(swRaw), 'evento activate presente');
  assert.ok(/self\.addEventListener\s*\(\s*['"]fetch['"]/.test(swRaw), 'evento fetch presente');
  assert.ok(/const\s+cache\s*=/.test(swRaw) || /const\s+\w+\s*=\s*`.*c.*/.test(swRaw), 'cache dichiarata nel service worker');
  assert.ok(/caches\.open\s*\(/.test(swRaw), 'caches.open usato');
  assert.ok(/[Cc]ache\s*\[/.test(swRaw) || /cache\.match/.test(swRaw), 'lettura da cache presente');
});

test('index.html dichiara manifest e meta iOS', () => {
  assert.ok(/<link\s+rel\s*=\s*["']manifest["']\s+href\s*=\s*["']\.\/manifest\.webmanifest["']/.test(indexHtml) ||
    /<link\s+rel\s*=\s*["']manifest["']/.test(indexHtml), 'link al manifest presente');
  assert.ok(/<meta\s+name\s*=\s*["']apple-mobile-web-app-capable["']/.test(indexHtml), 'meta apple-mobile-web-app-capable presente');
  assert.ok(/<link\s+rel\s*=\s*["']apple-touch-icon["']/.test(indexHtml), 'apple-touch-icon presente');
  assert.ok(/<meta\s+name\s*=\s*["']theme-color["']/.test(indexHtml), 'meta theme-color presente');
});

test('app.mjs registra il service worker', () => {
  assert.ok(/navigator\.serviceWorker\.register\s*\(/.test(appRaw), 'navigator.serviceWorker.register presente in app.mjs');
});

test('banner install presente in app.mjs e usa le chiavi del dizionario', () => {
  assert.ok(/beforeinstallprompt/.test(appRaw), 'gestore beforeinstallprompt presente');
  assert.ok(/appinstalled/.test(appRaw), 'gestore appinstalled presente');
  assert.ok(/('installPrompt'|"installPrompt")/.test(appRaw), 'chiave installPrompt usata');
  assert.ok(/('installButton'|"installButton")/.test(appRaw), 'chiave installButton usata');
});
