// "Source and uncertainty" model for one event.
// Pure: it describes what the catalogue actually declared and which limits
// apply. It never estimates shaking, damage or a probability.
import { statusKind } from './format.mjs';

export const LIMIT_KEYS = Object.freeze([
  'windowLimit', 'truncatedLimit', 'usgsFeedLimit', 'ingvUndeclared', 'emscUndeclared',
]);

export function limitKeys(event, snapshot) {
  if (!event) return [];
  const keys = ['windowLimit'];
  if (snapshot?.truncated) keys.push('truncatedLimit');
  if (event.source === 'USGS') keys.push('usgsFeedLimit');
  if (event.source === 'INGV') keys.push('ingvUndeclared');
  if (event.source === 'EMSC' && event.status == null) keys.push('emscUndeclared');
  return keys;
}

export function provenance(event, snapshot, now = Date.now(), { revisionCount = 0 } = {}) {
  if (!event || typeof event !== 'object') return null;
  const received = Number.isFinite(event.acquired) ? event.acquired : null;
  const windowEnd = snapshot ? (snapshot.generated ?? snapshot.queryEnd ?? null) : null;
  return {
    catalog: event.source ?? null,
    eventId: event.originalId == null ? null : String(event.originalId),
    officialUrl: typeof event.url === 'string' ? event.url : null,
    originTime: Number.isFinite(event.time) ? event.time : null,
    receivedTime: received,
    ageMs: received === null ? null : Math.max(0, now - received),
    magnitude: Number.isFinite(event.mag) ? event.mag : null,
    magType: typeof event.magType === 'string' ? event.magType : null,
    depthKm: Number.isFinite(event.depth) ? event.depth : null,
    status: typeof event.status === 'string' ? event.status : null,
    statusKind: statusKind(event.status),
    reviewed: event.status === 'reviewed',
    windowEnd: Number.isFinite(windowEnd) ? windowEnd : null,
    truncated: !!snapshot?.truncated,
    revisionCount: Number.isSafeInteger(revisionCount) && revisionCount > 0 ? revisionCount : 0,
    limitKeys: limitKeys(event, snapshot),
  };
}

// A single sentence suitable for an aria-live announcement. It states what is
// declared and what is missing without implying safety or danger.
export function provenanceWarning(provenance) {
  if (!provenance) return 'insufficient-data';
  if (provenance.truncated) return 'incomplete-list';
  if (provenance.statusKind === 'undeclared') return 'review-state-undeclared';
  if (provenance.statusKind === 'preliminary') return 'preliminary';
  return 'declared';
}
