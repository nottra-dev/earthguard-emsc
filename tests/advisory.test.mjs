import test from 'node:test';
import assert from 'node:assert/strict';
import {advisoryFor,bestAdvisory,advisoryLabel,advisoryWindowText} from '../public/advisory.mjs';

const T = Date.UTC(2026, 11, 7, 10, 0, 0);
const usgs = {source: 'USGS', originalId: 'us1', lat: 42.5, lon: 13.4, time: T, depth: 10, mag: 4.5, magType: 'mw', acquired: T};
const emsc = {source: 'EMSC', originalId: '20261207_0000001', lat: 42.5, lon: 13.4, time: T + 5000, depth: 11, mag: 4.6, magType: 'mw', acquired: T};
const catalogues = {
  USGS: {source: 'USGS', events: [usgs]},
  EMSC: {source: 'EMSC', events: [emsc]},
};

test('a close cross-catalogue observation becomes a possible same event', () => {
  const result = advisoryFor(usgs, catalogues);
  assert.equal(result.candidates.length, 1);
  const candidate = result.candidates[0];
  assert.equal(candidate.source, 'EMSC');
  assert.equal(candidate.advisory, 'possible-same');
  assert.equal(candidate.confirmed, false);
  assert.equal(candidate.event.originalId, emsc.originalId);
  assert.deepEqual(result.windows, {maxTimeMs: 120000, maxDistanceKm: 150, maxMagDelta: 1});
});
test('the same source is never compared with itself', () => {
  const result = advisoryFor(usgs, {USGS: {source: 'USGS', events: [usgs]}});
  assert.deepEqual(result.candidates, []);
  assert.equal(advisoryLabel(null), 'no-candidate');
});
test('distant or late observations are not candidates', () => {
  const far = {...emsc, lat: 10, lon: 10};
  const late = {...emsc, time: T + 3600000};
  assert.equal(advisoryFor(usgs, {EMSC: {source: 'EMSC', events: [far, late]}}).candidates.length, 0);
});
test('candidates are advisory only and carry no merge decision', () => {
  const candidate = bestAdvisory(usgs, catalogues);
  assert.ok(candidate);
  assert.equal('merged' in candidate, false);
  assert.equal(advisoryLabel(candidate), 'possible-same');
  assert.match(advisoryWindowText().time, /120/);
  assert.match(advisoryWindowText().distance, /150/);
});
test('the advisory is deterministic', () => {
  assert.deepEqual(advisoryFor(usgs, catalogues).candidates.map(c => c.event.originalId), advisoryFor(usgs, catalogues).candidates.map(c => c.event.originalId));
});
