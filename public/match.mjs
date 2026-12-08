// Advisory cross-catalogue comparison for EARTHGUARD.
// Pure functions only: no network, no storage, no clock reads.
// Wired into the UI as an advisory comparison in release 1.0.0. Catalogues
// stay separate; this module never merges, hides or rewrites records. A pair
// is a candidate match, never proof that two observations confirm each other
// independently.
import {distance} from './domain.mjs';
import {coverageReason} from './coverage.mjs';
import {eventIdState, validEvent} from './eventid.mjs';

// Proposed candidate windows. Heuristic defaults, pending validation against
// labelled ground truth (EMSC EventID mappings). Echoed in every result.
export const DEFAULT_WINDOWS = Object.freeze({maxTimeMs: 120000, maxDistanceKm: 150, maxMagDelta: 1.0});

const finite = v => typeof v === 'number' && Number.isFinite(v);
const norm = v => (v === undefined ? null : v);
const magFamily = t => (typeof t === 'string' ? t.trim().toLowerCase() : null);

function geoKm(a, b) {
  return distance({lat: a.lat, lon: a.lon}, {lat: b.lat, lon: b.lon});
}

// All cross-source pairs within the time/distance windows, sorted
// deterministically. Records with missing time or coordinates are skipped
// and counted, never treated as matches or as absence of activity.
export function candidatePairs(aEvents, bEvents, windows = DEFAULT_WINDOWS) {
  const pairs = [];
  let skippedMissing = 0;
  for (const a of aEvents) {
    for (const b of bEvents) {
      if (!a?.source || !b?.source || a.source === b.source) continue;
      if (!finite(a.time) || !finite(b.time) || !finite(a.lat) || !finite(a.lon) || !finite(b.lat) || !finite(b.lon)) {
        skippedMissing++;
        continue;
      }
      const dtMs = Math.abs(a.time - b.time);
      if (dtMs > windows.maxTimeMs) continue;
      const km = geoKm(a, b);
      if (km > windows.maxDistanceKm) continue;
      pairs.push({a, b, dtMs, km: Math.round(km * 10) / 10});
    }
  }
  pairs.sort((p, q) => p.dtMs - q.dtMs || p.km - q.km
    || String(p.a.originalId).localeCompare(String(q.a.originalId))
    || String(p.b.originalId).localeCompare(String(q.b.originalId)));
  return {pairs, skippedMissing, windows: {...windows}};
}

// Deterministic advisory score. Magnitudes are compared only when both values
// exist and the types match after lowercasing; anything else caps the tier at
// 'possible' and is reported in reasons. Depth is reported, never decisive.
export function scorePair(a, b, windows = DEFAULT_WINDOWS) {
  const dtMs = Math.abs(a.time - b.time);
  const km = Math.round(geoKm(a, b) * 10) / 10;
  const timeScore = 1 - dtMs / windows.maxTimeMs;
  const distScore = 1 - km / windows.maxDistanceKm;
  const base = (timeScore + distScore) / 2;
  const reasons = [`dt=${(dtMs / 1000).toFixed(1)}s of ${windows.maxTimeMs / 1000}s`, `dist=${km}km of ${windows.maxDistanceKm}km`];
  const fa = magFamily(a.magType), fb = magFamily(b.magType);
  let magState = 'unknown';
  if (finite(a.mag) && finite(b.mag) && fa && fb) {
    if (fa === fb) {
      const d = Math.abs(a.mag - b.mag);
      magState = d <= windows.maxMagDelta ? 'consistent' : 'divergent';
      reasons.push(`mag ${a.magType} ${a.mag} vs ${b.magType} ${b.mag}: delta=${Math.round(d * 100) / 100}`);
    } else {
      magState = 'incomparable';
      reasons.push(`mag ${a.magType} vs ${b.magType}: incomparable types, not scored`);
    }
  } else {
    reasons.push('mag missing on at least one side: not scored');
  }
  if (finite(a.depth) && finite(b.depth)) reasons.push(`depth ${a.depth}km vs ${b.depth}km`);
  else reasons.push('depth missing on at least one side');
  let tier = base >= 0.75 && magState === 'consistent' ? 'likely-same' : base >= 0.4 ? 'possible' : 'unlikely';
  if (tier === 'likely-same' && magState !== 'consistent') tier = 'possible';
  return {tier, score: Math.round(base * 1000) / 1000, magState, dtMs, km, reasons};
}

