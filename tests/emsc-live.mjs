// Targeted live check of the EMSC adapter against the official FDSN service.
// One bounded catalog request only (7 days, M>=4, max 200): no mirror, no
// bulk copy, no database redistribution. Prints counts plus the first record
// identity; never dumps the catalogue. Exit 0 = pass, 1 = fail, 2 = not run
// (no readable HTTP 200; not a pass and not proof of a provider outage).
import {fetchEMSC,emscQuery} from '../public/emsc.mjs';
const okId = s => typeof s === 'string' && /^\d{8}_\d{1,10}$/.test(s);
const finite = v => typeof v === 'number' && Number.isFinite(v);
try {
  const catalog = await fetchEMSC({signal: AbortSignal.timeout(15000)});
  console.log(`LIVE transport {"http":200}; events=${catalog.events.length} invalid=${catalog.invalid} skipped=${catalog.skipped} duplicates=${catalog.duplicates} truncated=${catalog.truncated}`);
  for (const e of catalog.events) {
    if (!okId(e.originalId) || e.id !== `EMSC:${e.originalId}` || e.source !== 'EMSC')
      throw new Error(`schema violation on identity for ${e.id}`);
    if (!finite(e.time) || !finite(e.lat) || !finite(e.lon) || Math.abs(e.lat) > 90 || Math.abs(e.lon) > 180)
      throw new Error(`schema violation on time/coords for ${e.id}`);
    if (e.depth !== null && !finite(e.depth))
      throw new Error(`schema violation on depth for ${e.id}`);
    if (typeof e.url !== 'string' || !e.url.startsWith('https://www.seismicportal.eu/eventdetails.html?unid='))
      throw new Error(`schema violation on source link for ${e.id}`);
    if (e.updated !== null && !finite(e.updated))
      throw new Error(`schema violation on revision time for ${e.id}`);
  }
  const first = catalog.events[0];
  if (first) console.log(`LIVE emsc {"unid":"${first.originalId}","time":"${new Date(first.time).toISOString()}","mag":${first.mag ?? 'null'},"magType":${first.magType ? `"${first.magType}"` : 'null'}}`);
  else console.log('LIVE emsc {"events":0}; empty window is not absence of seismicity');
  console.log('PASS EMSC-LIVE bounded EMSC catalogue parses with provenance intact');
  process.exit(0);
} catch (error) {
  if (error?.status) {
    console.log(`LIVE transport {"http":${error.status}}; query=${emscQuery()}`);
    console.log(`NOT RUN EMSC-LIVE EMSC answered HTTP ${error.status}; retryAfter=${error.retryAfter ?? 'none'}`);
    process.exit(2);
  }
  if (error instanceof TypeError && /fetch|network|offline|timed out|abort|TimeoutError|ENOTFOUND|ECONN|EAI_AGAIN/i.test(`${error.message} ${error.cause ?? ''}`)) {
    console.log(`NOT RUN EMSC-LIVE no readable EMSC response (${error.name}: ${error.message.slice(0, 160)})`);
    process.exit(2);
  }
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    console.log(`NOT RUN EMSC-LIVE request timed out (${error.name})`);
    process.exit(2);
  }
  console.log(`FAIL EMSC-LIVE ${error?.message ?? error}`.slice(0, 400));
  process.exit(1);
}
