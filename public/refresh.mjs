// Refresh policy for the live view. Automatic refresh every 60 s, only while
// the tab is visible and the browser reports a connection. No timer is expected
// to fire in a hidden tab, but the decision is kept pure so it can be tested.
export const AUTO_REFRESH_MS = 60000;

export function secondsSince(time, now = Date.now()) {
  if (!Number.isFinite(time) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.floor((now - time) / 1000));
}

export function autoRefreshDue({visible, online, nextRequest, now = Date.now()} = {}) {
  if (visible !== true || online !== true) return false;
  if (!Number.isFinite(nextRequest)) return false;
  return now >= nextRequest;
}

// Age of the newest real data shown for a catalogue: the acquisition time of
// the copy in use, not the time of the last attempt.
export function dataAgeSeconds(snapshot, now = Date.now()) {
  if (!snapshot) return null;
  const anchor = Number.isFinite(snapshot.generated) ? snapshot.generated : snapshot.acquired;
  return secondsSince(anchor, now);
}
