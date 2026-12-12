// Regenerate the opaque iOS home-screen icons and the launch screens with a
// headless Edge screenshot of an SVG, then check every PNG header size.
// Usage: CHROMIUM=<path to chromium or Edge> node tools/make-ios-assets.mjs
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, rmSync} from 'node:fs';
import {resolve} from 'node:path';

const chrome = process.env.CHROMIUM;
if (!chrome) {
  console.error('Set CHROMIUM to a Chromium or Edge executable.');
  process.exit(2);
}
const root = resolve(process.cwd());
const tmp = resolve(root, 'tmp-asset.svg');

const MARK = '<path d="M12 35h10l5-13 7 24 6-15 4 4h8" fill="none" stroke="#a6efda" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
  + '<circle cx="32" cy="32" r="24" fill="none" stroke="#e0f5eb" stroke-width="2"/>';

const icon = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 64 64"><rect width="64" height="64" fill="#123c37"/>${MARK}</svg>`;

function launch(w, h) {
  const size = Math.round(Math.min(w, h) * 0.24);
  const x = Math.round((w - size) / 2), y = Math.round((h - size) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
    + `<rect width="${w}" height="${h}" fill="#f6f6ee"/>`
    + `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#123c37"/>${MARK}</svg>`
    + '</svg>';
}

const targets = [
  ['apple-touch-icon-180.png', 180, 180, icon],
  ['apple-touch-icon-180-precomposed.png', 180, 180, icon],
  ['startup-1170x2532.png', 1170, 2532, launch],
  ['startup-1179x2556.png', 1179, 2556, launch],
  ['startup-1284x2778.png', 1284, 2778, launch],
  ['startup-1242x2688.png', 1242, 2688, launch],
  ['startup-1290x2796.png', 1290, 2796, launch],
  ['startup-1668x2388.png', 1668, 2388, launch],
  ['startup-2048x2732.png', 2048, 2732, launch],
];

let failed = 0;
for (const [name, w, h, build] of targets) {
  writeFileSync(tmp, build(w, h));
  const out = resolve(root, 'public', name);
  const shot = spawnSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    `--window-size=${w},${h}`, `--screenshot=${out}`, `file:///${tmp.replace(/\\/g, '/')}`], {encoding: 'utf8'});
  if (shot.status !== 0) {
    failed++;
    console.error(`${name}: screenshot failed (exit ${shot.status})`);
    continue;
  }
  const png = readFileSync(out);
  const pw = png.readUInt32BE(16), ph = png.readUInt32BE(20);
  const ok = pw === w && ph === h;
  if (!ok) failed++;
  console.log(`${name} ${pw}x${ph} ${Math.round(png.length / 1024)} KiB ${ok ? 'OK' : 'SIZE MISMATCH'}`);
}
rmSync(tmp, {force: true});
if (failed) process.exitCode = 1;
