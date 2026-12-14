// Offline release gate; browser requests use loopback and synthetic fixtures.
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const flags=process.argv.slice(2);
if(flags.some(flag=>flag!=='--browser')){
  console.error('Usage: node tests/verify.mjs [--browser]');process.exit(2);
}
const unit=readdirSync(new URL('./',import.meta.url)).filter(name=>name.endsWith('.test.mjs')).sort().map(name=>`tests/${name}`);
const checks=[['--test',...unit],['--test','tests/final-stress-r1.mjs'],['tests/benchmark.mjs']];
if(flags.includes('--browser'))checks.push(['tests/browser.mjs'],['tests/layout-e2e.mjs'],['tests/language-rtl-e2e.mjs'],['tests/usgs-e2e.mjs'],['tests/ingv-e2e.mjs'],['tests/features-e2e.mjs'],['tests/visibility-e2e.mjs'],['tests/race-browser.mjs'],['tests/app-e2e.mjs'],['tests/install-banner-e2e.mjs']);
let failed=false;
for(const args of checks){
  console.log(`\n> node ${args.length>6 ? '--test (all unit suites)' : args.join(' ')}`);
  const result=spawnSync(process.execPath,args,{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'inherit',timeout:120_000});
  if(result.error)console.error(result.error.message);
  if(result.status!==0){failed=true;console.error(`Check did not pass (exit ${result.status??result.signal??'unknown'}).`);}
}
console.log(failed?'Release checks failed.':'All selected fixture-based release checks passed.');
if(failed)process.exitCode=1;