// Field-level changes between two snapshots of the same (source, originalId).
// Unknown (null) on both sides is not a change. Returns null when identical.
export function trackRevision(prev, next) {
  if (!prev || !next || prev.source !== next.source || String(prev.originalId) !== String(next.originalId))
    throw new Error('revision tracking needs the same source and original id');
  const changed = [];
  for (const f of ['lat', 'lon', 'depth', 'mag', 'magType', 'time', 'updated', 'status', 'name', 'author', 'url']) {
    if (!Object.is(norm(prev[f]), norm(next[f]))) changed.push({field: f, from: norm(prev[f]), to: norm(next[f])});
  }
  if (!changed.length) return null;
  return {source: prev.source, originalId: String(prev.originalId), changed, prevAcquired: norm(prev.acquired), nextAcquired: norm(next.acquired)};
}

// Side-by-side discrepancy rows for a candidate pair. No winner is picked:
// every row carries both values with their sources.
export function discrepancies(a, b) {
  const km = Math.round(geoKm(a, b) * 10) / 10;
  const fa = magFamily(a.magType), fb = magFamily(b.magType);
  const magNote = finite(a.mag) && finite(b.mag) && fa && fb
    ? (fa === fb ? 'comparable types' : 'incomparable types') : 'missing value or type';
  const row = (field, va, vb, note = '') => ({field, left: {source: a.source, value: va}, right: {source: b.source, value: vb}, note});
  return [
    row('event time', new Date(a.time).toISOString(), new Date(b.time).toISOString(), `delta=${Math.abs(a.time - b.time) / 1000}s`),
    row('epicentre', `${a.lat}, ${a.lon}`, `${b.lat}, ${b.lon}`, `separation=${km}km`),
    row('depth', a.depth ?? 'not reported', b.depth ?? 'not reported'),
    row('magnitude', `${a.mag ?? '?'} ${a.magType ?? ''}`.trim(), `${b.mag ?? '?'} ${b.magType ?? ''}`.trim(), magNote),
    row('author', a.author ?? 'not reported', b.author ?? 'not reported'),
    row('revision state', a.updated ?? a.lastupdate ?? 'not declared', b.updated ?? b.lastupdate ?? 'not declared'),
  ];
}

// Pairing is not confirmation. This verdict is intentionally constant: a
// catalogue pair can only motivate a check of station-level evidence or an
// authoritative bulletin, never claim independent confirmation by itself.
export function confirmationStatus(scored) {
  return {
    confirmed: false,
    tier: scored?.tier ?? 'unscored',
    reason: 'A catalogue pair is a candidate match, not an independent confirmation. Confirm only from station-level evidence or an authoritative bulletin reference.',
  };
}

export function tallyTiers(scored) {
  const tally = {total: scored.length, 'likely-same': 0, possible: 0, unlikely: 0};
  for (const s of scored) if (tally[s.tier] !== undefined) tally[s.tier]++;
  return tally;
}

// --- Scientific verdict layer r1 (additive, no change to candidatePairs/scorePair tiers) ---
// Five required outcomes: official MATCH, likely MATCH, AMBIGUOUS, NO MATCH, INSUFFICIENT DATA.
// Windows are NOT tightened to fix sequences: Ridgecrest shows 5 candidates inside 120s/150km
// for one physical mainshock, so multiplicity and magnitude comparability decide, not thresholds.
// EventID mappings are external ground truth (authoritative cross-reference), never inferred
// from proximity. Sources sharing one physical event are never presented as independent confirmation.
export const VERDICTS = Object.freeze(['official-match', 'likely-match', 'ambiguous', 'no-match', 'insufficient-data']);

export function observationKind(a, b) {
  if (!a || !b) return 'insufficient-data';
  if (!finite(a.time) || !finite(b.time) || !finite(a.lat) || !finite(a.lon) || !finite(b.lat) || !finite(b.lon))
    return 'insufficient-data';
  if (a.source && b.source && a.source === b.source && String(a.originalId) === String(b.originalId))
    return 'revision';
  return 'independent-observation';
}

