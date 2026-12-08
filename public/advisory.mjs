// Advisory cross-catalogue comparison for one event.
// A candidate is a reason to check the official bulletins, never a merge and
// never independent confirmation. Results carry both catalogues explicitly.
import { candidatePairs, scorePair, DEFAULT_WINDOWS, confirmationStatus } from './match.mjs';

export const ADVISORY_LIMIT = 3;

export function advisoryFor(event, catalogues, windows = DEFAULT_WINDOWS) {
  if (!event || !catalogues) return { candidates: [], windows: { ...windows }, note: 'advisory' };
  const others = [];
  for (const [source, snapshot] of Object.entries(catalogues)) {
    if (!snapshot || snapshot.source === event.source || source === event.source) continue;
    for (const candidate of snapshot.events ?? []) others.push(candidate);
  }
  const { pairs, skippedMissing } = candidatePairs([event], others, windows);
  const candidates = pairs.slice(0, ADVISORY_LIMIT).map(pair => {
    const score = scorePair(event, pair.b, windows);
    return {
      event: pair.b,
      source: pair.b.source,
      score: score.score,
      tier: score.tier,
      advisory: score.tier === 'likely-same' || score.tier === 'possible' ? 'possible-same' : 'unlikely-same',
      magState: score.magState,
      dtMs: pair.dtMs,
      km: pair.km,
      reasons: score.reasons,
      confirmed: confirmationStatus(score).confirmed,
    };
  });
  return { candidates, skippedMissing, windows: { ...windows }, note: 'advisory' };
}

export function bestAdvisory(event, catalogues, windows = DEFAULT_WINDOWS) {
  return advisoryFor(event, catalogues, windows).candidates[0] ?? null;
}

// The UI only ever uses these three labels. "same" is never stated as fact.
export function advisoryLabel(candidate) {
  if (!candidate) return 'no-candidate';
  return candidate.advisory === 'possible-same' ? 'possible-same' : 'unlikely-same';
}

export function advisoryWindowText(windows = DEFAULT_WINDOWS, format = value => String(value)) {
  return {
    time: `${format(windows.maxTimeMs / 1000)} s`,
    distance: `${format(windows.maxDistanceKm)} km`,
    magnitude: format(windows.maxMagDelta),
  };
}
