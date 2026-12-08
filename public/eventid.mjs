// Pure R2 gate. The I/O layer must supply evidence from its own request, never
// from page inputs or the feed body. No provider profile is enabled here.
const namespaces = new Map([['USGS', 'USGS'], ['INGV', 'INGV'], ['EMSC', 'UNID']]);
const int = Number.isSafeInteger;
const identifier = v => typeof v === 'string' && /^[A-Za-z0-9_-]+$/.test(v);
export function validEvent(e) {
  return namespaces.has(e?.source) && identifier(e.originalId) && int(e.time)
    && Number.isFinite(e.lat) && Math.abs(e.lat) <= 90
    && Number.isFinite(e.lon) && Math.abs(e.lon) <= 180;
}
function version(e) {
  return JSON.stringify([e.source, e.originalId, e.time, e.lat, e.lon,
    e.depth ?? null, e.mag ?? null, e.magType ?? null, e.updated ?? null,
    e.solutionId ?? null, e.versionId ?? null, e.acquired ?? null]);
}
export function eventIdBinding(a, b) {
  return validEvent(a) && validEvent(b) && a.source !== b.source ? [version(a), version(b)] : null;
}
export function eventIdState(a, b, { evidence: e, profile: p, action, now } = {}) {
  const binding = eventIdBinding(a, b);
  if (!binding || !e || !p || !action || !int(now) || !int(action.startedAt)
    || !identifier(action.id) || e.actionId !== action.id || action.active !== true
    || e.binding?.[0] !== binding[0] || e.binding?.[1] !== binding[1]
    || e.delivery !== 'network' || e.httpStatus !== 200 || e.invalidated !== false
    || typeof p.version !== 'string' || !p.version || e.decoderVersion !== p.version
    || !['id','eventid'].includes(p.idField) || !int(p.maxAgeMs) || p.maxAgeMs <= 0
    || !int(p.timeoutMs) || p.timeoutMs <= 0 || !int(e.acquiredAt)
    || e.acquiredAt < action.startedAt || e.acquiredAt - action.startedAt > p.timeoutMs
    || now < e.acquiredAt || now - e.acquiredAt >= p.maxAgeMs
    || !Number.isFinite(p.misfitMin) || !Number.isFinite(p.misfitMax) || p.misfitMin > p.misfitMax
    || !Array.isArray(e.payload)) return 'unverified';
  const destination = namespaces.get(b.source);
  const u = new URL('https://www.seismicportal.eu/eventid/api/convert');
  u.search = new URLSearchParams({source_id:a.originalId, source_catalog:namespaces.get(a.source), out_catalog:destination, format:'json'});
  if (e.requestUrl !== u.href || e.responseUrl !== u.href) return 'unverified';
  const hits = new Map();
  for (const row of e.payload) {
    const id = row?.[p.idField];
    if (!row || row.catalog !== destination || !identifier(id) || !Number.isFinite(row.misfit)
      || row.misfit < p.misfitMin || row.misfit > p.misfitMax) return 'unverified';
    if (hits.has(id) && hits.get(id) !== row.misfit) return 'conflict';
    hits.set(id, row.misfit);
  }
  if (hits.size > 1 || (hits.size === 1 && !hits.has(b.originalId))) return 'conflict';
  return hits.has(b.originalId) ? 'verified' : 'absent';
}
