// Dependency-free lint gate: syntax-check every JavaScript module and parse
// every JSON document in the repository's source folders.
import {spawnSync} from 'node:child_process';
import {readdir, readFile, stat} from 'node:fs/promises';
import {join, relative, resolve, sep} from 'node:path';

const root = resolve('.');
const folders = ['public', 'tools', 'tests'];
let checked = 0, failed = 0;

async function walk(dir) {
  const entries = [];
  for (const name of (await readdir(dir)).sort()) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    const info = await stat(full);
    if (info.isDirectory()) entries.push(...await walk(full));
    else entries.push(full);
  }
  return entries;
}

for (const folder of folders) {
  let files;
  try { files = await walk(join(root, folder)); }
  catch { continue; }
  for (const file of files) {
    const rel = relative(root, file).split(sep).join('/');
    const ext = file.slice(file.lastIndexOf('.')).toLowerCase();
    if (['.mjs', '.js'].includes(ext)) {
      checked++;
      const result = spawnSync(process.execPath, ['--check', file], {stdio: 'pipe', encoding: 'utf8'});
      if (result.status !== 0) {
        failed++;
        console.error(`Syntax error: ${rel}\n${result.stderr.trim()}`);
      }
    } else if (ext === '.json') {
      checked++;
      try { JSON.parse(await readFile(file, 'utf8')); }
      catch (error) { failed++; console.error(`Invalid JSON: ${rel}\n${error.message}`); }
    }
  }
}
console.log(`${checked} files checked, ${failed} failed.`);
if (failed) process.exitCode = 1;
