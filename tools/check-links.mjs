// Static link and asset audit for the shipped public/ folder. It checks local
// href/src values, SVG/CSS references, module imports and the service-worker
// shell list. External URLs are listed but never fetched.
import {readFile, readdir, stat} from 'node:fs/promises';
import {extname, join, relative, resolve} from 'node:path';

const root = resolve('public');
let broken = 0, checked = 0;
const external = new Set();

async function walk(dir) {
  const entries = [];
  for (const name of (await readdir(dir)).sort()) {
    const full = join(dir, name);
    const info = await stat(full);
    if (info.isDirectory()) entries.push(...await walk(full));
    else entries.push(full);
  }
  return entries;
}

const files = await walk(root);
const exists = new Set(files.map(file => resolve(file)));
const htmlIds = new Map();
for (const file of files.filter(file => extname(file) === '.html')) {
  const html = await readFile(file, 'utf8');
  htmlIds.set(file, new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])));
}

function localReference(from, raw) {
  const value = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!value || value.startsWith('data:') || value.startsWith('mailto:') || value.startsWith('tel:')) return;
  if (/^https?:\/\//i.test(value) || value.startsWith('//')) { external.add(value); return; }
  if (value.startsWith('#')) {
    checked++;
    if (!htmlIds.get(from)?.has(value.slice(1))) {
      broken++;
      console.error(`BROKEN anchor ${relative(root, from)} -> ${value}`);
    }
    return;
  }
  const clean = value.split('#')[0].split('?')[0];
  if (!clean) return;
  checked++;
  const target = clean.startsWith('/') ? join(root, clean) : resolve(from, '..', clean);
  if (target === root) return;
  if (!exists.has(target)) {
    broken++;
    console.error(`BROKEN ${relative(root, from)} -> ${value}`);
  }
}

for (const file of files) {
  const ext = extname(file);
  if (ext === '.html') {
    const html = await readFile(file, 'utf8');
    for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) localReference(file, match[1]);
  } else if (ext === '.css') {
    const css = await readFile(file, 'utf8');
    for (const match of css.matchAll(/url\(([^)]+)\)/g)) localReference(file, match[1]);
  } else if (ext === '.mjs' || ext === '.js') {
    const js = await readFile(file, 'utf8');
    for (const match of js.matchAll(/(?:from\s*|import\s*\()['"](\.[^'"]+)['"]/g)) localReference(file, match[1]);
    if (file.endsWith('sw.js')) {
      for (const match of js.matchAll(/'(\.\/[^']+)'/g)) localReference(file, match[1]);
    }
  }
}
const manifestFile = join(root, 'manifest.webmanifest');
const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
for (const icon of manifest.icons ?? []) localReference(manifestFile, icon.src);
localReference(manifestFile, manifest.start_url ?? './');

console.log(`${checked} local references checked, ${broken} broken, ${external.size} external links (not fetched).`);
if (broken) process.exitCode = 1;
