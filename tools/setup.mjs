// One-command clean setup and check.
// Usage: npm run setup
// Installs dependencies, builds dist/, runs ci, verify and axe.
// Needs Node 24 and a Chromium-based browser (Chrome, Edge or Chromium).
// No Docker, no database and no environment variables.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

const started = Date.now();
const results = [];

function browserExecutable() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const paths = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean)
        .flatMap(dir => ['Google/Chrome/Application/chrome.exe', 'Chromium/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(name => join(dir, name)))
    : process.platform === 'darwin'
      ? ['/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      : ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge'];
  return paths.find(path => existsSync(path));
}

function run(label, command, args, env) {
  console.log(`\n=== ${label} ===`);
  const line = [command, ...args].join(' ');
  const result = spawnSync(line, {stdio: 'inherit', shell: process.platform === 'win32', env, timeout: 900_000});
  const code = result.error ? 1 : (result.status ?? 1);
  results.push({label, ok: code === 0});
  if (result.error) console.error(result.error.message);
  if (code !== 0) console.error(`FAIL ${label} (exit ${code})`);
  return code === 0;
}

const major = Number(process.versions.node.split('.')[0]);
if (major !== 24) {
  console.error(`Node 24 is required (found ${process.versions.node}). See package.json "engines".`);
  process.exit(1);
}
const browser = browserExecutable();
if (!browser) {
  console.error('No Chrome, Edge or Chromium found. Set CHROMIUM to the browser executable path and run again.');
  process.exit(1);
}
console.log(`Node ${process.versions.node}, npm via ${process.platform === 'win32' ? 'npm.cmd' : 'npm'}`);
console.log(`Browser: ${browser}`);

const env = {...process.env, CHROMIUM: browser};
const steps = [
  ['1/5 install dependencies', ['ci']],
  ['2/5 build dist', ['run', 'build']],
  ['3/5 lint, CSP, links and offline tests', ['run', 'ci']],
  ['4/5 browser checks (verify)', ['run', 'verify']],
  ['5/5 accessibility audit (axe)', ['run', 'audit:a11y']],
];
for (const [label, args] of steps) {
  if (!run(label, 'npm', args, env)) break;
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log('\n=== Setup summary ===');
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.label}`);
const failed = results.some(item => !item.ok) || results.length !== steps.length;
console.log(failed
  ? `\nSetup FAILED after ${seconds} s. Read the first FAIL above.`
  : `\nSetup PASSED: dependencies installed, build, ci, verify and axe passed in ${seconds} s.`);
console.log('Start the local site with: npm run serve  (http://127.0.0.1:8787/)');
if (failed) process.exitCode = 1;
