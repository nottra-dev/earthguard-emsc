// Targeted live drift check for the frozen benchmark sample.
// Five minimal requests only: 3 EventID conversions + 1 EMSC single-record
// read + 1 USGS detail read. Compares fresh mappings and revision markers
// against tests/data/benchmark-real.json. Fresh revisions are REPORTED as
// observed real-world revisions, not failures: catalogues revise, and the
// check proves the frozen sample stays reproducible while drift is visible.
// Exit 0 = mappings hold (drift, if any, reported); 1 = FAIL (mapping lost
// or schema break); 2 = NOT RUN (no readable response; not a pass).
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const db = JSON.parse(readFileSync(join(here, 'data', 'benchmark-real.json'), 'utf8'));
const byId = new Map([...db.emsc, ...db.usgs, ...db.ingv].map(e => [e.id, e]));
const get = async url => {
  const r = await fetch(url, {cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000)});
  if (!r.ok) { const e = new Error(`HTTP ${r.status} for ${url.slice(0, 90)}`); e.status = r.status; throw e; }
  return r;
};
const notRun = m => { console.log(`NOT RUN BENCHMARK-LIVE ${m}`); process.exit(2); };
try {
  // 1. Re-run three EventID conversions spanning the sample.
  const checks = [
    ['20261207_0000190', 'UNID', 'us6000ugpu', 'USGS'],
    ['20261207_0000082', 'UNID', 'us6000ug86', 'USGS'],
    ['47900072', 'INGV', 'us7000txgq', 'USGS'],
  ];
  for (const [src, srcCat, wantId, wantCat] of checks) {
    const u = `https://www.seismicportal.eu/eventid/api/convert?source_id=${src}&source_catalog=${srcCat}&out_catalog=all&format=json`;
    const maps = await (await get(u)).json();
    const hit = maps.find(m => m.catalog === wantCat && m.eventid === wantId);
    if (!hit) { console.log(`FAIL BENCHMARK-LIVE EventID no longer maps ${src} to ${wantId}; fresh=${JSON.stringify(maps).slice(0, 300)}`); process.exit(1); }
    console.log(`LIVE eventid ${src} -> ${wantCat}:${wantId} misfit=${hit.misfit}`);
  }
  // 2. Re-read one EMSC record revision marker.
  const eu = 'https://www.seismicportal.eu/fdsnws/event/1/query?eventid=20261207_0000190&format=json';
  const ej = await (await get(eu)).json();
  const freshLast = ej.features?.[0]?.properties?.lastupdate ?? ej.properties?.lastupdate ?? null;
  const frozenLast = byId.get('EMSC:20261207_0000190').updatedISO;
  if (!freshLast) { console.log('FAIL BENCHMARK-LIVE EMSC single-record read lost lastupdate'); process.exit(1); }
  console.log(`LIVE emsc-revision frozen=${frozenLast} fresh=${freshLast} ${Date.parse(freshLast) === Date.parse(frozenLast) ? 'unchanged' : 'OBSERVED-REVISION'}`);
  // 3. Re-read one USGS record revision marker.
  const uu = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/us6000ugpu.geojson';
  const uj = await (await get(uu)).json();
  const freshUpd = uj.properties?.updated ?? null;
  const frozenUpd = byId.get('USGS:us6000ugpu').updated;
  if (!Number.isFinite(freshUpd)) { console.log('FAIL BENCHMARK-LIVE USGS detail lost updated'); process.exit(1); }
  console.log(`LIVE usgs-revision frozen=${new Date(frozenUpd).toISOString()} fresh=${new Date(freshUpd).toISOString()} ${freshUpd === frozenUpd ? 'unchanged' : 'OBSERVED-REVISION'}`);
  console.log('PASS BENCHMARK-LIVE 3/3 EventID mappings hold; revision markers compared (see lines above)');
  process.exit(0);
} catch (e) {
  if (e?.status) notRun(`HTTP ${e.status} from provider`);
  if (e instanceof TypeError || e?.name === 'TimeoutError' || e?.name === 'AbortError') notRun(`no readable response (${e.name}: ${(e.message || '').slice(0, 120)})`);
  console.log(`FAIL BENCHMARK-LIVE ${(e?.message ?? e).toString().slice(0, 300)}`);
  process.exit(1);
}
