// First-order arrival estimate for P and S waves.
// Constant crustal velocities are assumed: P 6 km/s, S 3.5 km/s. The real
// velocity structure is not known here, so the result is a rough estimate with
// an explicit disclaimer. It is never an official alert and never a prediction.
export const P_SPEED_KM_S = 6;
export const S_SPEED_KM_S = 3.5;

const finite = value => typeof value === 'number' && Number.isFinite(value);

export function travelTimes(distanceKm, {pSpeed = P_SPEED_KM_S, sSpeed = S_SPEED_KM_S} = {}) {
  if (!finite(distanceKm) || distanceKm < 0) return null;
  if (!finite(pSpeed) || !finite(sSpeed) || pSpeed <= 0 || sSpeed <= 0) return null;
  return {pSeconds: distanceKm / pSpeed, sSeconds: distanceKm / sSpeed};
}

// distanceKm is the epicentral distance, originTime the declared origin time.
// Remaining times are relative to `now`, so a countdown can use them directly.
export function arrivalEstimate({distanceKm, originTime, now = Date.now(), pSpeed = P_SPEED_KM_S, sSpeed = S_SPEED_KM_S} = {}) {
  const times = travelTimes(distanceKm, {pSpeed, sSpeed});
  if (!times || !finite(originTime)) return null;
  const pArrival = originTime + times.pSeconds * 1000;
  const sArrival = originTime + times.sSeconds * 1000;
  const pRemainingMs = pArrival - now;
  const sRemainingMs = sArrival - now;
  return {
    distanceKm,
    pSeconds: times.pSeconds,
    sSeconds: times.sSeconds,
    pArrival,
    sArrival,
    pRemainingMs,
    sRemainingMs,
    pArrived: pRemainingMs <= 0,
    sArrived: sRemainingMs <= 0,
  };
}

// A stable key for the disclaimer text, kept here so the UI cannot drop it.
export const WAVE_DISCLAIMER_KEY = 'waveDisclaimer';
