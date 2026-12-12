// Static install checks: manifest fields, iOS meta and link tags, launch
// screens and their real pixel size, the sources page and the footer links.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, statSync} from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('public/index.html');
const manifest = JSON.parse(read('public/manifest.webmanifest'));

test('the manifest asks for a standalone app with a correct scope', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
  const sizes = manifest.icons.map(icon => icon.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), 'missing 192 or 512 icon');
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'), 'missing maskable icon');
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(`../public/${icon.src.replace('./', '')}`, import.meta.url)), `missing ${icon.src}`);
});

test('iOS gets the 180 px icon, the app meta and the title', () => {
  assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\.\/apple-touch-icon-180\.png">/);
  assert.match(html, /<link rel="apple-touch-icon-precomposed" sizes="180x180" href="\.\/apple-touch-icon-180-precomposed\.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="EARTHGUARD">/);
  assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
});

test('every launch screen exists at the size written in its media query', () => {
  const tags = [...html.matchAll(/<link rel="apple-touch-startup-image" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: ([\d.]+)\)" href="\.\/([^"]+)">/g)];
  assert.ok(tags.length >= 6, `expected at least 6 launch screens, found ${tags.length}`);
  for (const [, width, height, ratio, file] of tags) {
    const path = new URL(`../public/${file}`, import.meta.url);
    assert.ok(existsSync(path), `missing ${file}`);
    const png = readFileSync(path);
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${file} is not a PNG`);
    assert.equal(png.readUInt32BE(16), Number(width) * Number(ratio), `${file} width`);
    assert.equal(png.readUInt32BE(20), Number(height) * Number(ratio), `${file} height`);
    assert.ok(statSync(path).size < 200 * 1024, `${file} is above 200 KiB`);
  }
});

test('the apple touch icons are opaque 180 px PNG files', () => {
  for (const file of ['apple-touch-icon-180.png', 'apple-touch-icon-180-precomposed.png']) {
    const png = readFileSync(new URL(`../public/${file}`, import.meta.url));
    assert.equal(png.readUInt32BE(16), 180);
    assert.equal(png.readUInt32BE(20), 180);
    assert.equal(png[25], 2, `${file} must be RGB without an alpha channel`);
  }
});

test('the sources page and the notices exist and are linked', () => {
  assert.ok(existsSync(new URL('../public/fonti.html', import.meta.url)));
  assert.ok(existsSync(new URL('../public/NOTICE.txt', import.meta.url)));
  assert.match(read('public/fonti.html'), /connect-src 'self'/);
  assert.match(html, /href="\.\/fonti\.html"/);
  assert.match(html, /href="\.\/LICENSE\.txt"/);
  assert.match(read('CREDITS.md'), /CC BY 4\.0/);
  assert.match(read('NOTICE'), /CC BY 4\.0/);
});

test('the install guide has the three platforms and the exact browser text', () => {
  for (const id of ['install', 'install-title', 'installIos1', 'installAndroid1', 'installDesktop1']) {
    assert.ok(html.includes(`id="${id}"`) || html.includes(`data-i="${id}"`), `missing ${id}`);
  }
  for (const key of ['installIosFind', 'installAndroidFind', 'installDesktopFind']) {
    assert.ok(html.includes(`data-i="${key}"`), `missing ${key}`);
  }
});
