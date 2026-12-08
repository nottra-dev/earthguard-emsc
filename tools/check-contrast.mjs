// Measure the design tokens in both themes. Text pairs need 4.5:1, UI
// boundaries 3:1. The values are printed so the release notes can quote them.
import {readFile} from 'node:fs/promises';

const css = await readFile('public/style.css', 'utf8');
const block = pattern => {
  const body = pattern.exec(css)?.[1];
  if (!body) throw new Error(`Theme block not found: ${pattern}`);
  return Object.fromEntries([...body.matchAll(/--([\w-]+):(#[0-9a-fA-F]{3,6})/g)].map(match => [match[1], match[2].length === 4 ? `#${match[2].slice(1).split('').map(c => c + c).join('')}` : match[2]]));
};
const light = block(/:root\{([^}]*)\}/);
const dark = block(/:root\[data-theme=dark\]\{([^}]*)\}/);
const rgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
const lum = hex => rgb(hex).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
const ratio = (a, b) => {
  const [high, low] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
const pairs = [
  ['ink', 'paper', 4.5], ['muted', 'paper', 4.5], ['accent', 'paper', 4.5],
  ['ink', 'panel', 4.5], ['muted', 'panel', 4.5], ['waink', 'warn', 4.5],
  ['on-mark', 'band-m0', 4.5], ['on-mark', 'band-m1', 4.5], ['on-mark', 'band-m2', 4.5], ['on-mark', 'band-m3', 4.5],
  ['paper', 'accent', 4.5], ['focus', 'paper', 3], ['line', 'paper', 3], ['line', 'panel', 3],
];
let failed = 0;
for (const [name, tokens] of [['light', light], ['dark', dark]]) {
  console.log(`Theme ${name}`);
  for (const [fg, bg, minimum] of pairs) {
    if (!tokens[fg] || !tokens[bg]) {
      failed++;
      console.error(`  MISSING ${fg}/${bg}`);
      continue;
    }
    const value = ratio(tokens[fg], tokens[bg]);
    const ok = value >= minimum;
    if (!ok) failed++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'} ${fg.padEnd(8)} on ${bg.padEnd(8)} ${value.toFixed(2)}:1 (min ${minimum})`);
  }
}
if (failed) {
  console.error(`${failed} contrast pairs failed.`);
  process.exitCode = 1;
} else console.log('All contrast pairs pass.');
