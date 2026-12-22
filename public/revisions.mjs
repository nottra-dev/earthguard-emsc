// Revision timeline for retained snapshots. Storage-agnostic and pure.
// One entry per event identity (source + originalId). Each entry keeps the
// first observation, the latest fields and at most eight change steps; when
// more steps arrive the oldest interior steps are dropped, never the first.
export const REVISION_KEY = 'revisions';
export const REVISION_VERSION = 1;
export const MAX_EVENTS = 240;
export const MAX_STEPS = 8;
export const MAX_AGE_MS = 10 * 86400000;
export const REVISION_FIELDS = Object.freeze(['lat', 'lon', 'depth', 'mag', 'magType', 'time', 'updated', 'status', 'name', 'author', 'url']);

const isTime = value => Number.isSafeInteger(value) && value > 0 && value < 8.64e15;
const nullableNumber = value => value === null || (typeof value === 'number' && Number.isFinite(value));
const nullableText = value => value === null || (typeof value === 'string' && value.length <= 250);

export function emptyRevisionLog() {
  return { version: REVISION_VERSION, events: {} };
}

export function snapshotFields(event) {
  const picked = {};
  for (const field of REVISION_FIELDS) {
    const value = event?.[field];
    picked[field] = value === undefined ? null : value;
  }
  return picked;
}

export function diffFields(previous, next) {
  const changed = [];
  for (const field of REVISION_FIELDS) {
    const before = previous?.[field] ?? null, after = next?.[field] ?? null;
    if (!Object.is(before, after)) changed.push({ field, from: before, to: after });
  }
  return changed;
}

export function parseRevisionLog(value) {
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value); } catch { return null; }
  }
  if (parsed?.version !== REVISION_VERSION || !parsed.events || typeof parsed.events !== 'object' || Array.isArray(parsed.events)) return null;
  const events = {};
  for (const [key, entry] of Object.entries(parsed.events)) {
    if (!entry || typeof entry !== 'object') return null;
    if (typeof entry.source !== 'string' || typeof entry.originalId !== 'string') return null;
    if (key !== `${entry.source}:${entry.originalId}`) return null;
    if (!isTime(entry.firstAt) || !isTime(entry.lastAt)) return null;
    if (!entry.last || typeof entry.last !== 'object') return null;
    if (!Array.isArray(entry.steps) || entry.steps.length > MAX_STEPS) return null;
    const steps = [];
    for (const step of entry.steps) {
      if (!step || !isTime(step.at) || !Array.isArray(step.changed)) return null;
      const changed = [];
      for (const change of step.changed) {
        if (!change || !REVISION_FIELDS.includes(change.field)) return null;
        changed.push({ field: change.field, from: change.from ?? null, to: change.to ?? null });
      }
      steps.push({ at: step.at, fromVersion: isTime(step.fromVersion) ? step.fromVersion : null, toVersion: isTime(step.toVersion) ? step.toVersion : null, changed });
    }
    const last = {};
    for (const field of REVISION_FIELDS) {
      const value = entry.last[field] ?? null;
      if (!(value === null || nullableNumber(value) || nullableText(value) || typeof value === 'boolean')) return null;
      last[field] = value;
    }
    events[key] = { source: entry.source, originalId: entry.originalId, firstAt: entry.firstAt, lastAt: entry.lastAt, last, steps };
  }
  return { version: REVISION_VERSION, events };
}

function trimSteps(steps) {
  if (steps.length <= MAX_STEPS) return steps;
  return [steps[0], ...steps.slice(steps.length - (MAX_STEPS - 1))];
}

// Record the current snapshot. Identical observations only refresh lastAt.
// Returns the number of changed records.
export function recordSnapshot(log, events, now = Date.now()) {
  const next = parseRevisionLog(log) ?? emptyRevisionLog();
  let changedCount = 0;
  // At most MAX_EVENTS records are kept (newest first by lastAt), so new
  // entries beyond that count would be pruned in this same call anyway.
  let created = 0;
  for (const event of events ?? []) {
    if (!event?.source || event.originalId == null) continue;
    const key = `${event.source}:${event.originalId}`;
    const entry = next.events[key];
    const at = Number.isFinite(now) ? now : Date.now();
    if (!entry) {
      if (created >= MAX_EVENTS) continue;
      next.events[key] = { source: event.source, originalId: String(event.originalId), firstAt: at, lastAt: at, last: snapshotFields(event), steps: [] };
      created++;
      continue;
    }
    const fields = snapshotFields(event);
    entry.lastAt = at;
    const changed = diffFields(entry.last, fields);
    if (!changed.length) continue;
    entry.steps.push({ at, fromVersion: isTime(entry.last.updated) ? entry.last.updated : null, toVersion: isTime(fields.updated) ? fields.updated : null, changed });
    entry.steps = trimSteps(entry.steps);
    entry.last = fields;
    changedCount++;
  }
  const cutoff = (Number.isFinite(now) ? now : Date.now()) - MAX_AGE_MS;
  const kept = Object.entries(next.events).filter(([, entry]) => entry.lastAt >= cutoff).sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, MAX_EVENTS);
  next.events = Object.fromEntries(kept);
  return { log: next, changed: changedCount };
}

export function entryFor(log, eventOrId) {
  const parsed = parseRevisionLog(log);
  if (!parsed) return null;
  const key = typeof eventOrId === 'string' ? eventOrId : `${eventOrId?.source}:${eventOrId?.originalId}`;
  return parsed.events[key] ?? null;
}

export function stepCount(log, eventOrId) {
  return entryFor(log, eventOrId)?.steps.length ?? 0;
}

export function summariseSteps(entry) {
  if (!entry) return [];
  return entry.steps.map(step => ({
    at: step.at,
    changed: step.changed,
    primary: step.changed[0]?.field ?? null,
  }));
}

// Human-facing short description of one change. `labels` maps field names to
// localized labels; values are formatted by the caller.
export function describeChange(change, labels = {}) {
  if (!change) return null;
  return {
    field: change.field,
    label: labels[change.field] ?? change.field,
    from: change.from,
    to: change.to,
  };
}

export function pruneLog(log, now = Date.now()) {
  const parsed = parseRevisionLog(log);
  if (!parsed) return emptyRevisionLog();
  const cutoff = now - MAX_AGE_MS;
  const kept = Object.entries(parsed.events).filter(([, entry]) => entry.lastAt >= cutoff).sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, MAX_EVENTS);
  return { version: REVISION_VERSION, events: Object.fromEntries(kept) };
}
