import {readdir, readFile, stat, writeFile} from 'node:fs/promises';
import {join, relative, resolve, sep} from 'node:path';
import {minify as minifyJs} from 'terser';
import postcss from 'postcss';
import cssnano from 'cssnano';

const target = resolve(process.argv[2] || 'dist');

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
for (const file of files) {
  const rel = relative(target, file).split(sep).join('/');
  if (rel.endsWith('.js') || rel.endsWith('.mjs')) {
    const code = await readFile(file, 'utf8');
    const result = await minifyJs(code, {compress: true, mangle: true, format: {comments: false}});
    if (result.code) await writeFile(file, result.code);
  } else if (rel.endsWith('.css')) {
    const code = await readFile(file, 'utf8');
    const result = await postcss([cssnano()]).process(code, {from: file, to: file});
    await writeFile(file, result.css);
  }
}
console.log(`Minified ${files.filter(f => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.css')).length} assets in ${target}`);
