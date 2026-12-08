// Reproducible static build: copy public/ to dist/ and write a sorted sha256
// manifest. No timestamps and no environment data, so two builds of the same
// sources produce identical manifests.
import {cp, mkdir, readdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join, relative, resolve, sep} from 'node:path';
import {VERSION, RELEASE} from '../public/version.mjs';

const source = resolve(process.argv[2] || 'public');
const target = resolve(process.argv[3] || 'dist');
if (target === source || target.startsWith(source + sep) || source.startsWith(target + sep)) {
  throw new Error('Refusing to build into or from the source directory.');
}
await rm(target, {recursive: true, force: true});
await mkdir(target, {recursive: true});
await cp(source, target, {recursive: true});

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

const files = await walk(target);
const manifest = [];
for (const file of files) {
  const rel = relative(target, file).split(sep).join('/');
  const digest = createHash('sha256').update(await readFile(file)).digest('hex');
  manifest.push({path: rel, bytes: (await stat(file)).size, sha256: digest});
}
await writeFile(join(target, 'manifest.json'), JSON.stringify({
  schema: 'earthguard.build/1',
  version: VERSION,
  release: RELEASE,
  files: manifest,
}, null, 2) + '\n');
console.log(`Built ${manifest.length} files into ${target}`);
console.log(`Version ${VERSION} (${RELEASE})`);
