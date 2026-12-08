// Permalinks and JSON export. Identifiers are validated against a per-source
// allowlist before they reach a link, a file name or a download.
export const PERMALINK_PREFIX = '#/event/';
export const EXPORT_SCHEMA = 'earthguard.export/1';
export const SOURCES = Object.freeze(['USGS', 'INGV', 'EMSC']);
const ID_PATTERNS = Object.freeze({
  USGS: /^[a-z0-9_-]{1,64}$/i,
  INGV: /^\d{1,25}$/,
  EMSC: /^\d{8}_\d{1,10}$/,
});

export function validSource(source) {
  return SOURCES.includes(source);
}
export function validOriginalId(source, id) {
  return validSource(source) && typeof id === 'string' && ID_PATTERNS[source].test(id);
}
export function permalinkFor(event) {
  if (!validOriginalId(event?.source, event?.originalId)) return null;
  return `${PERMALINK_PREFIX}${event.source}/${encodeURIComponent(event.originalId)}`;
}
export function parsePermalink(hash) {
  if (typeof hash !== 'string' || !hash.startsWith(PERMALINK_PREFIX)) return null;
  const rest = hash.slice(PERMALINK_PREFIX.length);
  const slash = rest.indexOf('/');
  if (slash <= 0) return null;
  const source = rest.slice(0, slash);
  let id;
  try { id = decodeURIComponent(rest.slice(slash + 1)); } catch { return null; }
  if (!validOriginalId(source, id)) return null;
  return { source, id };
}
export function findEvent(events, reference) {
  if (!reference || !Array.isArray(events)) return null;
  return events.find(event => event.source === reference.source && String(event.originalId) === reference.id) ?? null;
}
export function exportPayload(events, { source = null, snapshot = null, lang = 'en', unit = 'metric', now = Date.now() } = {}) {
  const rows = (events ?? []).map(event => ({
    id: `${event.source}:${event.originalId}`,
    source: event.source,
    originalId: event.originalId,
    name: event.name ?? null,
    magnitude: event.mag ?? null,
    magnitudeType: event.magType ?? null,
    depthKm: event.depth ?? null,
    latitude: event.lat,
    longitude: event.lon,
    time: event.time,
    updated: event.updated ?? null,
    acquired: event.acquired,
    status: event.status ?? null,
    url: event.url ?? null,
  }));
  return {
    schema: EXPORT_SCHEMA,
    generatedAt: now,
    source,
    queryEnd: snapshot ? (snapshot.generated ?? snapshot.queryEnd ?? null) : null,
    truncated: !!snapshot?.truncated,
    invalidRecords: snapshot?.invalid ?? null,
    language: lang,
    unit,
    count: rows.length,
    events: rows,
  };
}
export function exportJSON(events, options = {}) {
  return JSON.stringify(exportPayload(events, options), null, 2);
}
// RFC 4180 CSV: every field is quoted when it contains a comma, quote or line
// break; quotes are doubled. Times are ISO 8601 UTC, coordinates WGS84.
export const CSV_COLUMNS = Object.freeze(['id', 'source', 'originalId', 'name', 'magnitude', 'magnitudeType', 'depthKm', 'latitude', 'longitude', 'time', 'updated', 'acquired', 'status', 'url']);
function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
export function exportCSV(events) {
  const rows = (events ?? []).map(event => [
    `${event.source}:${event.originalId}`, event.source, event.originalId, event.name ?? '',
    event.mag ?? '', event.magType ?? '', event.depth ?? '', event.lat, event.lon,
    new Date(event.time).toISOString(), Number.isFinite(event.updated) ? new Date(event.updated).toISOString() : '',
    Number.isFinite(event.acquired) ? new Date(event.acquired).toISOString() : '',
    event.status ?? '', event.url ?? '',
  ]);
  return [CSV_COLUMNS.join(','), ...rows.map(row => row.map(csvCell).join(','))].join('\r\n') + '\r\n';
}
export function csvFilename(source = 'catalogue', now = Date.now()) {
  return exportFilename(source, now).replace(/\.json$/, '.csv');
}
export function exportFilename(source = 'catalogue', now = Date.now()) {
  const safeSource = validSource(source) ? source.toLowerCase() : 'catalogue';
  const stamp = new Date(now).toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `earthguard-${safeSource}-${stamp}.json`;
}
