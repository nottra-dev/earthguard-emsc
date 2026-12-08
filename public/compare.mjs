// Side-by-side comparison. Every row keeps both values and their catalogue;
// no winner is picked and no confirmation is implied. Pure functions only.
import {distance} from './domain.mjs';

export const COMPARE_KEYS = Object.freeze([
  'source', 'eventTime', 'mag', 'magType', 'depth', 'epicentre', 'status', 'updated',
]);

const nullable = value => (value === undefined ? null : value);

export function compareEvents(left, right) {
  if (!left || !right) return null;
  const separationKm = distance(left, right);
  return {
    left,
    right,
    separationKm: Math.round(separationKm * 10) / 10,
    timeDeltaMs: Math.abs(left.time - right.time),
    sameSource: left.source === right.source,
    identicalIdentity: left.source === right.source && String(left.originalId) === String(right.originalId),
    rows: [
      {key: 'source', left: left.source, right: right.source},
      {key: 'eventTime', left: nullable(left.time), right: nullable(right.time)},
      {key: 'mag', left: nullable(left.mag), right: nullable(right.mag)},
      {key: 'magType', left: nullable(left.magType), right: nullable(right.magType)},
      {key: 'depth', left: nullable(left.depth), right: nullable(right.depth)},
      {key: 'epicentre', left: {lat: left.lat, lon: left.lon}, right: {lat: right.lat, lon: right.lon}},
      {key: 'status', left: nullable(left.status), right: nullable(right.status)},
      {key: 'updated', left: nullable(left.updated), right: nullable(right.updated)},
    ],
  };
}

// Values used by the UI summary. No "same event" verdict is produced here:
// that question belongs to the advisory matcher and still needs confirmation.
export function compareSummary(left, right) {
  const result = compareEvents(left, right);
  if (!result) return null;
  return {
    separationKm: result.separationKm,
    timeDeltaMs: result.timeDeltaMs,
    sameSource: result.sameSource,
    identicalIdentity: result.identicalIdentity,
  };
}
