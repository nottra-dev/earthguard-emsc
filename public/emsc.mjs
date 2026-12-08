// EMSC SeismicPortal FDSN event observations via bounded JSON queries.
// Third catalogue adapter, wired into the UI in release 1.0.0 with its own
// selector, cache, status and official links; the page CSP allows
// www.seismicportal.eu. Catalogues stay separate; this module never merges,
// hides or rewrites records from other sources.
//
// Data: CC BY 4.0 with attribution. No mirror, no bulk copy, no database
// redistribution. Browser requests retrieve records directly from EMSC.
// See docs/evidence/2026-12-07-emsc-adapter.md and THIRD_PARTY.md.
export const EMSC_CREDIT = 'EMSC-CSEM SeismicPortal, https://www.seismicportal.eu';
export const EMSC_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
export const EMSC_TERMS = 'https://www.seismicportal.eu/terms.html';
export const EMSC_FDSN_DOC = 'https://www.seismicportal.eu/fdsn-wsevent.html';
export const EMSC_LIMIT = 200;
export const EMSC_MINMAG = 4;
export const EMSC_DAYS = 7;
const API = 'https://www.seismicportal.eu/fdsnws/event/1/query';
// ISF event-type codes accepted as earthquakes: ke = known earthquake,
// se = suspected earthquake. Anything else present is skipped (counted);
// a missing code is invalid because the record cannot be verified as an
// earthquake. The EMSC endpoint rejects an eventtype request parameter,
// so filtering is done client-side after a bounded query.
const QUAKE_TYPES = new Set(['ke', 'se', 'earthquake']);
const text = s => typeof s === 'string' && s.trim() ? s.trim().slice(0, 250) : null;
const number = x => typeof x === 'number' && Number.isFinite(x) ? x : null;
const stamp = s => {
  if (typeof s !== 'string' || !s.trim()) return null;
  const ms = Date.parse(s.trim());
  return Number.isFinite(ms) && ms > 0 && ms < 8.64e15 ? ms : null;
};
const unidOk = s => typeof s === 'string' && /^\d{8}_\d{1,10}$/.test(s.trim()) && s.trim().length <= 32;
export function emscEventURL(unid) {
  if (!unidOk(unid)) return null;
  return `https://www.seismicportal.eu/eventdetails.html?unid=${encodeURIComponent(unid.trim())}`;
}
export function emscQuery(asOf = Date.now()) {
  const day = 86400000, utc = ms => new Date(ms).toISOString().slice(0, 19);
  return `${API}?${new URLSearchParams({
    starttime: utc(asOf - EMSC_DAYS * day), endtime: utc(asOf),
    minmag: String(EMSC_MINMAG), orderby: 'time', format: 'json',
    nodata: '204', limit: String(EMSC_LIMIT + 1),
  })}`;
}
export function parseEMSC(payload, acquired, queryEnd = acquired) {
  if (payload?.type !== 'FeatureCollection' || !Array.isArray(payload.features))
    throw new TypeError('Unrecognized EMSC event JSON envelope');
  const records = new Map(), seen = new Set();
  let invalid = 0, skipped = 0, duplicates = 0;
  for (const f of payload.features.slice(0, EMSC_LIMIT)) {
    const p = f?.properties;
    const coords = f?.geometry?.coordinates;
    if (f?.type !== 'Feature' || !p || typeof p !== 'object') { invalid++; continue; }
    const evtype = typeof p.evtype === 'string' ? p.evtype.trim().toLowerCase() : '';
    if (!evtype) { invalid++; continue; }
    if (!QUAKE_TYPES.has(evtype)) { skipped++; continue; }
    const id = typeof p.unid === 'string' ? p.unid.trim() : '';
    const lat = number(p.lat), lon = number(p.lon), time = stamp(p.time);
    if (!unidOk(id) || lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || time === null) { invalid++; continue; }
    if (seen.has(id)) { duplicates++; records.delete(id); continue; }
    seen.add(id);
    // Depth comes ONLY from properties.depth (positive km). Geometry carries
    // the same depth negated ([lon, lat, -depth]); it is never used as the
    // source, so a parser regression cannot flip the sign silently.
    records.set(id, {
      id: `EMSC:${id}`, originalId: id, source: 'EMSC', kind: 'earthquake',
      lat, lon, time,
      depth: number(p.depth), mag: number(p.mag), magType: text(p.magtype),
      name: text(p.flynn_region), author: text(p.auth),
      emscId: text(p.source_id), catalog: text(p.source_catalog),
      acquired, updated: stamp(p.lastupdate), status: null,
      validation: 'valid', url: emscEventURL(id),
    });
  }
  if (payload.features.length && !records.size)
    throw new TypeError('EMSC feed returned features but no usable events');
  return {
    source: 'EMSC', generated: null, acquired, queryEnd,
    invalid, skipped, duplicates, truncated: payload.features.length > EMSC_LIMIT,
    events: [...records.values()].sort((a, b) => b.time - a.time || a.id.localeCompare(b.id)),
  };
}
// A stored copy is not a network response. Validate the full snapshot before
// displaying it; rebuild the official link from its qualified catalogue ID.
export function restoreEMSC(s) {
  const timestamp = x => Number.isSafeInteger(x) && x > 0 && x < 8.64e15;
  const count = x => Number.isSafeInteger(x) && x >= 0;
  if (s?.source !== 'EMSC' || s.generated !== null || !timestamp(s.acquired) || !timestamp(s.queryEnd)
    || s.queryEnd > s.acquired || ![s.invalid, s.duplicates, s.skipped].every(count)
    || typeof s.truncated !== 'boolean' || !Array.isArray(s.events) || s.events.length > EMSC_LIMIT
    || (!s.events.length && (s.invalid || s.duplicates || s.skipped || s.truncated))) return null;
  const ids = new Set(), nullableNumber = x => x === null || Number.isFinite(x);
  const nullableText = x => x === null || (typeof x === 'string' && x.length <= 250);
  const events = [];
  for (const e of s.events) {
    if (e?.source !== 'EMSC' || e.kind !== 'earthquake' || typeof e.originalId !== 'string' || !unidOk(e.originalId)
      || e.id !== `EMSC:${e.originalId}` || ids.has(e.id) || !timestamp(e.time) || e.acquired !== s.acquired
      || !Number.isFinite(e.lat) || Math.abs(e.lat) > 90 || !Number.isFinite(e.lon) || Math.abs(e.lon) > 180
      || ![e.mag, e.depth, e.updated].every(nullableNumber) || ![e.name, e.magType, e.author, e.emscId, e.catalog].every(nullableText)
      || e.status !== null || e.validation !== 'valid') return null;
    ids.add(e.id);
    const { id, originalId, source, kind, time, acquired, lat, lon, mag, depth, name, magType, author, emscId, catalog, updated, status, validation } = e;
    events.push({ id, originalId, source, kind, time, acquired, lat, lon, mag, depth, name, magType, author, emscId, catalog, updated, status, validation, url: emscEventURL(originalId) });
  }
  const { source, generated, acquired, queryEnd, invalid, duplicates, skipped, truncated } = s;
  return { source, generated, acquired, queryEnd, invalid, duplicates, skipped, truncated, events: events.sort((a, b) => b.time - a.time || a.id.localeCompare(b.id)) };
}
export async function fetchEMSC({ fetcher = fetch, now = Date.now, signal = AbortSignal.timeout(12000) } = {}) {
  const queryEnd = now(), queryURL = emscQuery(queryEnd);
  const response = await fetcher(queryURL, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal });
  if (response.status === 204) return { source: 'EMSC', generated: null, acquired: now(), queryEnd, queryURL, invalid: 0, skipped: 0, duplicates: 0, truncated: false, events: [] };
  if (response.status !== 200) {
    const error = new Error(`EMSC HTTP ${response.status}`);
    error.status = response.status;
    error.retryAfter = response.headers.get('Retry-After');
    throw error;
  }
  let payload;
  try {
    payload = JSON.parse(await response.text());
  } catch {
    throw new TypeError('EMSC feed returned malformed JSON');
  }
  return { ...parseEMSC(payload, now(), queryEnd), queryURL };
}