// Pair scoring is advisory. Only a directional search may emit no-match.
export function verdictForPair(scored, opts = {}) {
  const state = eventIdState(opts.a, opts.b, opts.eventID);
  if (state === 'verified') return 'official-match';
  if (state === 'conflict') return 'ambiguous';
  if (!scored || typeof scored.tier !== 'string') return 'insufficient-data';
  const multiplicity = Number.isFinite(opts.multiplicity) && opts.multiplicity >= 1 ? Math.floor(opts.multiplicity) : 1;
  // Legacy likely-match behavior is not part of this partial change.
  if (scored.tier === 'likely-same' && multiplicity === 1 && scored.magState === 'consistent') return 'likely-match';
  if (['unlikely','possible','likely-same'].includes(scored.tier)) return 'ambiguous';
  return 'insufficient-data';
}

// Positive EventID evidence can contradict an empty local search even when the
// mapped event is outside its windows. Missing EventID is not negative proof.
export function assessSearch(anchor, target, snapshot, {profile, now, counterpart, eventID} = {}) {
  const method = 'directional-candidate-search/partial-v1';
  const result = (verdict, reason) => ({verdict, reason, method, producedAt: Number.isSafeInteger(now) ? now : null,
    anchor: validEvent(anchor) ? {source:anchor.source, id:anchor.originalId} : null, target,
    coverage: snapshot ? {source:snapshot.source, endpoint:snapshot.endpoint, start:snapshot.start,
      end:snapshot.end, bounds:snapshot.bounds, acquiredAt:snapshot.acquiredAt, httpStatus:snapshot.httpStatus} : null,
    windows: {...DEFAULT_WINDOWS}});
  if (counterpart?.source === target) {
    const state = eventIdState(anchor, counterpart, eventID);
    if (state === 'verified' || state === 'conflict') return result('ambiguous', 'eventid-contradicts-absence');
  }
  const reason = coverageReason(anchor, target, snapshot, profile, now, DEFAULT_WINDOWS);
  if (reason) return result('insufficient-data', reason);
  const {pairs} = candidatePairs([anchor], snapshot.events);
  return pairs.length ? result('ambiguous', 'candidates-present') : result('no-match', 'verified-search-empty');
}

// Multiplicity-aware assessment of a scored row list (rows carry key/left/right/tier/magState).
// eventIdContexts is an optional Map of pair keys to current action evidence.
// Legacy Sets never authorize a link. Search verdicts are not pair verdicts.
// Returns rows with verdict + multiplicity plus a summary. Never merges or drops rows.
export function assessCandidates(scoredRows = [], eventIdContexts = new Map()) {
  const counts = new Map();
  for (const r of scoredRows) {
    for (const id of [r.left, r.right]) {
      if (id == null) continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const rows = scoredRows.map(r => {
    const multiplicity = Math.max(counts.get(r.left) ?? 1, counts.get(r.right) ?? 1);
    const eventID = eventIdContexts instanceof Map ? eventIdContexts.get(r.key) : undefined;
    const verdict = verdictForPair(r, { a:r.a, b:r.b, multiplicity, eventID });
    return { ...r, multiplicity, eventIdMatch: verdict === 'official-match', verdict };
  });
  const tally = { total: rows.length, 'official-match': 0, 'likely-match': 0, ambiguous: 0, 'no-match': 0, 'insufficient-data': 0 };
  for (const r of rows) if (tally[r.verdict] !== undefined) tally[r.verdict]++;
  const multiLinked = [...counts].filter(([, v]) => v > 1).length;
  return { rows, tally, multiplicity: { linkedRecords: counts.size, multiCandidate: multiLinked } };
}

// Ordered revision timeline for successive snapshots of the same (source, originalId).
// Preserves acquisition timestamps (prevAcquired/nextAcquired via trackRevision) and source update stamps.
// Never invents missing versions: only consecutive input pairs are compared; gaps stay gaps.
// Throws on identity mismatch (same rule as trackRevision).
export function revisionTimeline(versions = []) {
  const steps = [];
  for (let i = 1; i < versions.length; i++) {
    const prev = versions[i - 1], next = versions[i];
    const rev = trackRevision(prev, next);
    steps.push({
      fromVersion: prev.updated ?? prev.acquired ?? null,
      toVersion: next.updated ?? next.acquired ?? null,
      changed: rev ? rev.changed : [],
      identical: rev === null,
      prevAcquired: prev.acquired ?? null,
      nextAcquired: next.acquired ?? null,
    });
  }
  return steps;
}
