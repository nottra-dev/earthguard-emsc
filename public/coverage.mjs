// R3 proof gate for a single bounded snapshot. Transport observations and
// endpoint semantics come from the trusted adapter, not from feed content.
import {validEvent} from './eventid.mjs';
const int = Number.isSafeInteger;
const rad = Math.PI / 180;
const fresh = (t, now, age) => int(t) && int(now) && int(age) && age > 0 && t <= now && now - t < age;

export function coverageReason(anchor, target, s, p, now, windows) {
  if (!validEvent(anchor) || !['USGS','INGV','EMSC'].includes(target) || target === anchor.source)
    return 'invalid-anchor-or-catalogue';
  if (!p || typeof p.version !== 'string' || !p.version || typeof p.endpoint !== 'string'
    || !p.endpoint.startsWith('https://') || !s || s.profileVersion !== p.version || s.endpoint !== p.endpoint
    || s.source !== target || s.delivery !== 'network' || !fresh(anchor.acquired, now, p.anchorMaxAgeMs)
    || !fresh(s.acquiredAt, now, p.maxAgeMs)) return 'unverified-or-stale';
  const {maxTimeMs:t, maxDistanceKm:d} = windows;
  if (!int(t) || t <= 0 || !Number.isFinite(d) || d <= 0 || d >= Math.PI * 6371.0088)
    return 'invalid-search-window';
  const events = s.events;
  if (!Array.isArray(events) || !int(s.requestLimit) || s.requestLimit <= 0
    || (target === 'EMSC' && (s.requestLimit > 200 || s.end - s.start > 7 * 86400000 || !Number.isFinite(s.minMagnitude) || s.minMagnitude < 4))
    || s.received !== events.length || events.length > s.requestLimit || s.truncated !== false
    || s.invalid !== 0 || s.duplicates !== 0 || s.skipped !== 0 || s.schemaValid !== true
    || !(s.httpStatus === 200 || (events.length === 0 && Array.isArray(p.emptyStatuses)
      && [204,404].includes(s.httpStatus) && p.emptyStatuses.includes(s.httpStatus)))) return 'invalid-response';
  // Explicit provider evidence, or a below-cap guarantee for this endpoint.
  if (!(p.belowLimitExhaustive === true && events.length < s.requestLimit)
    && !(p.authoritativeTotal === true && int(s.providerTotal) && s.providerTotal === events.length))
    return 'exhaustion-unproven';
  // Filter and publication-scope guarantees must be established by the adapter
  // for the whole search, not inferred from the anchor magnitude or fetch age.
  if (s.filtersNonExcluding !== true || s.publicationWindowVerified !== true)
    return 'effective-scope-unproven';
  if (!int(s.start) || !int(s.end) || s.start > anchor.time - t || s.end < anchor.time + t
    || s.end > s.acquiredAt) return 'time-out-of-scope';
  const box = s.bounds;
  if (!box || ![box.south,box.north,box.west,box.east].every(Number.isFinite)
    || box.south < -90 || box.north > 90 || box.west < -180 || box.east > 180
    || box.south > box.north || box.west > box.east) return 'unverified-bounds';
  const angular = d / 6371.0088;
  const latDelta = angular / rad;
  const south = Math.max(-90, anchor.lat - latDelta), north = Math.min(90, anchor.lat + latDelta);
  const lonDelta = south <= -90 || north >= 90 ? 180 : Math.asin(Math.min(1, Math.sin(angular) / Math.cos(anchor.lat * rad))) / rad;
  const wraps = lonDelta >= 180 || anchor.lon - lonDelta <= -180 || anchor.lon + lonDelta >= 180;
  const west = wraps ? -180 : anchor.lon - lonDelta, east = wraps ? 180 : anchor.lon + lonDelta;
  if (box.south > south || box.north < north || box.west > west || box.east < east)
    return 'geography-out-of-scope';
  const ids = new Set();
  for (const e of events) {
    if (!validEvent(e) || e.source !== target || ids.has(e.originalId) || e.time < s.start || e.time > s.end
      || e.lat < box.south || e.lat > box.north || e.lon < box.west || e.lon > box.east)
      return 'invalid-records';
    ids.add(e.originalId);
  }
  return null;
}
